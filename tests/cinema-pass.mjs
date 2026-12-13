// Node 24+, no real profiles, external requests, or keys.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith(".") && !/\.\w+$/.test(id) ? id + ".ts" : id, context);
  },
});

const storage = new Map();
let refuse = null;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => storage.get(key) ?? null,
    setItem(key, value) {
      if (refuse?.(key)) throw new Error("Storage full");
      storage.set(key, value);
    },
    removeItem: (key) => storage.delete(key),
  },
});
globalThis.window = { localStorage: globalThis.localStorage };
const { openPass, sealPass, snapshot, acceptPass, mergeLibrary } = await import("../src/services/cinemaPass.ts");
const { useAppStore: app } = await import("../src/store/useAppStore.ts");
const { useProfileStore: profiles } = await import("../src/store/useProfileStore.ts");
const { useSearchHistoryStore: search } = await import("../src/store/useSearchHistoryStore.ts");
const { DEFAULT_CINEMA } = await import("../src/store/cinema.ts");
const { switchProfile } = await import("../src/services/profileStorage.ts");

const code = "north ship always";
const first = profiles.getState().addProfile("Rae", "blue");
switchProfile(first);
const film = {
  id: 112, mediaType: "movie", title: "Sky tests", overview: "A weather station.",
  posterPath: "/cover.jpg", backdropPath: null, voteAverage: 7.2, releaseYear: 2026,
};
const tv = { ...film, title: "قمّة", mediaType: "tv" };
app.getState().toggleWatchlist(film);
app.getState().toggleWatchlist(tv);
app.getState().recordProgress({ ...film, season: null, episode: null, positionSeconds: 375, durationSeconds: 7300, profileId: first });
for (const [episode, positionSeconds] of [[2, 123], [3, 840]]) {
  app.getState().recordProgress({ ...tv, season: 1, episode, positionSeconds, durationSeconds: 1800, profileId: first, providerId: "sensitive-id" });
}
app.getState().setCinema({ tone: "rose", width: "wide", home: "library" });
search.getState().addRecent("unrelated private search");
app.setState({ providers: [{ id: "sensitive-id", name: "Secret source", movieTemplate: "https://example.invalid/?token=secret" }] });
const original = snapshot();

test("the portable payload includes separate movie and episode positions, not searches, local IDs or sources", () => {
  assert.equal(original.watchlist.length, 2);
  assert.equal(original.episodeProgress["movie:112"].positionSeconds, 375);
  assert.equal(original.episodeProgress["tv:112:1:2"].positionSeconds, 123);
  assert.equal(original.episodeProgress["tv:112:1:3"].positionSeconds, 840);
  assert.equal(original.episodeProgress["tv:112:1:3"].providerId, null);
  assert.equal(original.cinema.width, "wide");
  assert.ok(!JSON.stringify(original).includes(first));
  assert.doesNotMatch(JSON.stringify(original), /private search|sensitive-id|secret|providers|activeProfileId/i);
});

test("independent encrypted passes unlock to the same data, tolerate pasted wraps and reject tampering", async () => {
  const a = await sealPass(original, code);
  const b = await sealPass(original, code);
  assert.notEqual(a, b);
  assert.deepEqual(await openPass(a.slice(0, 80) + "\n" + a.slice(80), code), original);
  await assert.rejects(openPass(a, "not that code"), /unlock/);
  await assert.rejects(openPass(a.slice(0, 87) + (a[87] === "B" ? "A" : "B") + a.slice(88), code), /unlock/);
  await assert.rejects(sealPass(original, "123"), /12 to 128/);
  await assert.rejects(openPass("other file", code), /incomplete/);
  await assert.rejects(openPass("CX2." + a.slice(4), code), /incomplete/);
});

test("plain binary mode allows export without compression support", async () => {
  const before = globalThis.CompressionStream;
  try {
    globalThis.CompressionStream = undefined;
    const text = await sealPass(original, code);
    assert.match(text, /^CX1\.J/);
    assert.deepEqual(await openPass(text, code), original);
  } finally { globalThis.CompressionStream = before; }
});

test("invalid paths, mismatched keys, oversized fields and unrecognized preferences are rejected before storage", () => {
  const before = new Map(storage);
  for (const patch of [
    { watchlist: [{ ...original.watchlist[0], posterPath: "https://example.invalid/cover.jpg" }] },
    { episodeProgress: { "tv:112:1:7": original.episodeProgress["tv:112:1:3"] } },
    { profile: { ...original.profile, name: "x".repeat(121) } },
    { cinema: { ...original.cinema, tone: "other" } },
    { continueWatching: [{ ...original.continueWatching[0], positionSeconds: -15 }] },
  ]) assert.throws(() => acceptPass({ ...original, ...patch }, null));
  assert.deepEqual(storage, before);
});

test("fresh import preserves the old profile, strips unexpected fields and restores per-profile settings on switch", () => {
  const before = storage.get("cryonex-store::" + first);
  const next = acceptPass({ ...original, providers: [{ id: "bad" }], cinema: { ...original.cinema, compatibilityMode: true } }, null);
  assert.notEqual(next, first);
  assert.equal(storage.get("cryonex-store::" + first), before);
  assert.equal(profiles.getState().profiles.find((p) => p.id === next).name, "Rae (2)");
  assert.deepEqual(search.getState().recent, []);
  assert.deepEqual(app.getState().cinema, original.cinema);
  assert.equal(app.getState().providers[0].id, app.getInitialState().providers[0].id);
  app.getState().setCinema({ tone: "amber" });
  app.getState().removeFromWatchlist(film.id, "movie");
  switchProfile(first);
  assert.equal(app.getState().cinema.tone, "rose");
  assert.equal(app.getState().watchlist.length, 2);
  assert.equal(app.getState().providers[0].id, "sensitive-id");
  assert.deepEqual(search.getState().recent, ["unrelated private search"]);
  switchProfile(next);
  assert.equal(app.getState().cinema.tone, "amber");
  assert.equal(app.getState().watchlist.length, 1);
  assert.equal(app.getState().episodeProgress["tv:112:1:2"].positionSeconds, 123);
});

test("merge is idempotent, newest observation wins over furthest time and preference import is opt-in", () => {
  const target = profiles.getState().activeProfileId;
  const incoming = structuredClone(original);
  const newer = incoming.episodeProgress["tv:112:1:3"];
  newer.positionSeconds = 34;
  newer.lastWatchedAt += 100;
  const older = incoming.episodeProgress["tv:112:1:2"];
  older.positionSeconds = 888;
  older.lastWatchedAt -= 100;
  acceptPass(incoming, target);
  acceptPass(incoming, target);
  assert.equal(app.getState().watchlist.length, 2);
  assert.equal(app.getState().episodeProgress["tv:112:1:3"].positionSeconds, 34);
  assert.equal(app.getState().episodeProgress["tv:112:1:2"].positionSeconds, 123);
  assert.equal(app.getState().continueWatching.find((e) => e.mediaType === "tv").positionSeconds, 34);
  assert.equal(app.getState().cinema.tone, "amber");
  acceptPass(incoming, target, true);
  assert.equal(app.getState().cinema.tone, "rose");
  assert.throws(() => acceptPass(incoming, first), /profile changed/);
});

test("old v8 device profiles inherit defaults, never the previous viewer’s tone", () => {
  const id = profiles.getState().addProfile("Kai", "amber");
  const old = JSON.parse(storage.get("cryonex-store::" + first));
  delete old.state.cinema;
  storage.set("cryonex-store::" + id, JSON.stringify(old));
  switchProfile(id);
  assert.deepEqual(app.getState().cinema, DEFAULT_CINEMA);
  switchProfile(first);
});

test("an over-cap merge does not silently prune bookmarks", () => {
  const entries = Object.fromEntries(Array.from({ length: 500 }, (_, i) => [
    "tv:8:1:" + (i + 1), { ...original.episodeProgress["tv:112:1:2"], id: 8, episode: i + 1 },
  ]));
  assert.throws(() => mergeLibrary({ ...original, episodeProgress: entries }, original, true), /drop/);
});

test("quota failures during merge and registration leave disk and current profile intact", () => {
  const before = new Map(storage);
  const active = profiles.getState().activeProfileId;
  const library = app.getState();
  const owners = profiles.getState().profiles;
  try {
    for (const blocked of ["cryonex-profiles", "cryonex-search-history::", "cryonex-store::"]) {
      refuse = (key) => key.startsWith(blocked);
      assert.throws(() => acceptPass(original, null), /save here/);
      assert.deepEqual(storage, before);
      assert.equal(profiles.getState().activeProfileId, active);
      assert.deepEqual(profiles.getState().profiles, owners);
      assert.equal(app.getState(), library);
    }
    assert.throws(() => acceptPass(original, active), /save here/);
    assert.deepEqual(storage, before);
    assert.equal(app.getState(), library);
  } finally { refuse = null; }
});

test("a second tab’s changes cannot be silently overwritten by a stale import", () => {
  const key = "cryonex-store::" + first;
  const disk = JSON.parse(storage.get(key));
  disk.state.watchlist.pop();
  storage.set(key, JSON.stringify(disk));
  assert.throws(() => acceptPass(original, first), /another tab/);
  assert.equal(JSON.parse(storage.get(key)).state.watchlist.length, 1);
});
