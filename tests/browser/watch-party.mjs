// In another shell: VITE_TMDB_API_KEY=fixture npm run dev -- --host 127.0.0.1 --port 14783
// Fixture: ffmpeg -f lavfi -i color=c=0x152238:s=160x90:r=10 -t 60 -c:v libx264 -movflags +faststart -pix_fmt yuv420p /tmp/cryonex-party-fixture.mp4
// CRYONEX_PARTY_FIXTURE=/tmp/cryonex-party-fixture.mp4 node tests/browser/watch-party.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.CRYONEX_TEST_ORIGIN || "http://127.0.0.1:14783";
const fixture = await readFile(process.env.CRYONEX_PARTY_FIXTURE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
async function device(phone, playable = true) {
  const ctx = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1360, height: 900 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await ctx.addInitScript((base) => {
    if (location.origin !== base || localStorage.getItem("cryonex-profiles")) return;
    localStorage.setItem("cryonex-profiles", JSON.stringify({ state: { profiles: [{ id: "qa", name: "QA", color: "blue" }], activeProfileId: "qa" }, version: 3 }));
    localStorage.setItem("cryonex-store::qa", JSON.stringify({ state: {
      providers: [{ id: "fixture", enabled: true, name: "Local player",
        movieTemplate: base + "/wp-fixture/player/{id}",
        tvTemplate: base + "/wp-fixture/player/{id}/{season}/{episode}" }],
      activeProviderId: "fixture", watchlist: [], continueWatching: [], episodeProgress: {},
    }, version: 8 }));
  }, origin);
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) {
      if (url.pathname.startsWith("/wp-fixture/player/")) {
        return route.fulfill({ contentType: "text/html", body: playable
          ? '<video muted controls preload="auto" src="/wp-fixture/media.mp4"></video>' : "<p>Manual test player</p>" });
      }
      if (url.pathname === "/wp-fixture/media.mp4") {
        const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
        if (!range) return route.fulfill({ body: fixture, contentType: "video/mp4" });
        const start = Number(range[1]), end = Math.min(range[2] ? Number(range[2]) : fixture.length - 1, fixture.length - 1);
        return route.fulfill({ status: 206, contentType: "video/mp4",
          headers: { "content-range": `bytes ${start}-${end}/${fixture.length}`, "accept-ranges": "bytes" },
          body: fixture.subarray(start, end + 1) });
      }
      return route.continue();
    }
    if (url.hostname === "api.themoviedb.org") return route.fulfill({ json: { id: 42, title: "Watch Party Fixture", name: "Watch Party Fixture", genres: [], runtime: 1, seasons: [], episodes: [], results: [] } });
    return route.abort();
  });
  const page = await ctx.newPage();
  page.on("pageerror", (err) => errors.push(err.message));
  page.setDefaultTimeout(8500);
  return page;
}
const button = (page, name) => page.getByRole("button", { name, exact: true });
const room = (page) => page.getByRole("region", { name: "Watch party", exact: true });
const player = (page) => page.frameLocator(".booth-frame iframe").locator("video");
async function until(check) {
  for (let i = 0; i < 45; i++) {
    if (await check()) return;
    await new Promise((done) => setTimeout(done, 200));
  }
  throw new Error("Timed out waiting for matching playback");
}
try {
  const owner = await device(false);
  const guest = await device(true);
  await owner.goto(origin + "/watch/movie/42");
  await button(owner, "Watch together").click();
  await button(owner, "Start watch party").click();
  await room(owner).getByText("Sync-capable player").waitFor();
  const link = await owner.getByLabel("Private invite link").inputValue();
  assert.match(link, /\/watch\/movie\/42#party=[A-Za-z0-9_-]{32}$/);
  await guest.goto(link);
  await button(guest, "Join party").click();
  await button(guest, "Follow host playback").click();
  await player(owner).evaluate((video) => { video.currentTime = 12; return video.play(); });
  await until(() => player(guest).evaluate((video) => !video.paused && video.currentTime >= 11.5));
  await player(owner).evaluate((video) => { video.pause(); video.currentTime = 27; });
  await until(() => player(guest).evaluate((video) => video.paused && Math.abs(video.currentTime - 27) < 0.4));
  await button(owner, "End party").click();
  await room(guest).getByRole("alert").getByText("This party has ended or the invite is invalid.").waitFor();

  const manualHost = await device(false, false);
  const manualGuest = await device(true, false);
  await manualHost.goto(origin + "/watch/tv/42?season=2&episode=3");
  await button(manualHost, "Watch together").click();
  await button(manualHost, "Start watch party").click();
  const manualLink = await manualHost.getByLabel("Private invite link").inputValue();
  assert.match(manualLink, /season=2&episode=3#party=/);
  await manualGuest.goto(manualLink);
  await button(manualGuest, "Join party").click();
  await room(manualGuest).getByText("Manual sync for this source").waitFor();
  await manualHost.getByText("Your playback time").locator("input").fill("12:43");
  await button(manualHost, "Send paused").click();
  await room(manualGuest).getByText("12:43", { exact: true }).waitFor();
  assert.equal(await button(manualGuest, "Follow host playback").count(), 0);
  assert.equal(await manualGuest.evaluate(() => document.documentElement.scrollWidth > window.innerWidth), false);
  if (process.env.CRYONEX_PARTY_SHOT) {
    await room(manualGuest).screenshot({ path: process.env.CRYONEX_PARTY_SHOT });
  }
  await manualHost.getByRole("link", { name: "Back to browse" }).click();
  await room(manualGuest).getByRole("alert").getByText("This party has ended or the invite is invalid.").waitFor();
  assert.deepEqual(errors, []);
  console.log("Desktop → phone watch party: join, native play/seek/pause, close, exact TV episode, manual sync fallback passed.");
} finally { await browser.close(); }
