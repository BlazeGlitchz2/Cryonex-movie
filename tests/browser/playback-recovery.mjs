// Run a local preview with VITE_TMDB_API_KEY=fixture. Rendered player errors are
// from our own synthetic sources; we don't contact outside video providers.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.CRYONEX_TEST_ORIGIN || "http://127.0.0.1:14787";
const fixture = await readFile(process.env.CRYONEX_PARTY_FIXTURE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const source = (id, path = id, enabled = true) => ({
  id, name: id.toUpperCase(), badge: null, enabled,
  movieTemplate: origin + "/recovery-fixture/" + path + "/{id}",
  tvTemplate: origin + "/recovery-fixture/" + path + "/{id}/{season}/{episode}",
});
const movie = { id: 42, mediaType: "movie", title: "Recovery QA", season: null, episode: null,
  positionSeconds: 12, durationSeconds: 60, lastWatchedAt: Date.now(), finished: false, providerId: "a",
  posterPath: null, backdropPath: null };
async function pageFor({ good = "b", list, auto = true, width = 1368, holdPath, opaque = false, stall = false } = {}) {
  const providers = list ?? [source("a"), source("alias", "a"), source("disabled", "disabled", false), source("b"), source("c"), source("d")];
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await ctx.addInitScript(({ origin, providers, movie, auto }) => {
    if (location.origin !== origin || localStorage.getItem("cryonex-profiles")) return;
    localStorage.setItem("cryonex-profiles", JSON.stringify({ state: { profiles: [{ id: "qa", name: "QA", color: "blue" }], activeProfileId: "qa" }, version: 3 }));
    localStorage.setItem("cryonex-appearance", JSON.stringify({ state: { autoServerRecovery: auto }, version: 6 }));
    localStorage.setItem("cryonex-store::qa", JSON.stringify({ state: {
      providers, activeProviderId: "a", watchlist: [], continueWatching: [movie],
      episodeProgress: { "movie:42": movie },
    }, version: 9 }));
  }, { origin, providers, movie, auto });
  let unblock;
  const waiting = new Promise((done) => { unblock = done; });
  const visits = [];
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "api.themoviedb.org") {
      return route.fulfill({ json: { id: 42, title: "Recovery QA", genres: [], runtime: 1, seasons: [], episodes: [], results: [] } });
    }
    if (u.pathname === "/recovery-clip.mp4") {
      const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
      if (!range) return route.fulfill({ body: fixture, contentType: "video/mp4" });
      const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : fixture.length - 1, fixture.length - 1);
      return route.fulfill({ status: 206, contentType: "video/mp4",
        headers: { "content-range": `bytes ${start}-${end}/${fixture.length}`, "accept-ranges": "bytes" },
        body: fixture.subarray(start, end + 1) });
    }
    if (u.pathname === "/recovery-missing.mp4") return route.fulfill({ status: 404, body: "No controlled fixture" });
    if (u.pathname.startsWith("/recovery-fixture/")) {
      const key = u.pathname.split("/")[2];
      visits.push({ key, start: u.searchParams.get("start") });
      if (key === holdPath) {
        await waiting;
        await route.fulfill({ contentType: "text/html", body: "<p>Late fixture</p>" }).catch(() => undefined);
        return;
      }
      const body = opaque && key === "a" ? "<p>Opaque player page with an error message</p>" : key === good
        ? '<video controls muted preload="auto" src="/recovery-clip.mp4"></video>'
        : key === "a" && stall
          ? '<video controls muted preload="auto" src="/recovery-clip.mp4"></video>'
          : '<video controls preload="auto" src="/recovery-missing.mp4"></video>';
      return route.fulfill({ contentType: "text/html", body });
    }
    if (u.origin === origin) return route.continue();
    return route.abort();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(6500);
  page.on("pageerror", (err) => errors.push(err.message));
  return { page, ctx, visits, unblock };
}
const player = (page) => page.frameLocator(".booth-frame iframe").locator("video");
const server = (page, id) => page.getByRole("button", { name: "Server: " + id.toUpperCase(), exact: true });
const start = (page) => page.goto(origin + "/watch/movie/42", { waitUntil: "domcontentloaded" });
try {
  const passed = await pageFor({ width: 390 });
  await start(passed.page);
  await server(passed.page, "b").waitFor();
  await passed.page.getByText("resume requested at 0:12", { exact: false }).waitFor();
  await player(passed.page).evaluate((video) => new Promise((resolve, reject) => {
    if (Math.abs(video.currentTime - 12) < 0.5) return resolve();
    video.addEventListener("seeked", () => Math.abs(video.currentTime - 12) < 0.5 ? resolve() : reject(Error("wrong seek")), { once: true });
    setTimeout(() => reject(Error("seek not observed")), 3500);
  }));
  assert.deepEqual(passed.visits, [{ key: "a", start: "12" }, { key: "b", start: "12" }]);
  const saved = await passed.page.evaluate(() => JSON.parse(localStorage["cryonex-store::qa"]).state.activeProviderId);
  assert.equal(saved, "a");
  assert.equal(await passed.page.locator(".booth-frame iframe").count(), 1);
  await passed.ctx.close();

  const stopped = await pageFor({ good: "d" });
  await start(stopped.page);
  await stopped.page.getByText("Automatic recovery stopped.", { exact: false }).waitFor();
  assert.deepEqual(stopped.visits.map(({ key }) => key), ["a", "b", "c"]);
  await stopped.page.getByRole("button", { name: "Next server", exact: true }).click();
  await server(stopped.page, "d").waitFor();
  await stopped.ctx.close();

  const disabled = await pageFor({ auto: false });
  await start(disabled.page);
  await disabled.page.getByText("Playback failed on A.").waitFor();
  assert.deepEqual(disabled.visits.map(({ key }) => key), ["a"]);
  await disabled.page.getByRole("button", { name: "Try next server", exact: true }).click();
  await server(disabled.page, "alias").waitFor();
  await disabled.ctx.close();

  const delayed = await pageFor({ holdPath: "a" });
  try {
    await delayed.page.clock.install();
    await start(delayed.page);
    await delayed.page.getByText("Opening A", { exact: true }).waitFor();
    await delayed.page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
      window.dispatchEvent(new Event("offline"));
    });
    await delayed.page.clock.runFor(18_000);
    await server(delayed.page, "a").waitFor();
    await delayed.page.evaluate(() => {
      Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
      window.dispatchEvent(new Event("online"));
    });
    await delayed.page.clock.runFor(18_000);
    await server(delayed.page, "b").waitFor();
    assert.deepEqual(delayed.visits.map(({ key }) => key), ["a", "b"]);
  } finally { delayed.unblock(); await delayed.ctx.close(); }

  const stalled = await pageFor({ stall: true });
  await stalled.page.clock.install();
  await start(stalled.page);
  await player(stalled.page).evaluate((video) => {
    Object.defineProperties(video, { paused: { configurable: true, value: false }, readyState: { configurable: true, value: 2 } });
    video.dispatchEvent(new Event("waiting"));
  });
  await stalled.page.clock.runFor(14_000);
  await server(stalled.page, "b").waitFor();
  assert.deepEqual(stalled.visits.map(({ key }) => key), ["a", "b"]);
  await stalled.ctx.close();

  const opaqueSource = { ...source("a"), movieTemplate: "https://opaque.example/recovery-fixture/a/{id}" };
  const opaque = await pageFor({ opaque: true, list: [opaqueSource, source("b")] });
  await opaque.page.clock.install();
  await start(opaque.page);
  await opaque.page.frameLocator(".booth-frame iframe").getByText("Opaque player page with an error message").waitFor();
  await opaque.page.clock.runFor(25_000);
  await server(opaque.page, "a").waitFor();
  assert.deepEqual(opaque.visits.map(({ key }) => key), ["a"]);
  await opaque.ctx.close();
  assert.deepEqual(errors, []);
  console.log("Playback recovery browser checks: real media error, position handoff, bounded swaps, opt-out, offline wait, opening timeout, sustained stall, and opaque-frame protection.");
} finally { await browser.close(); }
