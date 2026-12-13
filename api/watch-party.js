import { hostedPartyStore, partyHandler } from "../server/watch-party.mjs";

const url = process.env.UPSTASH_REDIS_REST_URL;
const token = process.env.UPSTASH_REDIS_REST_TOKEN;
export default partyHandler(url && token ? hostedPartyStore(url, token) : null);
