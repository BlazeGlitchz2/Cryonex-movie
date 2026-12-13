import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

const lifetime = 4 * 60 * 60;
const MAX_POSITION = 24 * 60 * 60;
const randomToken = () => randomBytes(24).toString("base64url");
const tokenPattern = /^[A-Za-z0-9_-]{32}$/;
const hash = (s) => createHash("sha256").update(s).digest("hex");
const keyFor = (token) => "cryonex:party:v1:" + hash(token);
const nonce = (val) => typeof val === "string" && tokenPattern.test(val);
const int = (val, low, high) => Number.isSafeInteger(val) && val >= low && val <= high;
const secretEqual = (expected, supplied) => nonce(supplied) &&
  timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(hash(supplied), "hex"));

export function memoryPartyStore() {
  const rooms = new Map();
  let creates = 0;
  let hour = 0;
  const get = (key) => {
    const row = rooms.get(key);
    if (row && row.value.expires > Date.now()) return row.value;
    rooms.delete(key);
    return null;
  };
  return {
    get,
    allowCreate() {
      const currentHour = Math.floor(Date.now() / 3600000);
      if (currentHour !== hour) { creates = 0; hour = currentHour; }
      return ++creates <= 200;
    },
    create(key, value) {
      for (const known of rooms.keys()) get(known);
      if (rooms.size >= 100 || get(key)) return false;
      rooms.set(key, { value });
      return true;
    },
    change(key, version, value) {
      if (get(key)?.version !== version) return false;
      rooms.set(key, { value });
      return true;
    },
    close: (key) => rooms.delete(key),
  };
}

export function hostedPartyStore(url, token) {
  const root = new URL(url);
  if (root.protocol !== "https:") throw new Error("Party store needs HTTPS.");
  async function redis(...command) {
    const response = await fetch(root, {
      method: "POST", headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(command), signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("Party store is unavailable.");
    const data = await response.json();
    if (data.error) throw new Error("Party store is unavailable.");
    return data.result;
  }
  return {
    async get(key) {
      const result = await redis("GET", key);
      return result === null ? null : JSON.parse(result);
    },
    async allowCreate() {
      const limitKey = "cryonex:party:creates:" + Math.floor(Date.now() / 3600000);
      return (await redis("EVAL", "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],3600) end; return n", 1, limitKey)) <= 20;
    },
    async create(key, value) {
      return (await redis("SET", key, JSON.stringify(value), "NX", "EX", lifetime)) === "OK";
    },
    async change(key, version, value) {
      const script = "local v=redis.call('GET',KEYS[1]); if not v or cjson.decode(v).version~=tonumber(ARGV[1]) then return 0 end; redis.call('SET',KEYS[1],ARGV[2],'KEEPTTL'); return 1";
      return (await redis("EVAL", script, 1, key, version, JSON.stringify(value))) === 1;
    },
    close: (key) => redis("DEL", key),
  };
}

function media(input) {
  if (!input || !int(input.id, 1, Number.MAX_SAFE_INTEGER)) return null;
  if (input.type === "movie") return { type: "movie", id: input.id, season: null, episode: null };
  if (input.type === "tv" && int(input.season, 0, 99999) && int(input.episode, 1, 99999)) {
    return { type: "tv", id: input.id, season: input.season, episode: input.episode };
  }
  return null;
}

function timeline(input) {
  if (!input || typeof input.playing !== "boolean" || !Number.isFinite(input.position) ||
      input.position < 0 || input.position > MAX_POSITION || !Number.isFinite(input.rate) ||
      input.rate < 0.25 || input.rate > 3) return null;
  return { playing: input.playing, position: input.position, rate: input.rate };
}

function publicState({ media, timeline, version, expires }, now) {
  return { media, timeline, version, expires, now };
}

const contentLimit = 2048;
async function requestBody(req) {
  if (!/^application\/json(?:;|$)/i.test(req.headers["content-type"] ?? "") ||
      Number(req.headers["content-length"] ?? 0) > contentLimit) return null;
  if (req.body !== undefined) {
    const json = typeof req.body === "string" ? req.body : Buffer.isBuffer(req.body) ? req.body.toString("utf8") : JSON.stringify(req.body);
    return Buffer.byteLength(json) <= contentLimit ? JSON.parse(json) : null;
  }
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req) {
    bytes += chunk.length;
    if (bytes > contentLimit) return null;
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

export function partyHandler(store) {
  return async (req, res) => {
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    const send = (status, data) => { res.statusCode = status; res.end(JSON.stringify(data)); };
    if (req.method !== "POST") return send(405, { error: "Use POST." });
    if (["cross-site", "same-site"].includes(req.headers["sec-fetch-site"]) ||
        (req.headers.origin && URL.canParse(req.headers.origin) &&
        new URL(req.headers.origin).host !== req.headers.host)) {
      return send(403, { error: "Open the watch party in Cryonex." });
    }
    if (!store) return send(503, { error: "Watch parties aren't configured on this server yet." });
    let input;
    try { input = await requestBody(req); } catch { return send(400, { error: "Invalid party request." }); }
    if (!input || typeof input !== "object") return send(400, { error: "Invalid party request." });
    const now = Date.now();
    try {
      if (input.action === "create") {
        const roomMedia = media(input.media);
        const play = timeline(input.timeline);
        if (!roomMedia || !play) return send(400, { error: "Invalid title or playback time." });
        if (!(await store.allowCreate())) return send(429, { error: "Too many party rooms just now. Please try later." });
        const room = randomToken();
        const host = randomToken();
        const row = { media: roomMedia, timeline: { ...play, at: now }, version: 1,
          expires: now + lifetime * 1000, owner: hash(host) };
        if (!await store.create(keyFor(room), row)) return send(429, { error: "Party rooms are busy. Try again shortly." });
        return send(201, { room, host, state: publicState(row, now) });
      }
      if (!nonce(input.room) || !["read", "update", "close"].includes(input.action)) {
        return send(400, { error: "Invalid party invite or action." });
      }
      const key = keyFor(input.room);
      const row = await store.get(key);
      if (!row || now >= row.expires) return send(404, { error: "This party has ended or the invite is invalid." });
      if (input.action === "read") return send(200, publicState(row, now));
      if (!secretEqual(row.owner, input.host)) return send(403, { error: "Only the host can change the party." });
      if (input.action === "close") {
        await store.close(key);
        return send(200, { closed: true });
      }
      const play = timeline(input.timeline);
      if (!play) return send(400, { error: "Invalid playback time." });
      const next = { ...row, timeline: { ...play, at: now }, version: row.version + 1 };
      if (!await store.change(key, row.version, next)) return send(409, { error: "The party changed. Try again." });
      return send(200, publicState(next, now));
    } catch {
      return send(503, { error: "Party server is temporarily unavailable." });
    }
  };
}
