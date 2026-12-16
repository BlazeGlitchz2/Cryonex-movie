// Build with VITE_TMDB_API_KEY=fixture and point PREVIEW_PORT at local vite preview.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14980");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errors = [];
try {
  const saved = { state: { profiles: [{ id: "first", name: "First viewer", color: "blue" }], activeProfileId: "first" }, version: 3 };
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 930 }, reducedMotion: "reduce", serviceWorkers: "block",
      storageState: { cookies: [], origins: [{ origin, localStorage: [{ name: "cryonex-profiles", value: JSON.stringify(saved) }] }] } });
    await context.route("**/*", (route) => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on("pageerror", e => errors.push(e.message));
    await page.goto(origin + "/settings");
    const root = page.locator("[data-ui-style]");
    const group = page.getByRole("group", { name: "Interface style" });
    assert.equal(await root.getAttribute("data-ui-style"), "screening");
    await group.getByRole("radio", { name: /Film journal/ }).check();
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
    assert.equal(await root.getAttribute("data-ui-style"), "quick");
    if (process.env.CINEMA_SHOTS && width === 1440) {
      await group.scrollIntoViewIfNeeded();
      await page.screenshot({ path: process.env.CINEMA_SHOTS + "/Cryonex Movie - Interface Styles.png" });
    }
    const overflow=await page.evaluate(() => document.body.scrollWidth-innerWidth);
    assert.ok(overflow<=1, `Page overflow at ${width}px`);
    await page.getByRole("button", { name: "Reset preferences" }).click();
    assert.equal(await root.getAttribute("data-ui-style"), "screening");
    await context.close();
  }
  assert.deepEqual(errors, []);
  console.log("Interface styles: desktop/mobile, saved selection, profile isolation and reset passed.");
} finally { await browser.close(); }
