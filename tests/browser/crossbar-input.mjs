import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_PATH || "playwright");
const origin = "http://127.0.0.1:"+(process.env.PREVIEW_PORT||"14998");
const browser = await chromium.launch({ channel: "chrome", headless: true });
const profile={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
const cx=await browser.newContext({viewport:{width:1440,height:900},reducedMotion:"reduce",serviceWorkers:"block",
  storageState:{cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profile)}]}]}});
try {
 await cx.addInitScript(()=>{
   window.menuHits=0;
   const original=AudioContext.prototype.createOscillator;
   AudioContext.prototype.createOscillator=function(...args){window.menuHits++;return original.apply(this,args);};
   window.buttons=Array.from({length:17},()=>({pressed:false}));
   Object.defineProperty(navigator,"getGamepads",{value:()=>[{connected:true,mapping:"standard",buttons:window.buttons,axes:[0,0]}]});
 });
 await cx.route("**/*",r=>{
   const u=new URL(r.request().url());
   if(u.origin===origin) return r.continue();
   if(u.hostname!=="api.themoviedb.org") return r.fulfill({status:200,body:"",contentType:"text/html"});
   return r.fulfill({json:{results:Array.from({length:12},(_,i)=>({id:i+1,title:"Film "+(i+1),name:"Show "+(i+1),media_type:"movie",adult:false,original_language:"ja",genre_ids:[16],vote_average:7,vote_count:180,release_date:"2020-01-01",backdrop_path:"/dummy.jpg",overview:"Brief."})), total_pages:1}});
 });
 const page=await cx.newPage();
 page.setDefaultTimeout(12000);
 await page.goto(origin+"/settings?uiPreview=crossbar");
 await page.locator('html[data-site-theme=crossbar]').waitFor();
 await page.getByRole("radio",{name:/Console Crossbar/}).check();
 await page.getByRole("switch",{name:"Crossbar key tones"}).click();
 await page.waitForFunction(()=>localStorage.getItem("cryonex-crossbar-key-tones")==="on"&&window.menuHits>0);
 await page.locator(".cx-live-look").getByRole("combobox",{name:"Page to preview"}).selectOption("/");
 const menu=page.locator(".bar-home");
 const tabs=menu.getByRole("tablist",{name:"Catalogue"});
 const home=tabs.getByRole("tab",{name:"Home",exact:true});
 await home.focus();
 const hits=await page.evaluate(()=>window.menuHits);
 await page.keyboard.press("ArrowLeft");
 await tabs.getByRole("tab",{name:"Search",selected:true}).waitFor();
 await page.waitForFunction(n=>window.menuHits>n,hits);
 await page.keyboard.press("ArrowRight");
 await tabs.getByRole("tab",{name:"Home",selected:true}).waitFor();
 await page.evaluate(()=>{window.buttons[15].pressed=true;});
 await tabs.getByRole("tab",{name:"Movies",selected:true}).waitFor();
 await page.evaluate(()=>{window.buttons[15].pressed=false;});
 const movie=tabs.getByRole("tab",{name:"Movies",selected:true});
 await movie.focus();
 await page.keyboard.press("ArrowDown");
 await page.waitForFunction(()=>document.activeElement?.matches("[data-bar-row]"));
 // Focus exit is real menu behavior; gamepads synthesize this same key path.
 await page.keyboard.press("Escape");
 assert.equal(await movie.evaluate(e=>e===document.activeElement),true);
 console.log("Crossbar: opt-in actual Web Audio, arrow focus, standard gamepad path, Escape return.");
} finally {await browser.close();}
