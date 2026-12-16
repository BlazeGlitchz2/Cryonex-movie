import test from "node:test";
import assert from "node:assert/strict";
import { startQueue, nextQueue, discoveryRows } from "../src/components/home/discoveryRows.ts";

test("home cycles independent movie, series and anime cursors and retires exhausted sources", () => {
  const [first, second, third] = startQueue;
  assert.equal(first.source.mediaType,"movie");
  assert.equal(second.source.mediaType,"tv");
  assert.equal(third.source.anime,true);
  let queue = startQueue.slice(0,3);
  const calls = [];
  while (queue) {
    const {source,page} = queue[0];
    calls.push([source.title,page]);
    queue = nextQueue({source,page,totalPages:source===first.source?3:1},queue);
    assert.ok(calls.length <= 5);
  }
  assert.deepEqual(calls, [["Science fiction",1],["Crime series",1],["Anime films",1],["Science fiction",2],["Science fiction",3]]);
  assert.equal(first.page,1);
});

test("home omits hidden, featured and repeated titles without merging movie and TV IDs or endlessly loading", () => {
  const a = {mediaType:"movie",id:1}, b = {mediaType:"tv",id:1}, c = {mediaType:"movie",id:2};
  const d = {mediaType:"movie",id:3};
  const pages = [[d,a,c,c],[a,b],[],[a,d,b]].map((items,i)=>({items,page:i+1}));
  const {rows,automatic} = discoveryRows(pages,[d,a]);
  assert.deepEqual(rows.map(({items})=>items),[[c],[b]]);
  assert.equal(automatic,false);
  assert.equal(discoveryRows(pages.slice(0,3),[d,a]).automatic,true);
  assert.equal(discoveryRows([...pages,{items:[{...a,id:50}]}],[d,a]).automatic,true);
  assert.deepEqual(discoveryRows(pages,[]).rows[0].items,[d,a,c]);
});
