import { ChevronDown, Play } from "lucide-react";
import { formatPlaybackTime, progressFraction, RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";

interface SavedEpisodesProps {
  tvId: number;
  title: string;
  onResume: (season: number, episode: number) => void;
}

export function SavedEpisodes({ tvId, title, onResume }: SavedEpisodesProps) {
  const history = useAppStore((s) => s.episodeProgress);
  const entries = Object.values(history)
    .filter((e) => e.mediaType === "tv" && e.id === tvId && e.season !== null &&
      e.episode !== null && (e.finished || e.positionSeconds >= RESUME_MIN_SECONDS))
    .sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
  if (!entries.length) return null;

  return (
    <details className="group/episodes mt-2 rounded-ctl border border-hairline bg-white/[0.025] text-sm">
      <summary className="flex min-h-11 list-none items-center justify-between gap-3 px-3.5 font-medium text-ink [&::-webkit-details-marker]:hidden">
        <span>{entries.length} saved episode{entries.length === 1 ? "" : "s"}<span className="sr-only"> of {title}</span></span>
        <ChevronDown size={16} aria-hidden className="text-ink-dim transition-transform group-open/episodes:rotate-180" />
      </summary>
      <div className="max-h-64 divide-y divide-hairline overflow-auto overscroll-contain border-t border-hairline">
        {entries.map((e) => {
          const label = `S${e.season} E${e.episode}`;
          const time = formatPlaybackTime(e.positionSeconds);
          const fraction = e.finished ? 1 : progressFraction(e.positionSeconds, e.durationSeconds);
          return (
            <button
              data-action="episode"
              type="button"
              key={label}
              aria-label={`${title}, ${label}, ${e.finished ? "play again" : "resume at " + time}`}
              onClick={() => onResume(e.season!, e.episode!)}
              className="flex min-h-12 w-full items-center gap-3 px-3.5 text-left text-sm tabular-nums transition-colors hover:bg-white/10 focus-visible:-outline-offset-2"
            >
              <Play size={12} fill="currentColor" aria-hidden />
              <span className="shrink-0 font-semibold">{label}</span>
              <span className="flex-1">
                {fraction !== null && <span className="block h-1 overflow-hidden rounded-full bg-white/15"><span className="block h-full bg-white" style={{ width: `${fraction * 100}%` }} /></span>}
              </span>
              <span className="text-xs font-medium text-ink-dim">{e.finished ? "Finished" : time}</span>
            </button>
          );
        })}
      </div>
    </details>
  );
}
