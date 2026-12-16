// Use a local Vite preview built with VITE_TMDB_API_KEY=fixture. All metadata
// and frames are synthetic; no viewer profile or external provider is used.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = process.env.CRYONEX_TEST_ORIGIN || "http://127.0.0.1:14987";
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
const movie = (id) => ({
  id, title: "Film " + id, vote_average: 8, vote_count: 250,
  release_date: "2012-01-01", genre_ids: [80], overview: "Story " + id,
  genres: [{ id: 80, name: "Crime" }], runtime: 125,
});
try {
  for (const width of [390, 1366]) {
    const context = await browser.newContext({
      viewport: { width, height: 840 }, reducedMotion: "reduce", serviceWorkers: "block",
    });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === "api.themoviedb.org") {
        const id = Number(url.pathname.split("/").pop());
        return route.fulfill({ json: id ? {
          ...movie(id), similar: { results: [movie(id), movie(2), movie(3)] },
          recommendations: { results: [movie(2), movie(4)] },
        } : { results: [] } });
      }
      if (route.request().resourceType() === "document") {
        return route.fulfill({ contentType: "text/html", body: "<p>Test player</p>" });
      }
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror", (error) => errors.push(error.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const open = (id) => button("Open details for Film " + id);
    await page.goto(origin + "/watch/movie/1");
    await button("Continue as guest").click();
    await page.getByRole("tab", { name: "Similar" }).click();
    await open(2).waitFor();
    assert.equal(await open(1).count(), 0);
    assert.equal(await open(2).count(), 1);
    assert.match(await open(2).textContent(), /Recommended on TMDB/);
    assert.match(await open(3).textContent(), /Similar on TMDB/);
    await open(2).click();
    const dialog = page.getByRole("dialog");
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("button", { name: "Open details for Film 2" }).count(), 0);
    await button("More like Film 2").click();
    assert.equal(await button("More like Film 2").getAttribute("aria-pressed"), "true");
    await button("Hide Film 2 from suggestions").click();
    assert.equal(await button("More like Film 2").getAttribute("aria-pressed"), "false");
    await page.keyboard.press("Escape");
    await dialog.waitFor({ state: "hidden" });
    await open(2).waitFor({ state: "hidden" });
    await open(4).click();
    await dialog.waitFor();
    await dialog.getByRole("button", { name: "Open details for Film 3" }).waitFor();
    assert.equal(await dialog.getByRole("button", { name: "Open details for Film 2" }).count(), 0);
    assert.equal(await page.locator(".booth-frame iframe").count(), 1);
    await context.close();
    console.log(width, "watch and details: distinct neighbours, provenance, feedback, veto, single player");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
