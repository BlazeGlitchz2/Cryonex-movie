// Build with VITE_TMDB_API_KEY=fixture then npm run preview -- --port 14877.
// Isolated contexts, synthetic art and metadata; no external requests.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14877");
const out = process.env.CINEMA_SHOTS;
const browser = await chromium.launch({ channel: "chrome", headless: true });
const titles = ["Night Passage", "The Visitors", "Outer Banks", "Wild Shore", "Pilot Light", "Still Water", "The Glass Tower", "Counting Stars", "On the Lake", "A Long Winter"];
const colors = [["#20264c","#cb835a"],["#103647","#579fa4"],["#5d263c","#ee9b7c"],["#4f4376","#b0a6db"],["#13365a","#638eb8"]];
function still(id) {
  const [sky, glow] = colors[(id-1)%5];
  const x = 580+(id%3)*70;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1000 565" width="1000" height="565">
    <defs><linearGradient id="sunset" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".66" stop-color="${glow}"/><stop offset="1" stop-color="#09192a"/></linearGradient></defs>
    <rect width="1000" height="565" fill="url(#sunset)"/><circle cx="${x}" cy="214" r="83" fill="#ffedc4"/>
    <path d="M0 156L227 99 323 215 441 191 564 264 715 227 833 169 1000 96V309H0" fill="${sky}" opacity=".77"/>
    <path d="M0 304L190 180 416 248 508 294 631 283 802 244 1000 150V331H0" fill="#101c28"/>
    <path d="M${x-48} 342h123l-82 5h54l-14 5h-32l-33 4h85l-45 5 28 2-39 5" fill="#ffeacd" opacity=".58"/>
    <path d="M0 315L295 389 599 399 804 367 1000 300V565H0" fill="#08131e"/>
    <g fill="#050d16" transform="translate(${x+50},345) scale(1.3)"><circle cy="-26" r="6"/><path d="M-7 -19L-13 1 -9 2 -6 -7 -7 12 -13 38 -8 38 0 17 8 39 12 39 7 11 6 -7 10 2 13 0 7 -19Z"/></g>
    </svg>`;
}
const media = (id, tv = false) => ({
  id, title: titles[id-1], name: titles[id-1], media_type: tv ? "tv" : "movie",
  release_date: "2026-04-20", first_air_date: "2026-04-20", vote_average: 8.4,
  overview: "When a lone ferry returns without its passengers, one woman crosses the bay to bring her brother home.",
  poster_path: "/poster"+id+".jpg", backdrop_path: "/art"+id+".jpg", runtime: 117,
  genres: [{id:18, name:"Mystery"}], genre_ids: [18], seasons: [], status:"Released",
});
const errors = [];
async function device(width, height, history, standalone=false) {
  const profile = { id: "test", name: "Rae", color: "blue" };
  const data = {
    "cryonex-profiles": { state: { profiles: [profile], activeProfileId: profile.id }, version: 3 },
    "cryonex-store::test": { state: { continueWatching: history ? [{ id:9, title:titles[8], mediaType:"movie", posterPath: null, backdropPath:"/art9.jpg", positionSeconds:1204, durationSeconds:6760, lastWatchedAt:Date.now(), finished:false }] : [] }, version: 8 },
  };
  const ctx = await browser.newContext({
    viewport:{width,height}, hasTouch:width < 1024, reducedMotion:"reduce", serviceWorkers:"block",
    storageState:{cookies:[],origins:[{origin,localStorage:Object.entries(data).map(([name,v])=>({name,value:JSON.stringify(v)}))}]},
  });
  await ctx.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.origin === origin) return route.continue();
    if (url.hostname === "api.themoviedb.org") {
      const tv = url.pathname.includes("/tv");
      const n = Number(url.pathname.split("/").at(-1));
      const shift = tv ? 1 : url.pathname.includes("top_rated") ? 2 : 0;
      return route.fulfill({json:n ? media(n, tv) : { genres:[{id:18,name:"Mystery"}], results:titles.map((_,i)=>media((i+shift)%10+1,tv)) }});
    }
    if (url.hostname === "image.tmdb.org") {
      return route.fulfill({ contentType:"image/svg+xml",headers:{"Access-Control-Allow-Origin":"*"},body:still(Number(url.pathname.match(/(\d+)\.jpg/)?.[1]) || 1) });
    }
    return route.abort();
  });
  if (standalone) await ctx.addInitScript(() => {
    const query = window.matchMedia.bind(window);
    window.matchMedia = (media) => query(media === "(display-mode: standalone)" ? "all" : media);
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(5000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin);
  await page.locator(".film-still img").first().waitFor();
  await page.evaluate(()=>document.fonts.ready);
  await page.waitForTimeout(1000);
  const dataUse = await page.evaluate(()=> {
    const fetched = performance.getEntriesByType("resource");
    const scripts = fetched.filter(e=>e.name.includes(".js"));
    return {scripts:scripts.length, scriptBytes:scripts.reduce((a,b)=>a+b.decodedBodySize,0),
      posters:fetched.filter(e=>e.name.includes("image.tmdb.org")).length};
  });
  console.log(width, dataUse);
  const theater = await page.evaluate(() => performance.getEntriesByType("resource").some((e) => e.name.includes("/WatchPage-")));
  assert.equal(theater, false, "Home must not warm the theater bundle without intent");
  return page;
}
async function shot(page,label){
  await page.waitForTimeout(350);
  if(out) await page.screenshot({path:out + "/" + label + ".png"});
  const overflow = await page.evaluate(()=>{
    const main = document.getElementById("canvas-scroll");
    return Math.max(main.scrollWidth-main.clientWidth, document.body.scrollWidth-innerWidth);
  });
  assert.ok(overflow <= 1, label+" overflow: "+overflow);
}
try {
  const desktop = await device(1440,940,false);
  await shot(desktop,"Desktop");
  const phone = await device(390,844,true);
  await shot(phone,"Phone");
  const picks = desktop.getByRole("group", {name:"Choose a featured title"}).getByRole("button");
  await picks.first().focus();
  await desktop.keyboard.press("ArrowRight");
  await desktop.locator(".film-stage").getByRole("link", {name:"Play The Visitors"}).waitFor();
  assert.equal(await picks.nth(1).getAttribute("aria-pressed"), "true");
  await desktop.keyboard.press("Home");
  assert.equal(await picks.first().getAttribute("aria-pressed"), "true");
  await desktop.keyboard.press("ControlOrMeta+k");
  await desktop.getByRole("combobox", {name:"Search movies and series"}).waitFor();
  await desktop.keyboard.press("Escape");
  await desktop.getByRole("dialog").waitFor({state:"hidden"});
  for(const width of [1024,1180]) {
    await desktop.setViewportSize({width,height:768});
    await shot(desktop,"Desktop"+width);
    const fits = await desktop.locator(".scope-mast").evaluate((el) => {
      const [brand,links,tools] = Array.from(el.children).map(child => child.getBoundingClientRect());
      return brand.right <= links.left && links.right <= tools.left && tools.right <= innerWidth;
    });
    assert.ok(fits,"desktop navigation overlaps at "+width);
  }
  const nav = phone.getByRole("navigation",{name:"Primary"});
  assert.equal(await nav.getByRole("link").count(),5);
  await nav.getByRole("link",{name:"Anime"}).waitFor();
  const browse = nav.getByRole("button",{name:"Browse"});
  const sheet = phone.getByRole("dialog",{name:"Browse and library"});
  await browse.tap();
  await sheet.waitFor();
  await shot(phone,"Browse");
  await phone.keyboard.press("Escape");
  await sheet.waitFor({state:"hidden"});
  assert.ok(await browse.evaluate(e=>document.activeElement===e));
  await browse.tap();
  await phone.touchscreen.tap(70,80);
  await sheet.waitFor({state:"hidden"});
  const dock = phone.getByRole("region",{name:"Quick resume"});
  await dock.waitFor({state:"hidden"});
  await phone.locator("#canvas-scroll").evaluate(e=>e.scrollTo(0,1200));
  await dock.waitFor();
  await shot(phone,"Resume");
  await nav.getByRole("link",{name:"Home"}).tap();
  await phone.waitForFunction(()=>document.getElementById("canvas-scroll").scrollTop===0);
  await dock.waitFor({state:"hidden"});
  for(const [width,height] of [[320,650],[844,390],[768,1024]]) {
    await phone.setViewportSize({width,height});
    await shot(phone,"Phone"+width);
    const targets=await nav.evaluate(e=>[...e.children].map(t=>[t.clientWidth,t.clientHeight]));
    assert.ok(targets.every(([w,h])=>w>=44&&h>=44),"small touch targets "+width);
  }
  await phone.setViewportSize({width:390,height:844});
  await browse.tap();
  await sheet.getByRole("link",{name:/Continue Watching/}).tap();
  await phone.waitForURL(origin+"/continue");
  await sheet.waitFor({state:"hidden"});
  await nav.getByRole("link",{name:"Movies"}).tap();
  await phone.waitForURL(origin+"/movies");
  await nav.getByRole("link",{name:"TV Shows"}).tap();
  await phone.waitForURL(origin+"/series");
  await nav.getByRole("link",{name:"My List"}).tap();
  await phone.waitForURL(origin+"/my-list");
  await nav.getByRole("link",{name:"Home"}).tap();
  await phone.locator(".film-stage").getByRole("link",{name:"Play Night Passage"}).waitFor();
  const installed = await device(1120,750,false,true);
  const back = installed.getByRole("button",{name:"Go back"});
  assert.equal(await back.isDisabled(),true);
  await installed.getByRole("navigation",{name:"Browse"}).getByRole("link",{name:"Movies"}).click();
  await installed.waitForURL(origin+"/movies");
  await back.click();
  await installed.waitForURL(origin+"/");
  await installed.locator(".film-stage").waitFor();
  assert.equal(await back.isDisabled(),true);
  assert.deepEqual(errors,[]);
  console.log("Native shell browser checks passed");
} finally {
  await browser.close();
}
