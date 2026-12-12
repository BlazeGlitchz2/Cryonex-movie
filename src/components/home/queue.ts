import type { ContinueWatchingEntry, EpisodeProgressEntry } from "../../types/media";
import { RESUME_MIN_SECONDS, episodeProgressKey } from "../../services/watchProgress";
import { titleKey } from "./tonight";

export type QueueView = "all" | "progress" | "finished";
export const queueKey = (e: ContinueWatchingEntry) =>
  episodeProgressKey(e.mediaType, e.id, e.season, e.episode);

// A finished episode must not displace an unfinished one from the filtered view.
export function queueFor(
  history: ContinueWatchingEntry[], saved: Record<string, EpisodeProgressEntry>, view: QueueView,
) {
  if (view === "all") return history;
  const matches = (e: ContinueWatchingEntry | EpisodeProgressEntry) => view === "finished"
    ? !!e.finished : !e.finished && (e.positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  const latest = new Map(history.map((e) => [titleKey(e), e]));
  const result = new Map(history.filter(matches).map((e) => [titleKey(e), e]));
  for (const episode of Object.values(saved)) {
    if (episode.mediaType !== "tv" || !matches(episode)) continue;
    const key = titleKey(episode);
    const parent = latest.get(key);
    if (!parent || (parent.season === episode.season && parent.episode === episode.episode)) continue;
    if ((result.get(key)?.lastWatchedAt ?? -1) < episode.lastWatchedAt) {
      result.set(key, { ...parent, ...episode });
    }
  }
  return [...result.values()].sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
}
