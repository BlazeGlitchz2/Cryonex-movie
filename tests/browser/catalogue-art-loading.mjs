// Pass BASELINE_PORT for an earlier fixture build to quantify the same Chrome journey before/after.
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||"playwright");
const browser=await chromium.launch({channel:"chrome",headless:true});
const latest="http://127.0.0.1:"+ (process.env.PREVIEW_PORT||14953);
const render = Array.from({length:84},(_,i)=>({id:i+1,title:"Film "+(i+1),overview:"An original fixture.",release_date:"2023-02-01",original_language:"en",vote_average:7.1,vote_count:300,genre_ids:[18],poster_path:"/"+(i+1)+".jpg",backdrop_path:"/"+(i+1)+".jpg"}));
async function run(origin,test) {
  const profile={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
  const state={cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profile)}]}]};
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:"reduce",storageState:state});
  const requested=new Set();
  await context.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin)return r.continue();
    if(u.hostname==="api.themoviedb.org")return r.fulfill({json:{genres:[{id:18,name:"Drama"}],results:render,total_pages:1}});
    if(u.hostname==="image.tmdb.org"){
      requested.add(u.pathname);
      if(u.pathname.endsWith("/84.jpg"))return r.fulfill({status:404,body:""});
      return r.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="500" height="281"><rect width="500" height="281" fill="navy"/></svg>'});
    }
    return r.abort();
  });
  try {
    const page=await context.newPage();
    await page.goto(origin+"/movies?uiPreview=softform");
    await page.waitForFunction(()=>document.querySelectorAll(".scene-card").length===84);
    await page.locator(".scene-card:first-child img[data-loaded=true]").waitFor();
    // A short fixed settling window isolates the initial above-fold request burst.
    await page.waitForTimeout(1300);
    const metrics = await page.locator(".scene-card img").evaluateAll(list=>({
      mounted:list.length, lazy:list.filter(e=>e.loading==="lazy").length,
      forcedLayer:list.filter(e=>e.style.transform.includes("translateZ")).length,
    }));
    const initial = requested.size;
    if(test){
      assert.ok(initial<42,"Below-fold grid must not fetch most art initially");
      assert.equal(metrics.lazy,81);
      assert.equal(metrics.forcedLayer,3);
      assert.equal([...requested].some(url=>url.endsWith("/84.jpg")),false);
      await page.locator(".scene-card").nth(82).scrollIntoViewIfNeeded();
      await page.locator(".scene-card").nth(82).locator("img[data-loaded=true]").waitFor();
      await page.locator(".scene-card").nth(83).scrollIntoViewIfNeeded();
      await page.locator(".scene-card").nth(83).getByText("Film 84",{exact:true}).first().waitFor();
      await page.locator(".scene-card").nth(83).locator(".scene-blank").waitFor();
      assert.ok([...requested].some(url=>url.endsWith("/84.jpg")),"Offscreen art must load once scrolled to");
    }
    return {initial,...metrics};
  } finally { await context.close(); }
}
try {
  if(process.env.BASELINE_PORT) console.log("Baseline",await run("http://127.0.0.1:"+process.env.BASELINE_PORT,false));
  console.log("Updated",await run(latest,true));
} finally {await browser.close()}
