import { GUEST_ID, useProfileStore } from "../store/useProfileStore";

const RECENT_PREFIX = "cryonex-recent-servers::";
const MAX_RECENTS = 3;

function recentKey(profileId: string | null): string {
  return `${RECENT_PREFIX}${profileId ?? GUEST_ID}`;
}

export function readRecentServers(profileId: string | null): string[] {
  try {
    const raw = window.localStorage.getItem(recentKey(profileId));
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === "string").slice(0, MAX_RECENTS)
      : [];
  } catch {
    return [];
  }
}

export function recordRecentServer(providerId: string): void {
  const profileId = useProfileStore.getState().activeProfileId;
  const next = [
    providerId,
    ...readRecentServers(profileId).filter((id) => id !== providerId),
  ].slice(0, MAX_RECENTS);
  try {
    window.localStorage.setItem(recentKey(profileId), JSON.stringify(next));
  } catch {
    // a locked-down webview can refuse storage; recents then stay session-local
  }
}
