// Build with VITE_TMDB_API_KEY=fixture and point PREVIEW_PORT at local vite preview.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14980");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
try {
  const saved = { state: { profiles: [{ id: "first", name: "First viewer", color: "blue" }], activeProfileId: "first" }, version: 3 };
  for (const width of [1440, 1024, 768, 390, 320]) {
    const context = await browser.newContext({ viewport: { width, height: 930 }, reducedMotion: "reduce", serviceWorkers: "block",
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: "cryonex-profiles", value: JSON.stringify(saved) }] }] } });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (url.hostname !== "api.themoviedb.org") return route.abort();
      if (url.pathname.includes("/genre/")) return route.fulfill({json:{genres:[{id:18,name:"Drama"}]}});
      const tv = url.pathname.includes("/tv");
      const item = { id: 10, title: "Night Crossing", name: "Night Crossing", media_type: tv ? "tv" : "movie",
        release_date: "2019-01-01", first_air_date: "2019-01-01", vote_average: 8, vote_count: 1400, genre_ids: [18], genres: [], overview: "A quiet science-fiction story.", status: "Released" };
      const more = { ...item, id: 11, title: "Second Story", name: "Second Story" };
      return route.fulfill({ json: /\/(10|11)$/.test(url.pathname) ? item : { results: [item, more], page: 1, total_pages: 1 } });
    });
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin + "/settings");
    const root = page.locator("[data-ui-style]");
    const group = page.getByRole("group", { name: "Interface style" });
    assert.equal(await root.getAttribute("data-ui-style"), "screening");
    await group.getByRole("radio", { name: /Film journal/ }).check();
    await page.getByRole("button", { name: "Apply style" }).click();
    assert.equal(await root.getAttribute("data-ui-style"), "journal");
    await page.reload();
    await group.getByRole("radio", { name: /Film journal/ }).waitFor();
    assert.equal(await group.getByRole("radio", { name: /Film journal/ }).isChecked(), true);
    assert.equal(await root.getAttribute("data-ui-style"), "journal");
    await page.evaluate(() => {
      const k="cryonex-profiles", p=JSON.parse(localStorage.getItem(k));
      p.state.profiles=[{id:"second",name:"Second viewer",color:"amber"}];
      p.state.activeProfileId="second";
      localStorage.setItem(k,JSON.stringify(p));
    });
    await page.reload();
    await group.getByRole("radio", { name: /Screening room/ }).waitFor();
    assert.equal(await root.getAttribute("data-ui-style"), "screening");
    await group.getByRole("radio", { name: /Quick browse/ }).check();
    await page.getByRole("button", { name: "Apply style" }).click();
    assert.equal(await root.getAttribute("data-ui-style"), "quick");
    if (process.env.CINEMA_SHOTS && width === 1440) {
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: process.env.CINEMA_SHOTS + "/Cryonex Movie - Interface Styles.png" });
    }
    const overflow=await page.evaluate(() => document.body.scrollWidth-innerWidth);
    assert.ok(overflow<=1, `Page overflow at ${width}px`);
    const height = async () => {
      await page.goto(origin);
      return (await page.locator(".film-screen").boundingBox())?.height ?? 0;
    };
    const quickHeight = await height();
    await page.goto(origin + "/settings");
    await page.getByRole("button", { name: "Reset preferences" }).click();
    assert.equal(await root.getAttribute("data-ui-style"), "screening");
    const normalHeight = await height();
    assert.ok(quickHeight > 0 && normalHeight > quickHeight + 20, `Quick browse should condense spotlight at ${width}: ${quickHeight} v ${normalHeight}`);
    const layouts = [["Horizon", "horizon"], ["Film journal", "journal"], ["Viewing guide", "guide"]];
    for (const [label, id] of layouts) {
      await page.goto(origin + "/settings");
      await group.getByRole("radio", { name: new RegExp(label) }).check();
      await page.getByRole("button", { name: "Apply style" }).click();
      assert.equal(await root.getAttribute("data-ui-style"), id);
      await page.getByRole("link", { name: "View Home" }).click();
      await page.locator(".film-screen").waitFor();
      const rail = page.getByRole("group", { name: "Choose a featured title" });
      const first = rail.getByRole("button").first();
      const second = rail.getByRole("button").nth(1);
      await first.focus();
      await page.keyboard.press(id === "guide" ? "ArrowDown" : "ArrowRight");
      assert.equal(await second.getAttribute("aria-pressed"), "true");
      assert.equal(await second.evaluate((e) => document.activeElement === e), true);
      const shape = await page.locator(".film-stage").evaluate((stage) => ({
        layout: getComputedStyle(stage).display, screen: getComputedStyle(stage.querySelector(".film-screen")).display,
        nav: getComputedStyle(stage.querySelector(".film-selection")).position,
        overflow: document.querySelector("#canvas-scroll").scrollWidth - document.querySelector("#canvas-scroll").clientWidth,
      }));
      if (id === "guide") assert.equal(shape.layout, "grid");
      if (id === "journal") assert.equal(shape.screen, "grid");
      if (id === "horizon") assert.equal(shape.nav, "static");
      assert.ok(shape.overflow <= 1, "Content overflow in " + id + " at " + width + ": " + shape.overflow);
      await page.goto(origin + "/movies");
      await page.getByRole("heading", { name: "Movies", exact: true }).waitFor();
      await page.getByRole("button", { name: "Widescreen view" }).click();
      await page.waitForURL((url) => url.searchParams.get("layout") === "scenes");
      await page.locator('button[aria-label="Widescreen view"][aria-pressed="true"]').waitFor();
      await page.getByRole("combobox", { name: "Browse by genre" }).selectOption("18");
      await page.waitForURL((url) => url.searchParams.get("genre") === "18" && url.searchParams.get("layout") === "scenes");
      const catalogOverflow = await page.locator("#canvas-scroll").evaluate(e => e.scrollWidth - e.clientWidth);
      assert.ok(catalogOverflow <= 1, "Catalogue overflow in " + id + " at " + width);
      await page.goto(origin + "/anime");
      await page.locator(".anime-page").waitFor();
      assert.equal(await page.locator(".scope-shell").getAttribute("data-anime"), "true");
      assert.equal(await root.getAttribute("data-ui-style"), id);
    }
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log("Interface styles: desktop/mobile, saved selection, profile isolation and reset passed.");
} finally { await browser.close(); }
