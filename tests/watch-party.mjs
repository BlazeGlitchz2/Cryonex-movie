import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";
import { memoryPartyStore, partyHandler } from "../server/watch-party.mjs";

async function withServer(store, run) {
  const server = createServer(partyHandler(store));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = "http://127.0.0.1:" + server.address().port;
  const call = async (body, options = {}) => {
    const response = await fetch(url, { method: "POST", body: JSON.stringify(body),
      ...options, headers: { "Content-Type": "application/json", ...options.headers } });
    assert.equal(response.headers.get("cache-control"), "no-store");
    return [response.status, await response.json()];
  };
  try { await run(call); } finally { server.close(); }
}
const media = { id: 5, type: "tv", season: 2, episode: 3 };
const timeline = { position: 8.5, playing: false, rate: 1 };

test("host and separate guest share playback state without sharing control or credentials", async () => {
  await withServer(memoryPartyStore(), async (call) => {
    const [created, { room, host, state }] = await call({ action: "create", media, timeline });
    assert.equal(created, 201);
    assert.notEqual(room, host);
    assert.equal(state.version, 1);
    let answer = await call({ action: "read", room });
    assert.equal(answer[0], 200);
    assert.deepEqual(answer[1].media, media);
    assert.equal(answer[1].timeline.position, 8.5);
    assert.equal(answer[1].owner, undefined);
    assert.equal(JSON.stringify(answer[1]).includes(host), false);
    assert.equal((await call({ action: "update", room, host: room, timeline }))[0], 403);
    assert.equal((await call({ action: "close", room }))[0], 403);
    answer = await call({ action: "update", room, host, timeline: { position: 32.4, playing: true, rate: 1.25 }, media: { ...media, episode: 9 } });
    assert.equal(answer[0], 200);
    assert.equal(answer[1].version, 2);
    const [, guest] = await call({ action: "read", room });
    assert.deepEqual(guest.media, media);
    assert.equal(guest.timeline.position, 32.4);
    assert.equal(guest.timeline.rate, 1.25);
    assert.equal(guest.timeline.playing, true);
    assert.equal((await call({ action: "close", room, host }))[0], 200);
    assert.equal((await call({ action: "read", room }))[0], 404);
  });
});

test("invalid playback metadata, large input, cross-site requests and unavailable backend are refused", async () => {
  await withServer(memoryPartyStore(), async (call) => {
    assert.equal((await call({ action: "create", timeline, media: { ...media, episode: 0 } }))[0], 400);
    assert.equal((await call({ action: "create", media, timeline: { ...timeline, position: -1 } }))[0], 400);
    assert.equal((await call({ action: "create", media, timeline, excess: "x".repeat(3000) }))[0], 400);
    assert.equal((await call({ action: "create", media, timeline }, { headers: { "Sec-Fetch-Site": "cross-site" } }))[0], 403);
    assert.equal((await call({ action: "create", media, timeline }, { headers: { Origin: "https://other.example" } }))[0], 403);
  });
  await withServer(null, async (call) => {
    assert.equal((await call({ action: "create", media, timeline }))[0], 503);
  });
});
