import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith(".") && !/\.\w+$/.test(id) ? id + ".ts" : id, context);
  },
});

const { lineup, formatRuntime } = await import("../src/components/home/tonight.ts");
const { queueFor, queueKey } = await import("../src/components/home/queue.ts");
const movie = { mediaType: "movie", title: "Movie", id: 5, season: null, episode: null };
const tv = { mediaType: "tv", title: "Series", id: 5, season: 3, episode: 4 };

test("contact sheet keeps feed ranks, excludes duplicates and unnamed titles, permits the same ID across types", () => {
  const second = { ...movie, id: 6 };
  const picks = lineup([movie, tv], [tv], [movie, second, { ...movie, id: 7, title: " " }]);
  assert.deepEqual(picks.map((p) => p.item), [movie, tv, second]);
  assert.equal(picks[2].reason, "Top-rated movies · #2");
  assert.deepEqual(lineup([], [], []), []);
  assert.equal(formatRuntime(60), "1h");
  assert.equal(formatRuntime(93), "1h 33m");
  assert.equal(formatRuntime(19), "19m");
});

test("newer finished episode does not hide older incomplete episodes; latest match wins", () => {
  const finished = { ...tv, finished: true, lastWatchedAt: 100 };
  const partial = { ...tv, episode: 2, finished: false, lastWatchedAt: 80, positionSeconds: 40 };
  const older = { ...partial, episode: 1, lastWatchedAt: 50 };
  const other = { ...movie, positionSeconds: 25, lastWatchedAt: 90 };
  const saved = { [queueKey(partial)]: partial, [queueKey(older)]: older };
  const history = [finished, other];
  assert.deepEqual(queueFor(history, saved, "progress"), [other, partial]);
  assert.deepEqual(queueFor(history, saved, "finished"), [finished]);
  assert.deepEqual(queueFor(history, saved, "all"), history);
});

test("no stale bookmark revives cleared episode, deleted title, or sub-threshold play", () => {
  const reset = { ...tv, positionSeconds: 0, lastWatchedAt: 1 };
  const stale = { ...tv, positionSeconds: 10, lastWatchedAt: 2 };
  const orphan = { ...tv, id: 6, positionSeconds: 10, lastWatchedAt: 3 };
  assert.deepEqual(queueFor([reset, { ...movie, positionSeconds: 4 }], { stale, orphan }, "progress"), []);
});

test("return to the exact library or catalogue view, never to another player or an external URL", async () => {
  const { watchReturnPath } = await import("../src/components/shared/catalogueUtils.ts");
  for (const path of ["/continue?view=progress", "/movies?genre=18&sort=title", "/series", "/new", "/my-list?sort=recent", "/settings"]) {
    assert.equal(watchReturnPath(path), path);
  }
  for (const path of [null, undefined, 12, {}, "/watch/tv/3", "//outside.example", "/movies/../unknown", "javascript:invalid"]) {
    assert.equal(watchReturnPath(path), "/");
  }
});
