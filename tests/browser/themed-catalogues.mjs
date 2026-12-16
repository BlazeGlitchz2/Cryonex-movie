// Fixture browser run: no account, real provider, or Sony asset is loaded.
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14998");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const looks = {
  screening:"posters", horizon:"scenes", journal:"journal", guide:"schedule", "cinema-lounge":"rails",
  crossbar:"crossbar", marquee:"marquee", index:"index", "after-hours":"broadcast", orbit:"orbit",
  y2k:"playlist", mosaic:"mosaic", "video-store":"cases", quick:"quick",
};
const errors=[];
const title = (id, type) => ({ id, title: "Test Film "+id, name: "Test Show "+id, media_type:type,
  overview:"A quiet trip.", original_language:"ja", release_date:"2020-01-01", first_air_date:"2020-01-01",
  genre_ids:[16,18,28], adult:false, vote_average:7, vote_count:200, genres:[{id:18,name:"Drama"}],
  poster_path:null, backdrop_path:null });
try {
 for (const width of [1440,390]){
  const profile={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
  const cx=await browser.newContext({viewport:{width,height:850},reducedMotion:"reduce",hasTouch:width<600,
    serviceWorkers:"block",storageState:{cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profile)}]}]}});
  await cx.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin) return r.continue();
    if(u.hostname!=="api.themoviedb.org") return r.fulfill({status:200,body:"",contentType:"text/html"});
    if(u.pathname.includes("/genre/")) return r.fulfill({json:{genres:[{id:18,name:"Drama"},{id:28,name:"Action"}]}});
    const p=Number(u.searchParams.get("page")??1);
    const t=u.pathname.includes("/tv")?"tv":"movie";
    return r.fulfill({json:{...title(1,t),results:Array.from({length:20},(_,i)=>title(20*(p-1)+i+1,t)),
      total_pages:2, runtime:100, seasons:[]}});
  });
  const page=await cx.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror",e=>errors.push(e.message));
  const assertWidth=async()=>assert.ok(await page.locator("#canvas-scroll").evaluate(el=>el.scrollWidth-el.clientWidth)<=1);
  for(const [style,flow] of Object.entries(looks)){
    await page.goto(origin+"/movies?uiPreview="+style);
    await page.getByRole("combobox",{name:"Browse by genre"}).selectOption("18");
    await page.waitForURL(u=>u.searchParams.get("uiPreview")===style && u.searchParams.get("genre")==="18");
    await page.locator('[data-catalogue-flow="'+flow+'"]').waitFor();
    await page.getByRole("button",{name:"Open details for Test Film 1",exact:true}).first().waitFor();
    await assertWidth();
  }
  await page.goto(origin+"/series?uiPreview=y2k");
  await page.getByRole("combobox",{name:"Browse by genre"}).selectOption("28");
  await page.locator('[data-catalogue-flow="playlist"]').waitFor();
  await page.locator(".cx-catalogue-end").scrollIntoViewIfNeeded();
  await page.getByRole("button",{name:"Open details for Test Show 21",exact:true}).waitFor();
  await page.goto(origin+"/anime?uiPreview=y2k");
  await page.locator('[data-catalogue-flow="playlist"]').waitFor();
  await page.locator(".cx-catalogue-end").scrollIntoViewIfNeeded();
  await page.getByRole("button",{name:"Open details for Test Show 21",exact:true}).waitFor();
  await page.goto(origin+"/movies?uiPreview=y2k");
  await page.getByRole("button",{name:width<600?"Search":"Open search",exact:true}).click();
  await page.getByRole("combobox",{name:"Search movies and series",exact:true}).fill("test");
  const results=page.getByRole("listbox",{name:"Titles"});
  await results.getByText("Test Film 1",{exact:true}).waitFor();
  await page.getByRole("button",{name:"More results",exact:true}).scrollIntoViewIfNeeded();
  await results.getByText("Test Film 21",{exact:true}).waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("button",{name:"Open details for Test Film 1",exact:true}).first().click();
  await page.getByRole("dialog").first().getByRole("button",{name:/^Play/}).first().click();
  await page.waitForURL(u=>u.pathname==="/watch/movie/1" && u.searchParams.get("uiPreview")==="y2k");
  console.log(width+": 14 genre-aware catalogue looks, TV/anime scroll, search pages, theater preview preserved");
  await cx.close();
 }
 assert.deepEqual(errors,[]);
} finally { await browser.close(); }
