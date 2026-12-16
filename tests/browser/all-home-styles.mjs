// Build with VITE_TMDB_API_KEY=fixture; only local app and mocked TMDB fixtures.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14996");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const widths = process.env.CX_WIDTHS?.split(",").map(Number) ?? [1440, 390];
const ids = ["screening","horizon","journal","guide","cinema-lounge","crossbar","marquee","index","after-hours","orbit","y2k","mosaic","video-store","quick"];
const names = {"horizon":"Horizon","orbit":"Orbit","y2k":"Y2K Media"};
const errors = [];
const fixture = (i, type = "movie") => ({
  id:i, title:"Feature "+i, name:"Feature "+i, media_type:type, overview:"A story worth watching.",
  release_date:"2021-01-01", first_air_date:"2021-01-01", original_language: "ja",
  adult:false, vote_average:7.5, vote_count:180, genre_ids:[16], poster_path:null, backdrop_path:null,
});
const check = async (page, width, style) => {
  const overflow = await page.locator("#canvas-scroll").evaluate(e=>e.scrollWidth-e.clientWidth);
  assert.ok(overflow <= 1, `Horizontal overflow ${width} ${style}: ${overflow}`);
};
try {
  for (const width of widths) {
    const profileStore={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
    const context = await browser.newContext({storageState:{cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profileStore)}]}]},viewport:{width,height:810},reducedMotion:"reduce",hasTouch:width<600,serviceWorkers:"block"});
    const browse = [];
    let failOnce = false, home = true;
    await context.route("**/*", async route => {
      const u = new URL(route.request().url());
      if (u.origin === origin) return route.continue();
      if (u.hostname !== "api.themoviedb.org") return route.abort();
      if (u.pathname.includes("/genre/")) return route.fulfill({json:{genres:[{id:16,name:"Animation"}]}});
      const type = u.pathname.includes("/tv") ? "tv" : "movie";
      const page = Number(u.searchParams.get("page") || 1);
      if (u.pathname === "/3/discover/movie") {
        browse.push([page, u.searchParams.get("with_genres")]);
        if (page === 2 && failOnce && u.searchParams.has("with_genres")) return route.fulfill({status:400,json:{}});
      }
      const genre = Number(u.searchParams.get("with_genres") || 0);
      const offset = home && u.pathname.includes("/discover/") ? (genre + 1) * 1000 : 0;
      const results = Array.from({length:17},(_,idx)=>fixture(offset+(page-1)*15+idx+1,type));
      if (u.pathname.endsWith("/episodes")) return route.fulfill({json:{episodes:[]}});
      return route.fulfill({json:{...fixture(1,type), genres:[], results, page, total_pages:3}});
    });
    const page = await context.newPage();
    page.on("pageerror",e=>errors.push(e.message));
    page.setDefaultTimeout(9500);
    for (const style of ids) {
      await page.goto(origin+"/?uiPreview="+style);
      await page.locator("[data-ui-style="+style+"]").waitFor();
      await page.getByRole("region",{name:"Live interface preview"}).waitFor();
      const feed = page.locator("#home-movie-feed");
      assert.equal(await page.getByText("Keep browsing movies").count(), 0);
      await feed.scrollIntoViewIfNeeded();
      await feed.locator("[data-title]").first().waitFor();
      await check(page,width,style);
      const scrollEnd = () => page.locator("#canvas-scroll").evaluate(e=>{e.scrollTop=e.scrollHeight});
      await scrollEnd();
      await feed.getByRole("heading",{ name:"Crime series" }).waitFor();
      await scrollEnd();
      await feed.getByRole("heading",{ name:"Anime films" }).waitFor();
      await check(page,width,style);
      const visible = await feed.locator("[data-title]").evaluateAll(elements=>elements.map(el=>el.dataset.title));
      assert.equal(new Set(visible).size,visible.length);
      assert.ok(visible.includes("movie:17001"), "Japanese animation feed");
      assert.equal(await page.getByRole("button",{name:"Use this style"}).count(),1);
      if (style === "y2k" || style === "cinema-lounge") {
        const first = feed.locator(".flow-strip").first();
        await first.locator("button").first().focus();
        await page.keyboard.press("ArrowRight");
        assert.equal(await first.locator("button").nth(style==="y2k" ? 5 : 1).evaluate(el=>document.activeElement===el),true);
      }
      if (style === "crossbar") {
        const selected = page.locator(".bar-row:focus");
        await page.getByRole("tab",{name:"Home"}).click();
        await page.keyboard.press("ArrowDown");
        const depth = process.env.CX_LONG_CROSSBAR === "1" ? 118 : 54;
        const route = [];
        for (let i=1; i<=depth; i++) {
          await selected.waitFor();
          route.push(await selected.getAttribute("data-title"));
          const offset = await selected.evaluate(el=>el.getBoundingClientRect().top-document.querySelector(".bar-nav").getBoundingClientRect().bottom);
          assert.ok(Math.abs(offset-30) <= 3,"Crossbar pivot: "+offset);
          if (i===18) assert.equal(await selected.getAttribute("data-title"),"movie:879001");
          if (i===35) assert.equal(await selected.getAttribute("data-title"),"tv:81001");
          if (i===52) assert.equal(await selected.getAttribute("data-title"),"movie:17001");
          await page.keyboard.press("ArrowDown");
        }
        assert.equal(new Set(route).size,depth);
        if (depth === 118) {
          assert.ok(await page.locator(".bar-row").count() < depth,"Offscreen shelves should be released");
          for (const key of route.reverse()) {
            await page.keyboard.press("ArrowUp");
            assert.equal(await selected.getAttribute("data-title"),key,"Title changed on return");
          }
        } else await page.keyboard.press("ArrowUp");
        await page.keyboard.press("ArrowLeft");
        await page.getByRole("tab",{name:"Search",selected:true}).waitFor();
        await page.keyboard.press("ArrowDown");
        await page.locator("input[type=search]:focus").waitFor();
      }
      console.log(width,style,"automatic genre, TV and anime discovery");
    }
    home = false;
    await page.goto(origin+"/settings");
    const root = page.locator("[data-ui-style]");
    await page.locator("[data-ui-style=screening]").waitFor();
    const group = page.getByRole("group",{name:"Interface style"});
    await group.getByRole("radio",{name:new RegExp(names.orbit)}).check();
    assert.equal(await root.getAttribute("data-ui-style"),"screening");
    await page.getByRole("link",{name:"Live preview"}).click();
    await page.locator("[data-ui-style=orbit]").waitFor();
    await page.getByRole("combobox",{name:"Preview interface style"}).selectOption("y2k");
    await page.locator("[data-ui-style=y2k]").waitFor();
    await page.getByRole("link",{name:"Cancel preview"}).click();
    await page.locator("[data-ui-style=screening]").waitFor();
    await group.getByRole("radio",{name:new RegExp(names.horizon)}).check();
    await page.getByRole("link",{name:"Live preview"}).click();
    await page.getByRole("button",{name:"Use this style"}).click();
    await page.waitForURL(u=>!u.searchParams.has("uiPreview"));
    await page.reload();
    await page.locator("[data-ui-style=horizon]").waitFor();

    await page.goto(origin+"/movies");
    const movies = page.locator("[data-catalogue-flow=scenes] > article");
    await movies.first().waitFor();
    await page.locator("#canvas-scroll").evaluate(e=>{e.scrollTop=e.scrollHeight});
    await movies.nth(31).waitFor();
    failOnce = true;
    await page.getByRole("combobox",{name:"Browse by genre"}).selectOption("16");
    await page.waitForURL(u=>u.searchParams.get("genre")==="16");
    await page.getByRole("heading",{name:"Animation",exact:true}).waitFor();
    await movies.first().waitFor();
    await page.locator(".cx-catalogue-end").scrollIntoViewIfNeeded().catch(() => {});
    await page.locator("#canvas-scroll").evaluate(e=>{e.scrollTop=e.scrollHeight});
    const retry = page.getByRole("button",{name:"Retry loading more"});
    await retry.waitFor();
    assert.equal(await movies.count(),17);
    failOnce=false;
    await retry.click();
    await movies.nth(31).waitFor();
    assert.ok(browse.some(([pg,genre])=>pg===2 && genre==="16"));
    await page.goto(origin+"/anime");
    await page.locator(".anime-page").waitFor();
    await context.close();
  }
  assert.deepEqual(errors,[]);
} finally { await browser.close(); }
