// Run against a local preview built with VITE_TMDB_API_KEY=fixture.
// Only the local app and stub metadata/player responses are reachable.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:14771";
const out = process.env.CINEMA_SHOTS;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const profile = { id: "demo", name: "Rae", color: "blue" };
const provider = { id: "fixture", enabled: true, name: "Local player",
  movieTemplate: origin + "/fixture/movie/{id}", tvTemplate: origin + "/fixture/tv/{id}/{season}/{episode}" };
const title = { id: 92, title: "Arctic Signal", mediaType: "tv", posterPath: null, backdropPath: null };
const position = { ...title, season: 2, episode: 3, positionSeconds: 763, durationSeconds: 1800,
  providerId: "fixture", finished: false, lastWatchedAt: Date.now() };
const watchlist = [{ ...title, overview: "On the ice.", voteAverage: 8, releaseYear: 2026, addedAt: Date.now() },
  { ...title, id: 38, title: "Corners", mediaType: "movie", overview: "A short.", voteAverage: 7, releaseYear: 2024, addedAt: Date.now() - 3000 }];
const seed = {
  "cryonex-profiles": { state: { profiles: [profile], activeProfileId: profile.id }, version: 3 },
  "cryonex-store::demo": { state: {
    providers: [provider], activeProviderId: "fixture", watchlist, continueWatching: [position],
    episodeProgress: { "tv:92:2:3": position, "tv:92:2:2": { ...position, episode: 2, positionSeconds: 321, lastWatchedAt: Date.now() - 30000 } },
  }, version: 8 },
};
async function device(viewport, initial = {}) {
  const ctx = await browser.newContext({
    viewport, reducedMotion: "reduce", serviceWorkers: "block", permissions: ["clipboard-read", "clipboard-write"],
    storageState: { cookies: [], origins: [{ origin, localStorage: Object.entries(initial)
      .map(([name, value]) => ({ name, value: JSON.stringify(value) })) }] },
  });
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin && !url.pathname.startsWith("/fixture")) return route.continue();
    if (url.hostname === "api.themoviedb.org") {
      const raw = { id: 92, name: "Arctic Signal", title: "Arctic Signal", genres: [], media_type: "tv",
        first_air_date: "2026-02-01", vote_average: 8, poster_path: null, backdrop_path: null,
        overview: "On the ice.", episode_run_time: [30], number_of_seasons: 2,
        seasons: [{ id: 1, name: "Season 2", season_number: 2, episode_count: 3, poster_path: null, overview: "" }],
        episodes: [1,2,3].map((n) => ({ episode_number: n, season_number: 2, name: "Episode " + n,
          id: n, overview: "", still_path: null, runtime: 30, air_date: "2026-01-01", vote_average: 8 })),
      };
      return route.fulfill({ json: { ...raw, results: [raw] } });
    }
    if (route.request().resourceType() === "document") return route.fulfill({
      contentType: "text/html", body: "<p>Controlled player fixture</p>",
    });
    return route.abort();
  });
  await ctx.addInitScript(() => {
    let value;
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text) => { value = text; }, readText: async () => value },
    });
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => errors.push(e.message));
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true });
const radio = (p, name) => p.getByRole("radio", { name, exact: true });
async function shot(p, name) {
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(450);
  const overflow = await p.evaluate(() => {
    const main = document.getElementById("canvas-scroll");
    return Math.max(document.body.scrollWidth - innerWidth, main.scrollWidth - main.clientWidth);
  });
  assert.ok(overflow <= 1, name + " overflow: " + overflow);
  if (out) await p.screenshot({ path: out + "/" + name + ".png" });
}
const read = (p) => p.evaluate(() => {
  const { profiles, activeProfileId } = JSON.parse(localStorage["cryonex-profiles"]).state;
  const item = localStorage["cryonex-store::" + activeProfileId];
  return { profiles, activeProfileId, app: item && JSON.parse(item).state };
});
const code = "local-test-only-2026";

try {
  const a = await device({ width: 1440, height: 990 }, seed);
  const b = await device({ width: 390, height: 844 });
  await a.goto(origin + "/");
  await button(a, "Open settings").click();
  await button(a, "Halogen").click();
  await radio(a, "Library").click();
  await radio(a, "Scenes").click();
  await radio(a, "Wide").click();
  for (const name of ["Compact grid", "Resume dock", "Reduce motion", "Start with lights down"]) {
    await a.getByRole("switch", { name }).click();
  }
  await a.reload();
  await button(a, "Halogen").waitFor();
  assert.equal(await button(a, "Halogen").getAttribute("aria-pressed"), "true");
  assert.equal((await read(a)).app.cinema.dock, false);
  await shot(a, "Cryonex-Your-Cinema");
  await button(a, "Transfer").click();
  await shot(a, "Cryonex-Transfer");
  await a.locator("#pass-code").fill(code);
  await button(a, "Create pass").click();
  const download = a.waitForEvent("download");
  await button(a, "Save file").click();
  const file = await (await download).path();
  const payload = await readFile(file, "utf8");
  assert.match(payload, /^CX1\./);
  assert.ok(!payload.includes("Arctic Signal"));
  await button(a, "Copy pass").click();
  assert.equal(await a.evaluate(() => navigator.clipboard.readText()), payload);
  console.log("Desktop profile: saved preferences, encrypted file + clipboard passed");
  await button(a, "Profiles for Rae").click();
  await a.getByRole("menuitem", { name: "Continue as guest" }).click();
  await button(a, "Profiles for Guest").waitFor();
  await a.locator("#pass-code").waitFor();
  assert.equal(await a.locator("#pass-code").inputValue(), "");
  assert.equal(await a.locator("textarea").count(), 0);
  assert.equal((await read(a)).app.watchlist.length, 0);
  assert.equal((await read(a)).app.cinema.tone, "midnight");
  await button(a, "Profiles for Guest").click();
  await a.getByRole("menuitemradio", { name: "Rae" }).click();
  await button(a, "Profiles for Rae").waitFor();
  assert.equal((await read(a)).app.watchlist.length, 2);
  assert.equal((await read(a)).app.cinema.tone, "amber");
  await button(a, "Device").click();
  await button(a, "Manage sources").waitFor();
  await button(a, "Data").click();
  await a.getByRole("heading", { name: "Your data" }).waitFor();
  console.log("Profile switch cleared the pass and isolated the library; existing settings accessible");
  await b.goto(origin + "/");
  await button(b, "Import pass").click();
  await b.locator("input[type=file]").setInputFiles({ name: "Pass.txt", mimeType: "text/plain", buffer: Buffer.from(payload) });
  await b.locator("#pass-code").fill("wrong-secret-98765");
  await button(b, "Preview import").click();
  await b.getByText(/didn’t unlock/).waitFor();
  assert.equal((await read(b)).profiles.length, 0);
  await b.locator("#pass-code").fill(code);
  await button(b, "Preview import").click();
  await button(b, "Import as new profile").waitFor();
  assert.equal((await read(b)).profiles.length, 0);
  await shot(b, "Cryonex-Import-Mobile");
  await button(b, "Import as new profile").click();
  await b.getByRole("heading", { name: "Your library" }).waitFor();
  const after = await read(b);
  assert.equal(after.profiles.length, 1);
  assert.notEqual(after.activeProfileId, profile.id);
  assert.deepEqual(after.app.watchlist, watchlist);
  assert.deepEqual(after.app.cinema, (await read(a)).app.cinema);
  assert.equal(after.app.episodeProgress["tv:92:2:2"].positionSeconds, 321);
  assert.equal(after.app.continueWatching[0].positionSeconds, 763);
  assert.equal(after.app.continueWatching[0].providerId, null);
  assert.ok(!JSON.stringify(after.app).includes("Local player"));
  await b.reload();
  await b.getByRole("link", { name: /Continue Arctic Signal/ }).click();
  const iframe = b.locator("iframe");
  await iframe.waitFor();
  assert.equal(new URL(await iframe.getAttribute("src")).searchParams.get("start"), "763");
  assert.equal(await b.locator(".booth").getAttribute("data-wide"), "true");
  assert.equal(await b.locator(".booth").getAttribute("data-dim"), "true");
  await b.setViewportSize({ width: 1320, height: 824 });
  await button(b, "Standard theater width").click();
  await button(b, "Cinema dim").click();
  assert.equal(await b.locator(".booth").getAttribute("data-wide"), "false");
  assert.equal(await b.locator(".booth").getAttribute("data-dim"), "false");
  await b.setViewportSize({ width: 390, height: 844 });
  await b.goto(origin + "/watch/tv/92?season=2&episode=2");
  await iframe.waitFor();
  assert.equal(new URL(await iframe.getAttribute("src")).searchParams.get("start"), "321");
  console.log("Mobile transfer: wrong code refused, preview made no changes, new profile persisted, both episode seeks requested");
  await b.goto(origin + "/movies");
  assert.equal(await button(b, "Widescreen view").getAttribute("aria-pressed"), "true");
  await button(b, "Poster view").click();
  await b.locator('button[aria-label="Poster view"][aria-pressed=true]').waitFor();
  assert.equal(await button(b, "Poster view").getAttribute("aria-pressed"), "true");
  await button(b, "Open settings").click();
  await button(b, "Halogen").waitFor();
  await shot(b, "Cryonex-Mobile");
  await button(b, "Glacier").click();
  await button(b, "Transfer").click();
  await radio(b, "Import pass").click();
  await b.locator("#incoming-pass").fill(payload);
  await b.locator("#pass-code").fill(code);
  await button(b, "Preview import").click();
  await radio(b, "Merge here").click();
  await button(b, "Confirm merge").click();
  await b.getByText("Import complete").waitFor();
  assert.equal((await read(b)).app.cinema.tone, "midnight");
  assert.equal((await read(b)).app.watchlist.length, 2);
  assert.equal((await read(b)).profiles.length, 1);
  for (const width of [320, 768, 820, 1024]) {
    await b.setViewportSize({ width, height: 800 });
    await button(b, "Personalize").click();
    await shot(b, "Layout-" + width);
  }
  assert.deepEqual(errors, []);
  console.log("Mobile copy/paste merge, custom catalogue default, manual override, layout checks and zero page errors passed");
} finally {
  await browser.close();
}
