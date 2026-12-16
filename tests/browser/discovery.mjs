// Run against a VITE_TMDB_API_KEY=fixture production preview. No network outside localhost.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14877");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const movie = (id, tv = false) => ({
  id, title: "Film " + id, name: "Series " + id, media_type: tv ? "tv" : "movie",
  release_date: "2020-01-04", first_air_date: "2020-01-04", vote_count: 400, vote_average: 8,
  original_language: "ja", overview: "Story.", poster_path: "/frame.jpg", backdrop_path: "/wide.jpg",
  genres: [{ id: 16, name: "Animation" }, { id: 18, name: "Drama" }], genre_ids: [16, 18],
  seasons: [], status: "Released",
});
const profile = { id: "fixture", name: "Fan", color: "blue" };
async function verify(width, height) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch: width <= 768, reducedMotion: "reduce", serviceWorkers: "block",
    storageState: { cookies: [], origins: [{ origin, localStorage: [{
      name: "cryonex-profiles", value: JSON.stringify({ state: { profiles: [profile], activeProfileId: profile.id }, version: 3 }),
    }] }] },
  });
  let blocked = false;
  await context.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.hostname === "image.tmdb.org") return route.fulfill({
      contentType: "image/svg+xml", headers: { "Access-Control-Allow-Origin": "*" },
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="500" height="281"><rect width="500" height="281" fill="#415566"/></svg>',
    });
    if (url.hostname !== "api.themoviedb.org") return route.abort();
    if (blocked) return route.fulfill({ status: 403, json: {} });
    const tv = url.pathname.includes("/tv");
    const detail = Number(url.pathname.split("/").at(-1));
    const second = url.searchParams.get("page") === "2";
    const skip = url.pathname.includes("/search/") && !second;
    const results = skip ? [{ ...movie(1, tv), original_language: "en" }]
      : Array.from({ length: 14 }, (_, i) => movie(i + (second ? 21 : 1), tv));
    return route.fulfill({
      json: detail ? { ...movie(detail, tv), recommendations: { results: [movie(77, tv)] } }
        : { genres: movie(1).genres, results, total_pages: 2 },
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => errors.push(e.message));
  const checkWidth = async () => {
    const overflow = await page.locator("#canvas-scroll").evaluate((el) =>
      Math.max(document.body.scrollWidth - innerWidth, el.scrollWidth - el.clientWidth));
    assert.ok(overflow <= 1, "Overflow at " + width);
  };
  await page.goto(origin);
  const rail = page.getByRole("region", { name: "For you" });
  const play = rail.locator("a[href*='/watch/']");
  await play.first().waitFor();
  assert.equal(await play.count(), 12);
  await rail.getByText(/Popular picks to start/).waitFor();
  await checkWidth();
  const movies = rail.getByRole("radio", { name: "Movies" });
  await movies.focus();
  await page.keyboard.press("End");
  await rail.getByRole("radio", { name: "Series", checked: true }).waitFor();
  assert.ok((await play.evaluateAll((ls) => ls.map((l) => l.pathname))).every((p) => p.includes("/tv/")));
  await movies.click();
  const first = rail.locator("article").first();
  const label = await first.locator(".scene-caption b").innerText();
  const voted = rail.locator("article").filter({ has: page.getByText(label, { exact: true }) });
  await first.locator("[data-vote=hidden]").click();
  await rail.getByRole("button", { name: "Undo" }).click();
  assert.equal(await voted.count(), 1, "Undo restores the title");
  await voted.locator("[data-vote=liked]").click();
  await rail.getByText("Because you liked " + label, { exact: true }).first().waitFor();
  assert.equal(await voted.count(), 0);
  await page.reload();
  await rail.getByRole("button", { name: "Tune picks" }).click();
  await rail.getByRole("button", { name: "Remove " + label + " from Liked" }).click();
  await rail.getByText("Liked (0)").waitFor();
  await rail.getByRole("button", { name: "Tune picks" }).click();
  await rail.getByText(/Popular picks to start/).waitFor();
  await page.getByRole("link", { name: "Anime", exact: true }).first().click();
  const anime = page.locator(".anime-page");
  await anime.getByRole("region", { name: "Featured anime" }).waitFor();
  await anime.getByRole("button", { name: "Next featured anime" }).click();
  await anime.getByRole("heading", { name: "Series 2", exact: true }).waitFor();
  await anime.getByRole("radio", { name: "Films" }).click();
  await anime.getByRole("radio", { name: "Films", checked: true }).waitFor();
  await anime.getByRole("combobox", { name: "Anime genre" }).selectOption("18");
  await page.waitForURL((u) => u.searchParams.get("genre") === "18");
  await anime.getByRole("radio", { name: "Top rated" }).click();
  await page.waitForURL((u) => u.searchParams.get("genre") === "18" && u.searchParams.get("sort") === "top");
  await anime.getByRole("textbox", { name: "Search anime" }).fill("ocean");
  await anime.getByRole("button", { name: "Run anime search" }).click();
  await anime.getByText(/No anime films match/).waitFor();
  await anime.getByRole("button", { name: "Next page" }).click();
  await anime.locator(".anime-grid article").filter({ hasText: "Film 21" }).waitFor();
  await checkWidth();
  blocked = true;
  await page.reload();
  await anime.getByRole("button", { name: "Try again" }).waitFor();
  blocked = false;
  await anime.getByRole("button", { name: "Retry genres" }).click();
  await anime.locator(".anime-grid article").first().waitFor();
  await checkWidth();
  await context.close();
}
try {
  for (const viewport of [[1440, 980], [390, 844], [320, 690]]) await verify(...viewport);
  assert.deepEqual(errors, []);
  console.log("Discovery checks passed: keyboard, feedback, undo, persistence, anime filters, paging through empty results and retry.");
} finally {
  await browser.close();
}
