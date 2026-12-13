// Use a local Vite preview built with VITE_TMDB_API_KEY=fixture and an isolated Chromium browser.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:14864";
const browser = await chromium.launch({
  channel: "chrome", headless: true,
  args: ["--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1"],
});
const errors = [];
try {
  for (const phone of [false, true]) {
    const ctx = await browser.newContext({
      viewport: phone ? { width: 390, height: 844 } : { width: 1366, height: 890 },
      hasTouch: phone, isMobile: phone, reducedMotion: "reduce", serviceWorkers: "block",
    });
    await ctx.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname === "api.themoviedb.org") return route.fulfill({ json: {
        id: 42, title: "Test movie", name: "Test series", results: [], genres: [],
        seasons: [], episodes: [], overview: "", runtime: 120, number_of_seasons: 1,
      } });
      if (route.request().resourceType() === "document") return route.fulfill({
        contentType: "text/html", body: "<p>Local player fixture</p>",
      });
      return route.abort();
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    const button = (name) => page.getByRole("button", { name, exact: true });
    const server = (name) => button("Server: " + name);
    await page.goto(origin + "/watch/movie/42");
    await button("Continue as guest").click();
    await server("CinemaOS").waitFor();
    await server("CinemaOS").click();
    if (phone) {
      const pinned = page.getByRole("region", { name: "Primary servers" });
      await pinned.getByText("CinemaOS", { exact: true }).waitFor();
      assert.equal(await pinned.getByText("VidRift", { exact: true }).count(), 0);
    } else {
      const menu = page.getByRole("menu");
      const first = menu.getByRole("menuitem").first();
      await first.waitFor();
      assert.match(await first.textContent(), /CinemaOS/);
    }
    if (!phone) await page.keyboard.press("Escape");
    await button("Next server").click();
    await server("VidRift").waitFor();
    await page.goto(origin + "/watch/tv/42?season=1&episode=2");
    await server("VidRift").waitFor();
    if (phone) await server("VidRift").click();
    await button("Previous server").click();
    await server("CinemaOS").waitFor();
    await page.goto(origin + "/settings");
    await button("Device").click();
    await button("Manage sources").click();
    const radio = (name) => page.getByRole("radio", { name: "Set " + name + " as default" });
    assert.equal(await radio("CinemaOS").isChecked(), true);
    await page.getByRole("switch", { name: "CinemaOS enabled" }).click();
    assert.equal(await radio("CinemaOS").isDisabled(), true);
    assert.equal(await radio("VidRift").isChecked(), true);
    await page.goto(origin + "/watch/movie/42");
    await server("VidRift").waitFor();
    await ctx.close();
    console.log((phone ? "Phone" : "Desktop") + ": CinemaOS primary, cycle, selection persistence and disabled fallback passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
