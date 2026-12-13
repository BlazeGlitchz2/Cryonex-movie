import { test } from "node:test";
import assert from "node:assert/strict";
import { nextRecovery, confirmedMediaError, stalledPlayback, usableUrl } from "../src/services/playbackRecovery.ts";

const candidate = (id, url = "https://example.test/" + id) => ({ id, url });
const sources = [candidate("a"), candidate("alias", "https://example.test/a"), candidate("b"), candidate("c"), candidate("d")];
const fail = (state, key, session, source, auto = true) =>
  nextRecovery(state, key, session, source, "media-error", 48, sources, auto);

test("fallback preserves position, skips duplicate endpoints, rejects repeat reports, and stops after two swaps", () => {
  const first = fail(null, "episode1", "session1", sources[0]);
  assert.equal(first.providerId, "b");
  assert.equal(first.position, 48);
  assert.equal(fail(first, "episode1", "session1", sources[0]), first);
  const second = fail(first, "episode1", "session2", sources[2]);
  assert.equal(second.providerId, "c");
  const third = fail(second, "episode1", "session3", sources[3]);
  assert.deepEqual(third.failed.map(({ id }) => id), ["a", "b", "c"]);
  assert.equal(third.switches, 2);
  assert.equal(third.stopped, true);
  assert.equal(third.providerId, "c");
  assert.equal(fail(third, "episode1", "session4", sources[3]), third);
  assert.equal(fail(third, "episode2", "session5", sources[0]).providerId, "b");
});
test("manual mode reports failure but won't choose the next server", () => {
  const result = fail(null, "movie", "session", sources[0], false);
  assert.equal(result.providerId, "a");
  assert.equal(result.stopped, true);
  assert.equal(result.switches, 0);
});
test("only usable HTTP player URLs without credentials or unfinished placeholders qualify", () => {
  for (const url of ["javascript:alert(1)", "https://u:p@example.test", "https://example.test/{id}", "/relative"]) {
    assert.equal(usableUrl(url), null);
  }
  assert.equal(usableUrl("https://EXAMPLE.test/player/5#watch"), "https://example.test/player/5#watch");
});
test("no failure on user-abort, pause, seek or end", () => {
  for (const code of [1, 0, undefined]) assert.equal(confirmedMediaError(code), false);
  for (const code of [2, 3, 4]) assert.equal(confirmedMediaError(code), true);
  const waiting = { paused: false, seeking: false, ended: false, readyState: 2 };
  assert.equal(stalledPlayback(waiting), true);
  for (const flag of ["paused", "seeking", "ended"]) assert.equal(stalledPlayback({ ...waiting, [flag]: true }), false);
  assert.equal(stalledPlayback({ ...waiting, readyState: 4 }), false);
});
