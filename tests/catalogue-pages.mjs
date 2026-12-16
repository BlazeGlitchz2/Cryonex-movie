import assert from "node:assert/strict";
import { test } from "node:test";
import { mergeCataloguePages, movieBrowseKey, nextCataloguePage } from "../src/components/home/cataloguePages.ts";
import { readUIPreview } from "../src/store/cinema.ts";

const movie = (id) => ({id, mediaType:"movie"});
const tv = (id) => ({id, mediaType:"tv"});

test("pagination keeps first position, retains cross-format IDs, and notices no new results", () => {
  const pages = [
    {items:[movie(7),tv(7),movie(3)],page:1,totalPages:4},
    {items:[movie(7),tv(9)],page:2,totalPages:4},
    {items:[tv(7),movie(7)],page:3,totalPages:4},
  ];
  assert.deepEqual(mergeCataloguePages(pages), {entries:[movie(7),tv(7),movie(3),tv(9)],newOnLastPage:0});
  assert.equal(mergeCataloguePages(pages.slice(0,2)).newOnLastPage,1);
  assert.equal(nextCataloguePage(pages[2]),4);
  assert.equal(nextCataloguePage({items:[],page:4,totalPages:4}),undefined);
  assert.notDeepEqual(movieBrowseKey(),movieBrowseKey(16));
});

test("a live preview accepts known styles only, including all new groups", () => {
  for (const look of ["marquee","after-hours","index","orbit","y2k","mosaic","video-store","crossbar"]) {
    assert.equal(readUIPreview(look),look);
  }
  for (const look of [null,undefined,"",{}, "not-a-style","../anime"]) assert.equal(readUIPreview(look),null);
});
