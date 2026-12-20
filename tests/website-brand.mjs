import assert from "node:assert/strict";
import { test } from "node:test";
import { brandIdentities, brandFavicon, cryonexMark } from "../src/components/shell/brandIdentity.ts";
import { UI_STYLES } from "../src/store/cinema.ts";

test("all looks restyle the original Cryonex artwork without replacing its silhouette", () => {
  assert.deepEqual(Object.keys(brandIdentities).sort(),UI_STYLES.map(s=>s.id).sort());
  const tones=new Set(), icons=new Set();
  for(const {id} of UI_STYLES){
    const brand=brandIdentities[id];
    tones.add(brand.edge);
    const url=brandFavicon(id);
    icons.add(url);
    const svg=decodeURIComponent(url.split(",")[1]);
    for (const path of Object.values(cryonexMark)) assert.ok(svg.includes(path));
    assert.ok(svg.includes(brand.edge));
    assert.match(svg,/<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.doesNotMatch(svg,/<script|<image|href=|<foreignObject/i);
  }
  assert.equal(tones.size,16);
  assert.equal(brandIdentities.screening.edge,"#8ee6f7");
  assert.equal(icons.size,16);
});
