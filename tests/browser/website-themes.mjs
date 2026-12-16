// Build with VITE_TMDB_API_KEY=fixture. Browser test never requests a real stream.
import assert from "node:assert/strict";
const {chromium}=await import(process.env.PLAYWRIGHT_PATH||"playwright");
const origin="http://127.0.0.1:"+(process.env.PREVIEW_PORT||"14998");
const browser=await chromium.launch({channel:"chrome",headless:true});
const registered=["screening","horizon","journal","guide","cinema-lounge","crossbar","marquee","index","after-hours","orbit","y2k","mosaic","video-store","quick"];
const fixture=(i,type)=>({id:i,title:"Station "+i,name:"Station "+i,media_type:type,overview:"A quiet trip.",release_date:"2020-01-01",first_air_date:"2020-01-01",original_language:"ja",adult:false,vote_average:7,vote_count:300,genre_ids:[16],poster_path:null,backdrop_path:null});
const errors=[];
try {
 for(const width of [1440,390]){
  const profile={state:{profiles:[{id:"proof",name:"Proof viewer",color:"blue"}],activeProfileId:"proof"},version:3};
  const cx=await browser.newContext({viewport:{width,height:900},reducedMotion:"reduce",hasTouch:width<600,
    storageState:{cookies:[],origins:[{origin,localStorage:[{name:"cryonex-profiles",value:JSON.stringify(profile)}]}]}});
  await cx.route("**/*",r=>{
    const u=new URL(r.request().url());
    if(u.origin===origin)return r.continue();
    if(u.hostname!=="api.themoviedb.org")return r.fulfill({status:200,body:"",contentType:"text/html"});
    const type=u.pathname.includes("/tv")?"tv":"movie";
    const results=Array.from({length:20},(_,i)=>fixture(i+1,type));
    return r.fulfill({json:{...fixture(1,type),runtime:100,genres:[{id:16,name:"Animation"}],results,total_pages:2}});
  });
  const page=await cx.newPage();
  page.setDefaultTimeout(10000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.goto(origin+"/?uiPreview=screening");
  const html=page.locator("html");
  const bar=page.getByRole("region",{name:"Live interface preview"});
  const look=bar.getByRole("combobox",{name:"Preview interface style"});
  const section=bar.getByRole("combobox",{name:"Page to preview"});
  await section.selectOption("/movies");
  await page.getByRole("heading",{name:"Movies",exact:true}).waitFor();
  const brandPaths=new Set(), brands=new Set(), surfaces=new Set(), chrome=new Set(), fonts=new Set(), glyphs=new Set();
  for(const style of registered){
    await look.selectOption(style);
    await page.locator("html[data-site-theme="+style+"]").waitFor();
    const mark=page.locator(".scope-mast [data-brand="+style+"] svg .cx-brand-mark").first();
    await mark.waitFor({state:"attached"});
    const href=await page.locator('link[rel=icon]').getAttribute("href");
    assert.ok(href?.startsWith("data:image/svg+xml,"));
    brandPaths.add(await mark.getAttribute("d"));
    brands.add(href);
    const word=page.locator(".scope-mast .cx-brand-word").first();
    const face=await word.evaluate(async el=>{
      const css=getComputedStyle(el);
      const family=css.fontFamily.split(",")[0].trim();
      const matching=await document.fonts.load(`400 16px ${family}`, "Cryonex");
      return [family, matching.length];
    });
    assert.ok(face[1],`${style} font must load locally`);
    fonts.add(face[0]);
    const controls=await page.locator(".scope-mast svg.cx-nav-glyph, .scope-mobile svg.cx-nav-glyph").evaluateAll(els=>els.map(el=>({
      art:el.innerHTML,width:getComputedStyle(el).strokeWidth,
    })));
    assert.ok(controls.length>0);
    if (width<600) {
      assert.equal(await page.locator(".scope-mobile svg.cx-nav-glyph").count(),5);
      assert.ok(await page.locator(".scope-mobile").evaluate(e=>e.scrollWidth-e.clientWidth)<=1);
    }
    glyphs.add(JSON.stringify(controls));
    chrome.add(await page.locator(".scope-shell").evaluate(el=>getComputedStyle(el).backgroundImage));
    surfaces.add(await html.evaluate(el=>getComputedStyle(el).getPropertyValue("--scope-night").trim()));
    assert.ok(await page.locator("#canvas-scroll").evaluate(el=>el.scrollWidth-el.clientWidth)<=1);
  }
  assert.equal(brandPaths.size,1,"all themes preserve the original arc");
  assert.equal(brands.size,14);
  assert.equal(fonts.size,14);
  assert.equal(glyphs.size,14);
  assert.ok(surfaces.size>=13,"site themes need distinct canvas surfaces");
  assert.equal(chrome.size,14,"each theme paints the catalogue shell");
  await look.selectOption("y2k");
  for(const [url, selector] of [["/settings",".studio"],["/series",".film-catalogue"],["/anime",".anime-page"],["/new",".scope-catalogue"],["/my-list",".scope-catalogue"],["/continue",".scope-catalogue"],["/",".rep-home"]]){
    await section.selectOption(url);
    await page.waitForURL(u=>u.pathname===url && u.searchParams.get("uiPreview")==="y2k");
    await page.locator(selector).first().waitFor();
    assert.equal(await html.getAttribute("data-site-theme"),"y2k");
  }
  await bar.getByRole("link",{name:"Cancel preview"}).click();
  await page.locator("html[data-site-theme=screening]").waitFor();
  await page.goto(origin+"/?uiPreview=y2k");
  await bar.getByRole("button",{name:"Use this style"}).click();
  await page.waitForURL(u=>!u.searchParams.has("uiPreview"));

  // Details and quick search are portal surfaces, outside the home shell.
  await page.goto(origin+"/movies");
  await page.locator("html[data-site-theme=y2k]").waitFor();
  await page.getByRole("button",{name:"Open details for Station 1",exact:true}).click();
  await page.getByRole("dialog").first().waitFor();
  assert.equal(await page.getByRole("dialog").first().evaluate(e=>e.ownerDocument.documentElement.dataset.siteTheme),"y2k");
  await page.keyboard.press("Escape");
  await page.goto(origin+"/watch/movie/1");
  await page.locator("[data-brand=y2k]").first().waitFor({state:"attached"});
  assert.equal(await html.getAttribute("data-site-theme"),"y2k");
  await page.getByRole("button",{name:"Cinema dim",exact:true}).first().click();
  await page.waitForFunction(()=>{
    const theater=document.querySelector(".booth[data-dim=true]");
    if(!theater)return false;
    const css=getComputedStyle(theater);
    return css.backgroundColor==="rgb(0, 0, 0)" && css.backgroundImage==="none";
  });
  await cx.close();
  console.log(width+": 14 typefaces and icon treatments on the same mark; themed surfaces; preview routes, cancel/apply, details, theater");
 }
 assert.deepEqual(errors,[]);
} finally {await browser.close();}
