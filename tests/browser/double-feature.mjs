// Run against a local fixture build, never a user's profile or a real player.
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:" + (process.env.PREVIEW_PORT || "14998");
const out = process.env.SCREENSHOT_DIR;
if(out) await mkdir(out,{recursive:true});
const names=["The Last Signal","Midnight Express","Orbits","Paper City"];
const fixture=(id,type)=>({id,title:names[(id-1)%4],name:names[(id-1)%4],media_type:type,overview:"At the edge of the valley, a radio operator hears a voice from a station that closed years ago.",release_date:"2023-02-01",first_air_date:"2023-02-01",original_language:"en",vote_average:7.1,vote_count:300,genre_ids:[18],poster_path:"/"+id+".jpg",backdrop_path:"/"+id+".jpg"});
function landscape(id) {
  const palettes=[["#182a42","#ebac7e","#534248","#2f373a"],["#46263b","#eab9b1","#894c64","#4a354a"],["#203d4f","#a9d3ce","#64797a","#314c5c"],["#5f4236","#ddccaa","#ad8564","#554745"]];
  const [sky,horizon,ridge,front]=palettes[(id-1)%4];
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 900 510"><defs><linearGradient id="a" x2="0" y2="1"><stop stop-color="'+sky+'"/><stop offset=".85" stop-color="'+horizon+'"/></linearGradient></defs><rect width="900" height="510" fill="url(#a)"/><circle cx="615" cy="211" r="71" fill="#ffdfb6"/><path fill="'+ridge+'" d="M0 295l175-66 95 46 160-70 178 49 171-66 121 60v262H0z"/><path fill="'+front+'" d="M0 281l181 35 145-31 122 37 198-59 146 39 108-27v235H0z"/><path fill="#17292c" d="m215 362 23-213 5-19 25 233-7 2-13-92h-18l-9 90zm17-101h14l-6-67zm-30-103h78v4h-78zm8-15h62v4h-62zM0 370l187-30 175 33 186-34 185 61 167-32v142H0z"/></svg>';
}
const errors=[];
const browser=await chromium.launch({channel:"chrome",headless:true});
try{
 for(const width of [1440,390]) for (const [id,label] of [["redline","Redline"],["softform","Softform"]]){
  const profile={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
  const ctx=await browser.newContext({viewport:{width,height:width===390?844:900},reducedMotion:"reduce",hasTouch:width<600,
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profile)}]}]}});
  await ctx.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin) return r.continue();
    const n=Number(u.pathname.match(/(\d+)\.jpg$/)?.[1]??1);
    if(u.hostname==="image.tmdb.org") return r.fulfill({contentType:"image/svg+xml",body:landscape(n)});
    if(u.hostname!=="api.themoviedb.org") return r.fulfill({contentType:"text/html",body:'<!doctype html><body style="background:#0a1012;color:white">Offline player fixture</body>'});
    const type=u.pathname.includes("/tv")?"tv":"movie";
    return r.fulfill({json:{...fixture(Number(u.pathname.match(/\/(\d+)$/)?.[1]??1),type),runtime:100,genres:[{id:18,name:"Drama"}],results:Array.from({length:12},(_,i)=>fixture(i+1,type)),total_pages:2}});
  });
  const p=await ctx.newPage();p.setDefaultTimeout(6500);p.on("pageerror",e=>errors.push(e.message));
  const room=p.locator("html[data-site-theme="+id+"]");
  const shot=async(name)=>{await p.evaluate(()=>document.fonts.ready); await p.waitForFunction(()=>Number(getComputedStyle(document.querySelector("#canvas-scroll")).opacity) > .99); if(out)await p.screenshot({path:out+"/"+id+"-"+width+"-"+name+".png"});};
  async function fits(place) {const size=await p.locator("#canvas-scroll").evaluate(x=>x.scrollWidth-x.clientWidth); assert.ok(size<2,id+" "+place+" "+width+" overflow by "+size);}
  await p.goto(origin+"/?uiPreview="+id);
  assert.equal(await p.getByRole("complementary",{name:"Cryonex update"}).count(),0,"Preview must not consume the real launch");
  await p.goto(origin+"/settings");
  const update=p.getByRole("complementary",{name:"Cryonex update"});
  await update.getByRole("button",{name:"Got it"}).click();
  await p.reload();
  assert.equal(await update.count(),0,"Dismissal survives reload");
  await p.locator('input[value="'+id+'"]').check();await p.getByRole("link",{name:"Live preview"}).click();
  await room.waitFor();await p.locator(id==="redline"?".red-art":".df-still").waitFor();await p.getByRole("button",{name:"Next feature"}).click();await p.getByRole("heading",{name:names[1],exact:true}).waitFor();
  await p.getByRole("button",{name:"Previous feature"}).focus();await p.keyboard.press("Enter");await p.getByRole("heading",{name:names[0],exact:true}).waitFor();
  const bar=p.getByRole("region",{name:"Live interface preview"}); await bar.getByRole("link",{name:"Cancel preview"}).click();
  await p.locator("html[data-site-theme=screening]").waitFor(); await p.getByRole("button",{name:"What’s new",exact:true}).click();
  await p.getByRole("link",{name:"Preview "+label}).click(); await bar.getByRole("button",{name:"Use this style"}).click();
  await room.waitFor();await p.reload();await room.waitFor();await p.locator(id==="redline"?".red-art":".df-still").waitFor();await fits("Home");await shot("Home");
  await p.getByRole("button",{name:"Title details for "+names[0]}).click();await p.getByRole("dialog").first().waitFor();if (id==="softform") {
    await p.locator(".cut-about p").first().waitFor();
    assert.equal(await p.locator(".cut-scene .title-art").evaluate(e=>getComputedStyle(e).color),"rgb(248, 255, 251)");
    assert.equal(await p.locator(".cut-about p").first().evaluate(e=>getComputedStyle(e).color),"rgb(34, 55, 56)");
  }
  await shot("Details");await p.keyboard.press("Escape");
  await p.goto(origin+"/movies");await p.locator('[data-catalogue-flow="'+id+'"]').waitFor();await fits("Movies");if(id==="softform") assert.equal(await p.locator(".scene-caption b").first().evaluate(e=>getComputedStyle(e).color),"rgb(34, 55, 56)");
  await shot("Movies");
  await p.goto(origin+"/settings?section=updates");await p.getByRole("heading",{name:"Two new ways to browse"}).waitFor();await fits("Updates");await shot("Updates");
  if (id==="redline") {
    await p.goto(origin+"/?uiPreview=redline");
    const menu=p.getByRole("navigation",{name:"Redline commands"});
    const home=menu.getByRole("link",{name:"Home",exact:true});
    const movies=menu.getByRole("link",{name:"Movies",exact:true});
    await home.focus(); await p.keyboard.press("ArrowDown");
    assert.equal(await movies.evaluate(e=>document.activeElement===e),true);
    assert.equal(await movies.evaluate(e=>getComputedStyle(e).outlineStyle),"solid");
    if (width===390) await movies.tap(); else await p.keyboard.press("Enter");
    await p.waitForURL(/movies\?uiPreview=redline/);
    await p.getByRole("heading",{name:"Movies",exact:true}).waitFor();
    const trigger=p.getByRole("button",{name:"Commands",exact:true});
    await trigger.click();
    const sub=p.getByRole("navigation",{name:"Cryonex commands"});
    await sub.getByRole("link",{name:"Home",exact:true}).waitFor();
    await p.keyboard.press("Escape");
    assert.equal(await trigger.evaluate(e=>document.activeElement===e),true);
    assert.equal(await trigger.getAttribute("aria-expanded"),"false");
    await trigger.click();
    await sub.getByRole("link",{name:"TV Shows",exact:true}).click();
    await p.waitForURL(/series\?uiPreview=redline/);
    await shot("Commands");
  }
  await p.goto(origin+"/watch/movie/1");await p.locator(".booth-current h2").waitFor();await fits("Theater");await shot("Theater");
  await p.getByRole("button",{name:"Cinema dim",exact:true}).first().click();
  await p.waitForFunction(()=>getComputedStyle(document.querySelector(".booth[data-dim=true]")).backgroundColor==="rgb(0, 0, 0)");
  await p.evaluate(() => {
    const payload=JSON.parse(localStorage.getItem("cryonex-profiles"));
    payload.state.profiles.push({id:"second",name:"Second viewer",color:"rose"});
    payload.state.activeProfileId="second";
    localStorage.setItem("cryonex-profiles",JSON.stringify(payload));
  });
  await p.reload();
  assert.equal(await update.count(),0,"Theater does not interrupt playback");
  await p.goto(origin+"/settings?section=updates");
  const picker=p.getByRole("button",{name:/Second viewer/}).filter({visible:true});
  if (await picker.count() > 1) await picker.last().click();
  await update.getByRole("link",{name:"Patch notes"}).click();
  await update.waitFor({state:"hidden"});
  await p.getByRole("heading",{name:"Two new ways to browse"}).waitFor();
  if (out) await p.screenshot({path:out+"/"+id+"-"+width+"-PermanentNotes.png"});
  await ctx.close(); console.log(id+" / "+width+": chooser, cancel, preview, apply, reload, keyboard title selection, detail dialog, catalogue, release notes, theater and blackout passed");
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close()}
