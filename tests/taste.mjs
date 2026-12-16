// Node 24+, in-memory storage. No real profiles or catalogue requests.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith(".") && !/\.\w+$/.test(id) ? id + ".ts" : id, context);
  },
});
const storage = new Map();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => storage.delete(key),
  },
});
globalThis.window = { localStorage: globalThis.localStorage };
const { readTaste, updateTaste, EMPTY_TASTE } = await import("../src/store/taste.ts");
const { useAppStore: app } = await import("../src/store/useAppStore.ts");
const { useProfileStore: profiles } = await import("../src/store/useProfileStore.ts");
const { switchProfile } = await import("../src/services/profileStorage.ts");
const { snapshot, acceptPass } = await import("../src/services/cinemaPass.ts");
const movie = {
  id: 44, mediaType: "movie", title: "Southern shore", genreIds: [16, 35],
  releaseYear: 2020, voteAverage: 7, overview: "Long description", backdropPath: null, posterPath: null,
};
const tv = { ...movie, mediaType: "tv", title: "Another title" };

test("feedback is type-scoped, reversible, compact and newest-first", () => {
  let taste = updateTaste(EMPTY_TASTE, movie, "liked");
  taste = updateTaste(taste, { ...tv, cast: ["not stored"], recommendations: [movie] }, "liked");
  assert.deepEqual(taste.liked.map((e) => e.mediaType), ["tv", "movie"]);
  assert.doesNotMatch(JSON.stringify(taste), /cast|recommendations|Long description/);
  taste = updateTaste(taste, tv, "hidden");
  assert.equal(taste.liked[0].title, movie.title);
  assert.equal(taste.hidden[0].title, tv.title);
  assert.deepEqual(updateTaste(taste, tv, null), updateTaste(EMPTY_TASTE, movie, "liked"));
});

test("bad feedback is discarded, hidden takes precedence, list size is bounded", () => {
  const old = readTaste({ liked: [null, movie, { ...tv, title: 4 }], hidden: [movie, movie, ""] });
  assert.deepEqual(old, updateTaste(EMPTY_TASTE, movie, "hidden"));
  const next = updateTaste(readTaste({
    liked: Array.from({ length: 222 }, (_, i) => ({ ...movie, id: i+1 })),
  }), { ...movie, id: 555 }, "liked");
  assert.equal(next.liked.length, 200);
  assert.equal(next.liked[0].id, 555);
  assert.equal(next.liked.at(-1).id, 199);
});

test("feedback never crosses profiles, including previous v9 records without taste", () => {
  const a = profiles.getState().addProfile("One", "blue");
  const b = profiles.getState().addProfile("Two", "blue");
  switchProfile(a);
  app.getState().setTaste(movie, "hidden");
  switchProfile(b);
  assert.deepEqual(app.getState().taste, EMPTY_TASTE);
  app.getState().setTaste(tv, "liked");
  switchProfile(a);
  assert.deepEqual(app.getState().taste, updateTaste(EMPTY_TASTE, movie, "hidden"));
  const key = "cryonex-store::" + b;
  const legacy = JSON.parse(storage.get(key));
  delete legacy.state.taste;
  storage.set(key, JSON.stringify(legacy));
  switchProfile(b);
  assert.deepEqual(app.getState().taste, EMPTY_TASTE);
});

test("cinema pass omits local feedback, preserves it on merge and rejects stale cross-tab changes", () => {
  const id = profiles.getState().activeProfileId;
  app.getState().toggleWatchlist(tv);
  app.getState().setTaste(movie, "hidden");
  const saved = snapshot();
  assert.ok(!("taste" in saved));
  acceptPass(saved, id);
  assert.equal(app.getState().taste.hidden[0].title, movie.title);
  assert.equal(app.getState().watchlist[0].title, tv.title);
  acceptPass(saved, null);
  assert.deepEqual(app.getState().taste, EMPTY_TASTE);
  switchProfile(id);
  const key = "cryonex-store::" + id;
  const changed = JSON.parse(storage.get(key));
  changed.state.taste = EMPTY_TASTE;
  storage.set(key, JSON.stringify(changed));
  assert.throws(() => acceptPass(saved, id), /another tab/);
});
