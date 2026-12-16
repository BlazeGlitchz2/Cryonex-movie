import assert from "node:assert/strict";
import { test } from "node:test";
import { brandIdentities, brandFavicon } from "../src/components/shell/brandIdentity.ts";
import { UI_STYLES } from "../src/store/cinema.ts";

test("each available look has distinct authored SVG art and a matching browser icon", () => {
  assert.deepEqual(Object.keys(brandIdentities).sort(),UI_STYLES.map(s=>s.id).sort());
  const paths=new Set(), icons=new Set();
  for(const {id} of UI_STYLES){
    const brand=brandIdentities[id];
    paths.add(brand.path);
    const url=brandFavicon(id);
    icons.add(url);
    const svg=decodeURIComponent(url.split(",")[1]);
    assert.ok(svg.includes(brand.path));
    assert.match(svg,/<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    assert.doesNotMatch(svg,/<script|<image|href=|<foreignObject/i);
  }
  assert.equal(paths.size,14);
  assert.equal(icons.size,14);
});
