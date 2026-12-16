// Use the local preview and 60-second CRYONEX_PARTY_FIXTURE MP4 from
// playback-recovery.mjs. Neither player nor metadata ever leaves localhost.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.CRYONEX_TEST_ORIGIN || "http://127.0.0.1:14787";
const clip = await readFile(process.env.CRYONEX_PARTY_FIXTURE);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const styles = ["y2k", "screening", "horizon", "journal", "guide", "cinema-lounge", "crossbar",
  "marquee", "index", "after-hours", "orbit", "mosaic", "video-store", "quick"];
const errors = [];
const media = {
  id: 42, title: "A Long Journey", name: "A Long Journey", runtime: 60, overview: "An unexpected arrival.",
  vote_average: 8.2, genres: [{ id: 18, name: "Drama" }], seasons: [{ id: 1, season_number: 1, name: "Season 1", episode_count: 12 }],
  episodes: Array.from({ length: 12 }, (_, i) => ({
    id: i + 1, name: i ? "Chapter " + (i + 1) : "Through the Looking Glass", episode_number: i + 1,
    runtime: 40, overview: "A mysterious message arrives, and two friends must decide who they can trust.",
  })), results: [],
};
const providers = ["Local A", "Local B"].map((name, index) => ({
  id: "qa" + index, name, badge: null, enabled: true,
  movieTemplate: origin + "/test-source/" + index + "/{id}",
  tvTemplate: origin + "/test-source/" + index + "/{id}/{season}/{episode}",
}));

async function context(uiStyle) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, reducedMotion: "reduce", serviceWorkers: "block" });
  await ctx.addInitScript(({ origin, uiStyle, providers }) => {
    if (location.origin !== origin || localStorage.getItem("cryonex-profiles")) return;
    const persist = (key, state, version) => localStorage.setItem(key, JSON.stringify({ state, version }));
    persist("cryonex-profiles", { profiles: [{ id: "qa", name: "QA", color: "blue" }], activeProfileId: "qa" }, 3);
    persist("cryonex-appearance", { compatibilityMode: false }, 6);
    persist("cryonex-store::qa", {
      providers, activeProviderId: providers[0].id, watchlist: [], continueWatching: [], episodeProgress: {},
      cinema: { uiStyle, tone: "midnight", home: "spotlight", layout: "posters", width: "guide", dim: false, dock: true, compact: false, still: true },
    }, 9);
  }, { origin, uiStyle, providers });
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.hostname === "api.themoviedb.org") return route.fulfill({ json: media });
    if (u.origin !== origin) return route.abort();
    if (u.pathname.startsWith("/test-source/")) return route.fulfill({
      contentType: "text/html",
      body: '<style>body{margin:0;background:black}video{width:100%;height:100vh}</style><video muted preload="auto" src="/test-clip.mp4"></video>',
    });
    if (u.pathname === "/test-clip.mp4") {
      const range = /^bytes=(\d+)-(\d*)$/.exec(route.request().headers().range ?? "");
      if (!range) return route.fulfill({ body: clip, contentType: "video/mp4" });
      const start = Number(range[1]);
      const end = Math.min(range[2] ? Number(range[2]) : clip.length - 1, clip.length - 1);
      return route.fulfill({ status: 206, contentType: "video/mp4",
        headers: { "content-range": `bytes ${start}-${end}/${clip.length}`, "accept-ranges": "bytes" },
        body: clip.subarray(start, end + 1) });
    }
    return route.continue();
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror", error => errors.push(error.message));
  return { ctx, page };
}

const button = (page, name) => page.getByRole("button", { name, exact: true });
async function geometry(page, tag) {
  const faults = await page.evaluate(async () => {
    await document.fonts.ready;
    const faults = [];
    const frame = document.querySelector(".booth-frame iframe").getBoundingClientRect();
    const player = document.querySelector(".booth-frame").getBoundingClientRect();
    if (!frame.width || !frame.height || Math.abs(frame.width - player.width) > 1 || Math.abs(frame.height - player.height) > 1) faults.push("frame");
    for (const el of document.querySelectorAll(".booth, .booth-native, .booth-tools, .booth-program, .booth-season, .booth-tabs, .booth-steps")) {
      if (el.scrollWidth > el.clientWidth + 1) faults.push(el.className + " overflow " + (el.scrollWidth - el.clientWidth));
    }
    const keys = Array.from(document.querySelectorAll(".booth-tools button, .booth-native button, .booth-actions button, .booth-tabs button, .booth-season :is(input, select, button)"));
    for (const key of keys) {
      const r = key.getBoundingClientRect();
      if (r.width && (r.x < -1 || r.right > innerWidth + 1 || r.height < 43.9)) faults.push(key.outerHTML.slice(0, 90));
      if (r.width && key.closest(".booth-projector") && r.top < frame.bottom - 1) faults.push("controls overlapping frame");
    }
    return faults;
  });
  assert.deepEqual(faults, [], tag);
}

try {
  const signatures = new Set();
  for (const style of styles) {
    const { ctx, page } = await context(style);
    await page.goto(origin + "/watch/tv/42?season=1&episode=1");
    await page.locator("html[data-site-theme=" + style + "]").waitFor();
    await page.getByRole("slider", { name: "Seek video" }).waitFor();
    await page.locator(".booth-chapter[aria-current=true]").waitFor();
    assert.equal(await page.locator(".booth-frame iframe").count(), 1);
    const cases = style === "y2k" ? [[1440,960],[390,844],[320,660],[768,1050],[1024,768],[844,390]] : [[1440,960],[390,844]];
    for (const [width, height] of cases) {
      await page.setViewportSize({ width, height });
      await geometry(page, style + " / " + width);
    }
    await page.setViewportSize({ width: 1440, height: 960 });
    signatures.add(await page.locator(".booth-program").evaluate(el => {
      const box = getComputedStyle(el);
      const title = getComputedStyle(el.querySelector("h2"));
      return [box.background, box.border, title.fontFamily, title.fontWeight].join("/");
    }));
    const current = page.getByRole("tab", { name: "Episodes" });
    await current.press("ArrowRight");
    await page.locator(".booth-cast").waitFor();
    await page.getByRole("tab", { name: "Cast" }).press("Home");
    assert.equal(await current.getAttribute("aria-selected"), "true");
    const lights = button(page, "Cinema dim");
    await lights.click();
    assert.equal(await page.locator(".booth[data-dim=true]").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(0, 0, 0)");
    await lights.click();
    if (style === "y2k") {
      assert.ok(await page.locator(".booth .deck-glyph").count() >= 12);
      await button(page, "Play video").press("l");
      await page.waitForFunction(() => document.querySelector(".booth-timeline input").valueAsNumber >= 9);
      await button(page, "Play video").press("m");
      await button(page, "Mute video").waitFor();
      await button(page, "Play video").press("k");
      await page.locator(".booth[data-playing=true]").waitFor();
      await button(page, "Pause video").click();
      await button(page, "Wide theater width").click();
      await geometry(page, "Y2K wide");
      await button(page, "Standard theater width").click();
      await button(page, "Enter fullscreen").click();
      await page.locator(".booth-projector[data-full=true]").waitFor();
      await geometry(page, "Y2K fullscreen");
      await button(page, "Exit fullscreen").click();
      await button(page, "Save time").click();
      await page.getByLabel("Where did you pause?").press("Escape");
      await button(page, "Next server").click();
      await button(page, "Server: Local B").waitFor();
      await button(page, "Next Episode").click();
      await page.waitForURL(/episode=2/);
      await page.locator(".booth-frame iframe").waitFor();
      await page.goto(origin + "/watch/movie/42");
      await page.getByRole("tab", { name: "About" }).waitFor();
      await geometry(page, "Y2K movie");
    }
    await ctx.close();
  }
  assert.deepEqual(errors, []);
  assert.equal(signatures.size, styles.length);
  console.log("Theater: 14 distinct programs, desktop + phone, keyboard tabs, blackout, Y2K 320 to 1440, transport, fullscreen, server + episode changes and movie.");
} finally {
  await browser.close();
}
