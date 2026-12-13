export const MAX_AUTO_SWITCHES = 2;
export const OPENING_HINT_MS = 8_000;
export const OPENING_LIMIT_MS = 16_000;
export const VIDEO_START_LIMIT_MS = 16_000;
export const PLAYBACK_STALL_MS = 12_000;

export type SourceFailure = "opening-timeout" | "frame-error" | "media-error" | "stalled";
export const failureCopy: Record<SourceFailure, string> = {
  "opening-timeout": "didn’t open in time",
  "frame-error": "couldn’t open",
  "media-error": "reported a playback error",
  stalled: "stopped making progress",
};

type Candidate = { id: string; url: string };
type Attempt = Candidate & { failure: SourceFailure };

export interface Recovery {
  key: string;
  providerId: string;
  position: number;
  failed: Attempt[];
  switches: number;
  stopped: boolean;
  lastSession: string;
}

export function usableUrl(input: string): string | null {
  try {
    const url = new URL(input);
    if (!["http:", "https:"].includes(url.protocol) || url.username || url.password ||
        /[{}]|%7[bd]/i.test(url.pathname + url.search)) return null;
    return url.href;
  } catch { return null; }
}

export function nextRecovery(
  current: Recovery | null, key: string, session: string, failed: Candidate,
  failure: SourceFailure, position: number, choices: Candidate[], auto: boolean,
): Recovery {
  if (current?.key === key && current.lastSession === session) return current;
  const previous = current?.key === key && current.providerId === failed.id ? current : null;
  if (previous?.stopped) return previous;
  const attempts = [...(previous?.failed ?? []), { ...failed, failure }];
  const switches = previous?.switches ?? 0;
  const fallback = auto && switches < MAX_AUTO_SWITCHES
    ? choices.find((candidate) => !attempts.some(({ id, url }) => id === candidate.id || url === candidate.url))
    : undefined;
  return {
    key, providerId: fallback?.id ?? failed.id, position,
    failed: attempts, switches: switches + (fallback ? 1 : 0),
    stopped: !fallback, lastSession: session,
  };
}

export function confirmedMediaError(code?: number) {
  return code === 2 || code === 3 || code === 4;
}

// Paused, seeking and completed media are not failures. A waiting event
// must be paired with an actual lack of progress before the clock advances.
export function stalledPlayback(video: Pick<HTMLMediaElement, "paused" | "ended" | "seeking" | "readyState">) {
  return !video.paused && !video.ended && !video.seeking && video.readyState < 3;
}
