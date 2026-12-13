import type { IncomingMessage, ServerResponse } from "node:http";
declare class PartyStore {
  private nominal;
}
export function memoryPartyStore(): PartyStore;
export function hostedPartyStore(url: string, token: string): PartyStore;
export function partyHandler(store: PartyStore | null): (req: IncomingMessage, res: ServerResponse) => Promise<void>;
