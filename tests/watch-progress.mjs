// node --test tests/watch-progress.mjs (Node 24+). No network or real profiles.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    if (id.startsWith(".") && !/\.\w+$/.test(id)) id += ".ts";
    return next(id, context);
  },
});

const storage = new Map();
let writes = 0;
let blocked = false;
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key) => storage.get(key) ?? null,
    removeItem: (key) => storage.delete(key),
    setItem(key, value) {
      if (blocked) throw new Error("Quota exceeded");
      writes++;
      storage.set(key, value);
    },
  },
});
const intervals = new Set();
const timers = new Set();
globalThis.window = Object.assign(new EventTarget(), {
  localStorage: globalThis.localStorage,
  setInterval: (fn) => intervals.add(fn) && fn,
  clearInterval: (fn) => intervals.delete(fn),
  setTimeout: (fn) => timers.add(fn) && fn,
  clearTimeout: (fn) => timers.delete(fn),
});
globalThis.document = Object.assign(new EventTarget(), { visibilityState: "visible" });

const { createWatchSession } = await import("../src/hooks/useWatchProgressTracking.ts");
const { useAppStore: app } = await import("../src/store/useAppStore.ts");
const { useProfileStore: profiles } = await import("../src/store/useProfileStore.ts");
const { switchProfile } = await import("../src/services/profileStorage.ts");
const { applyResumeParam, observePlayerFrame, parsePlayerMessage, isFinishedPosition } =
  await import("../src/services/watchProgress.ts");
const input = {
  id: 8, mediaType: "tv", season: 1, episode: 2, providerId: "fixture",
  title: "Test film", posterPath: null, backdropPath: null, durationHintSeconds: 600,
};

function session(changes = {}) {
  const item = createWatchSession({ ...input, ...changes }, profiles.getState().activeProfileId);
  const close = item.subscribe(() => {});
  return { ...item, close };
}

test("a silent iframe, elapsed wall time and zero events cannot invent progress", () => {
  switchProfile("silent");
  const before = writes;
  const s = session();
  s.reportPosition(0, 600);
  for (const tick of intervals) tick();
  s.close();
  assert.equal(writes, before);
  assert.equal(app.getState().continueWatching.length, 0);
  assert.equal(intervals.size, 0);
});

test("throttle, pause, hide, close, rehydrate and restore the exact episode", () => {
  switchProfile("a");
  const s = session();
  s.reportPosition(70.5, 640);
  const first = writes;
  s.reportPosition(72, 640);
  s.reportPosition(73, 640);
  assert.equal(writes, first);
  s.reportPosition(73, 640, "pause");
  assert.equal(writes, first + 1);
  s.reportPosition(74, 640);
  document.visibilityState = "hidden";
  document.dispatchEvent(new Event("visibilitychange"));
  s.reportPosition(76, 640);
  assert.equal(s.getSnapshot().savedSeconds, 74);
  document.visibilityState = "visible";
  s.reportPosition(79, 640);
  window.dispatchEvent(new Event("pagehide"));
  assert.equal(s.getSnapshot().savedSeconds, 79);
  s.reportPosition(81, 640);
  s.close();
  switchProfile("b");
  switchProfile("a");
  const returned = session({ providerId: "alternate" });
  assert.equal(returned.resumeSeconds, 81);
  assert.equal(returned.providerId, "fixture");
  assert.equal(returned.reportPosition(0, 620), false);
  assert.equal(returned.reportPosition(10, 620), false);
  returned.close();
  assert.equal(app.getState().episodeProgress["tv:8:1:2"].positionSeconds, 81);
  assert.equal(app.getState().episodeProgress["tv:8:1:2"].durationSeconds, 640);
});

test("manual bookmark, seasons, movie/TV collision, provider change and restart are isolated", () => {
  switchProfile("bookmarks");
  for (const [variant, time] of [
    [{}, 144], [{ season: 0 }, 55], [{ episode: 3 }, 204],
    [{ mediaType: "movie", episode: null, season: null }, 165],
  ]) {
    const s = session(variant);
    assert.equal(s.saveBookmark(700), false);
    assert.ok(s.saveBookmark(time));
    assert.equal(s.getSnapshot().status, "manual");
    s.reportPosition(1, 600);
    s.close();
  }
  assert.equal(app.getState().continueWatching.length, 2);
  switchProfile("other");
  switchProfile("bookmarks");
  const restored = session({ providerId: "another" });
  assert.equal(restored.resumeSeconds, 144);
  assert.equal(restored.clear(), true);
  restored.reportPosition(145, 600);
  restored.close();
  for (const [variant, time] of [
    [{}, 0], [{ season: 0 }, 55], [{ episode: 3 }, 204],
    [{ mediaType: "movie", episode: null, season: null }, 165],
  ]) {
    const s = session(variant);
    assert.equal(s.resumeSeconds, time);
    s.close();
  }
});

test("late callbacks, a removed title or a switched profile cannot overwrite progress", () => {
  switchProfile("owner");
  const s = session();
  s.reportPosition(151, 600);
  s.reportPosition(160, 600);
  switchProfile("new");
  s.reportPosition(180, 600, "pause");
  s.close();
  assert.equal(app.getState().continueWatching.length, 0);
  switchProfile("owner");
  assert.equal(app.getState().continueWatching[0].positionSeconds, 151);
  const newer = session();
  newer.reportPosition(171, 600);
  newer.reportPosition(175, 600);
  app.getState().removeFromContinueWatching(8, "tv");
  newer.close();
  assert.equal(app.getState().continueWatching.length, 0);
});

test("near-end completion persists, does not auto-seek the credits or erase on load", () => {
  switchProfile("end");
  assert.equal(isFinishedPosition(1, 10), false);
  assert.equal(isFinishedPosition(6900, 7200), false);
  const s = session();
  s.reportPosition(571, 600);
  assert.equal(s.getSnapshot().status, "finished");
  s.close();
  const next = session();
  assert.equal(next.resumeSeconds, 0);
  next.reportPosition(0, 600);
  next.close();
  assert.equal(app.getState().continueWatching[0].finished, true);
});

test("unavailable storage signals failure, then retry succeeds", () => {
  switchProfile("quota");
  const s = session();
  blocked = true;
  assert.equal(s.saveBookmark(42), false);
  assert.equal(s.getSnapshot().status, "error");
  blocked = false;
  assert.equal(s.saveBookmark(42), true);
  s.close();
});

test("legacy progress survives version upgrade and missing times open normally", () => {
  storage.set("cryonex-store::old", JSON.stringify({ version: 7, state: {
    continueWatching: [{ ...input, positionSeconds: 123 }, { ...input, id: 9 }],
  }}));
  switchProfile("old");
  const old = session();
  assert.equal(old.resumeSeconds, 123);
  old.close();
  const empty = session({ id: 9 });
  assert.equal(empty.resumeSeconds, 0);
  empty.close();
});

test("only current player + origin accepted; stale seek retries cancel on confirmation", () => {
  switchProfile("frame");
  const before = session();
  before.saveBookmark(65);
  before.close();
  const s = session();
  const src = applyResumeParam("https://fixture.invalid/t?start=0", s.resumeSeconds);
  assert.equal(new URL(src).searchParams.get("start"), "65");
  const requests = [];
  const source = { postMessage: (data, origin) => requests.push([data, origin]) };
  const player = Object.assign(new EventTarget(), { src, contentWindow: source, isConnected: true });
  const detach = observePlayerFrame(player, s.resumeSeconds, s.reportPosition);
  player.dispatchEvent(new Event("load"));
  const send = (data, override = {}) => window.dispatchEvent(Object.assign(new Event("message"), {
    data, origin: "https://fixture.invalid", source, ...override,
  }));
  send({ currentTime: 500 }, { source: {} });
  send({ currentTime: 500 }, { origin: "https://other.invalid" });
  send({ type: "seek", currentTime: 65 });
  send({ currentTime: 1 });
  assert.equal(s.getSnapshot().status, "waiting");
  assert.ok(timers.size > 0);
  timers.values().next().value();
  assert.equal(requests[0][1], "https://fixture.invalid");
  send(JSON.stringify({ type: "PLAYER_EVENT", data: {
    event: "timeupdate", currentTime: "01:08", duration: 600,
  }}));
  assert.equal(s.getSnapshot().savedSeconds, 68);
  assert.equal(timers.size, 0);
  detach();
  send({ currentTime: 400 });
  s.close();
  assert.equal(app.getState().continueWatching[0].positionSeconds, 68);
  assert.equal(parsePlayerMessage({ time: 72 }), null);
  assert.equal(parsePlayerMessage({ event: "ad", currentTime: 68 }), null);
  assert.equal(parsePlayerMessage({ currentTime: 900, duration: 80 }), null);
});

test("same-origin media seeks once and saves playback pause/ended events", () => {
  switchProfile("native");
  const initial = session();
  initial.saveBookmark(32);
  initial.close();
  const s = session();
  const video = new EventTarget();
  Object.assign(video, { tagName: "VIDEO", currentTime: 0, duration: 500, readyState: 1 });
  video.querySelector = () => video;
  const frame = Object.assign(new EventTarget(), {
    src: "https://fixture.invalid", contentDocument: video,
  });
  const detach = observePlayerFrame(frame, s.resumeSeconds, s.reportPosition);
  frame.dispatchEvent(new Event("load"));
  assert.equal(video.currentTime, 32);
  video.currentTime = 50;
  video.dispatchEvent(new Event("pause"));
  assert.equal(s.getSnapshot().savedSeconds, 50);
  video.currentTime = 500;
  video.dispatchEvent(new Event("ended"));
  assert.equal(s.getSnapshot().status, "finished");
  detach();
  s.close();
});

test("a bookmark near the end survives reload until the user finishes or restarts", () => {
  switchProfile("credits");
  const first = session();
  assert.equal(first.saveBookmark(580), true);
  first.close();
  const replay = session();
  assert.equal(replay.resumeSeconds, 580);
  replay.close();
});

test("an in-memory failover handoff retains a newer position even when the previous save failed", () => {
  switchProfile("recovering");
  const current = session();
  assert.equal(current.reportPosition(44, 600), true);
  blocked = true;
  assert.equal(current.reportPosition(96, 600, "pause"), true);
  assert.equal(current.getCurrentPosition(), 96);
  current.close();
  blocked = false;
  const next = session({ providerId: "backup", handoffSeconds: current.getCurrentPosition() });
  assert.equal(next.resumeSeconds, 96);
  assert.equal(next.reportPosition(3, 600), false);
  assert.equal(next.reportPosition(97, 600, "seeked"), true);
  next.close();
  assert.equal(app.getState().episodeProgress["tv:8:1:2"].positionSeconds, 97);
});
