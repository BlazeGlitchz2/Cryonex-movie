import { useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Play, SkipForward } from "lucide-react";
import { EXPO_IN, EXPO_OUT } from "../../services/motion";
import {
  episodeProgressKey,
  formatPlaybackTime,
  formatTimeLeft,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { fetchSeasonEpisodes } from "../../services/tmdb";
import type { Season } from "../../types/media";
import TmdbImage from "../shared/TmdbImage";

interface EpisodeListProps {
  tvId: number;
  seasons: Season[];
  activeSeason: number;
  activeEpisode: number;
  onNavigate: (season: number, episode: number) => void;
}

const QUERY_OPTIONS = {
  staleTime: 5 * 60 * 1000,
  refetchOnWindowFocus: false,
} as const;

function formatAirDate(value: string | null): string | null {
  if (!value) {
    return null;
  }
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function EpisodeList({
  tvId,
  seasons,
  activeSeason,
  activeEpisode,
  onNavigate,
}: EpisodeListProps) {
  const episodeProgress = useAppStore((state) => state.episodeProgress);
  const [selectedSeason, setSelectedSeason] = useState(activeSeason);
  const seasonBarRef = useRef<HTMLDivElement>(null);
  const selectedSeasonRef = useRef<HTMLButtonElement>(null);

  const episodesQuery = useQuery({
    queryKey: ["episodes", tvId, selectedSeason],
    queryFn: () => fetchSeasonEpisodes(tvId, selectedSeason),
    ...QUERY_OPTIONS,
  });

  // WatchPage already loads the active season; reuse that cache to prove the next step
  const activeEpisodesQuery = useQuery({
    queryKey: ["episodes", tvId, activeSeason],
    queryFn: () => fetchSeasonEpisodes(tvId, activeSeason),
    enabled: activeSeason !== selectedSeason,
    ...QUERY_OPTIONS,
  });

  const episodes = episodesQuery.data;
  const activeEpisodes =
    selectedSeason === activeSeason ? episodes : activeEpisodesQuery.data;

  const seasonLabel = (value: number) =>
    seasons.find((season) => season.seasonNumber === value)?.name ||
    `Season ${value}`;

  const nextInSeason = episodes?.find(
    (episode) => episode.episodeNumber === activeEpisode + 1,
  );

  const nextTarget = (() => {
    if (!activeEpisodes || activeEpisodes.length === 0) {
      return null;
    }
    const nextEpisode = activeEpisodes
      .filter((episode) => episode.episodeNumber > activeEpisode)
      .sort((a, b) => a.episodeNumber - b.episodeNumber)[0];
    if (nextEpisode) {
      return { season: activeSeason, episode: nextEpisode.episodeNumber };
    }
    const currentEpisode = activeEpisodes.find(
      (episode) => episode.episodeNumber === activeEpisode,
    );
    if (!currentEpisode) {
      return null;
    }
    const nextSeason = seasons
      .filter(
        (season) =>
          season.seasonNumber > activeSeason && season.episodeCount > 0,
      )
      .sort((a, b) => a.seasonNumber - b.seasonNumber)[0];
    return nextSeason ? { season: nextSeason.seasonNumber, episode: 1 } : null;
  })();

  useLayoutEffect(() => {
    const bar = seasonBarRef.current;
    const pill = selectedSeasonRef.current;
    if (!bar || !pill) {
      return;
    }
    const barRect = bar.getBoundingClientRect();
    const pillRect = pill.getBoundingClientRect();
    if (pillRect.left >= barRect.left && pillRect.right <= barRect.right) {
      return;
    }
    bar.scrollBy({
      left: pillRect.left - barRect.left - (barRect.width - pillRect.width) / 2,
    });
  }, [selectedSeason, seasons]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="shrink-0 text-sm text-ink-dim">Season</span>
          <div
            ref={seasonBarRef}
            role="group"
            aria-label="Choose season"
            className="flex min-w-0 flex-1 gap-2 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {seasons.map((season) => {
              const selected = season.seasonNumber === selectedSeason;
              return (
                <button
                  key={season.id}
                  ref={selected ? selectedSeasonRef : undefined}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedSeason(season.seasonNumber)}
                  className={`min-h-11 shrink-0 rounded-ctl border px-4 text-sm font-semibold transition-colors duration-[250ms] ease-smooth ${
                    selected
                      ? "border-white/40 bg-white/[0.12] text-ink"
                      : "border-hairline bg-white/[0.04] text-ink-dim hover:border-white/20 hover:text-ink"
                  }`}
                >
                  {season.name || `Season ${season.seasonNumber}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {episodes && (
            <span className="text-xs text-ink-dim">
              {episodes.length} episode{episodes.length === 1 ? "" : "s"}
            </span>
          )}
          {nextTarget && (
            <button
              type="button"
              onClick={() => onNavigate(nextTarget.season, nextTarget.episode)}
              title={`Play S${nextTarget.season} E${nextTarget.episode}`}
              aria-label={`Play next episode, S${nextTarget.season} E${nextTarget.episode}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-ctl border border-hairline bg-white/10 px-4 text-xs font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:bg-white/20"
            >
              <SkipForward size={15} aria-hidden="true" />
              Next episode
            </button>
          )}
        </div>
      </div>

      {episodesQuery.isPending && (
        <>
          <p role="status" className="sr-only">
            Loading episodes for {seasonLabel(selectedSeason)}
          </p>
          <div className="mt-4 grid gap-2" aria-hidden="true">
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index} className="flex gap-3 rounded-card p-2">
                <div className="shimmer aspect-video w-28 shrink-0 rounded-ctl sm:w-36 md:w-44" />
                <div className="flex-1 space-y-2 py-1">
                  <div className="shimmer h-3.5 w-3/4 rounded-ctl" />
                  <div className="shimmer h-3 w-1/3 rounded-ctl" />
                  <div className="shimmer h-3 w-full rounded-ctl" />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {episodesQuery.isError && (
        <div className="mt-4 rounded-card border border-hairline bg-surface p-4">
          <p className="font-display text-sm font-semibold text-ink">
            Episodes could not be loaded for {seasonLabel(selectedSeason)}.
          </p>
          <p className="mt-1 text-sm text-ink-dim">
            {episodesQuery.error.message}
          </p>
          <button
            type="button"
            onClick={() => episodesQuery.refetch()}
            className="mt-3 min-h-11 rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas"
          >
            Try again
          </button>
        </div>
      )}

      {episodes && episodes.length === 0 && (
        <p className="mt-4 text-sm text-ink-dim">
          TMDB lists no episodes for {seasonLabel(selectedSeason)} yet.
        </p>
      )}

      {episodes && episodes.length > 0 && (
        <AnimatePresence initial={false} mode="wait">
          <motion.div
            key={selectedSeason}
            initial={{ opacity: 0, y: 10 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: 0.28, ease: EXPO_OUT },
            }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: EXPO_IN } }}
            className="mt-4 grid gap-2"
          >
            {episodes.map((episode) => {
              const isCurrent =
                selectedSeason === activeSeason &&
                episode.episodeNumber === activeEpisode;
              const isNext =
                !isCurrent &&
                selectedSeason === activeSeason &&
                nextInSeason?.id === episode.id;
              const airDate = formatAirDate(episode.airDate);
              const metaParts = [
                episode.runtime ? `${episode.runtime} min` : null,
                airDate,
              ].filter((part): part is string => part !== null);
              const savedProgress =
                episodeProgress[
                  episodeProgressKey(
                    "tv",
                    tvId,
                    selectedSeason,
                    episode.episodeNumber,
                  )
                ];
              const savedDuration =
                savedProgress?.durationSeconds ??
                (episode.runtime ? episode.runtime * 60 : null);
              const savedFraction = progressFraction(
                savedProgress?.positionSeconds,
                savedDuration,
              );
              const savedTimeLeft = formatTimeLeft(
                savedProgress?.positionSeconds,
                savedDuration,
              );
              const hasSavedPosition =
                (savedProgress?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
              return (
                <button
                  key={episode.id}
                  type="button"
                  aria-current={isCurrent || undefined}
                  onClick={() =>
                    onNavigate(selectedSeason, episode.episodeNumber)
                  }
                  className={`group flex min-h-11 w-full gap-3 rounded-card p-2 text-left transition-colors duration-[350ms] ease-in-out md:gap-4 md:p-2.5 ${
                    isCurrent
                      ? "material-card ring-1 ring-emerald/70 [@media(any-pointer:coarse)]:ring-2"
                      : "material-card hover:border-white/20"
                  }`}
                >
                  <div className="relative aspect-video w-28 shrink-0 self-start overflow-hidden rounded-ctl bg-surface-2 sm:w-36 md:w-44">
                    {episode.stillPath ? (
                      <TmdbImage
                        path={episode.stillPath}
                        size="w500"
                        alt=""
                        width={256}
                        height={144}
                        className="touch-no-hover h-full w-full object-cover"
                      />
                    ) : (
                      <div
                        className="shimmer h-full w-full"
                        aria-hidden="true"
                      />
                    )}
                    {isCurrent && (
                      // a real position marker, not a status claim: this is the row the route points at
                      <span className="absolute inset-0 grid place-items-center bg-canvas/40">
                        <span className="rounded-ctl border border-emerald/40 bg-canvas/75 px-2 py-0.5 text-[11px] font-bold text-emerald">
                          Now playing
                        </span>
                      </span>
                    )}
                    {!isCurrent && savedProgress?.finished && (
                      <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-emerald text-canvas">
                        <Check size={13} aria-hidden="true" />
                      </span>
                    )}
                    {savedFraction !== null && !savedProgress?.finished && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-1 bg-black/60"
                      >
                        <span
                          className="block h-full bg-white"
                          style={{
                            width: `${Math.round(savedFraction * 100)}%`,
                          }}
                        />
                      </span>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 py-0.5">
                    <div className="flex items-baseline gap-2">
                      <span className="shrink-0 font-display text-sm font-semibold text-ink">
                        E{episode.episodeNumber}
                      </span>
                      <span className="truncate text-sm text-ink">
                        {episode.name || `Episode ${episode.episodeNumber}`}
                      </span>
                    </div>
                    {metaParts.length > 0 && (
                      <p className="mt-1 text-xs text-ink-dim">
                        {metaParts.join(" · ")}
                      </p>
                    )}
                    {isNext && (
                      // honest next: the episode after the route position, in this season
                      <span className="mt-1.5 inline-block rounded-full border border-hairline px-2 py-0.5 text-[11px] text-ink-dim">
                        Up next
                      </span>
                    )}
                    {savedProgress?.finished ? (
                      <span className="mt-1.5 inline-flex items-center gap-1 rounded-full border border-emerald/40 px-2 py-0.5 text-[11px] font-semibold text-emerald">
                        <Check size={11} aria-hidden="true" />
                        Finished
                      </span>
                    ) : hasSavedPosition ? (
                      <p className="mt-1 text-[11px] font-medium text-ink-dim">
                        Resume at{" "}
                        {formatPlaybackTime(savedProgress?.positionSeconds)}
                        {savedTimeLeft ? ` · ${savedTimeLeft}` : ""}
                      </p>
                    ) : null}
                    {episode.overview && (
                      <p className="mt-1 line-clamp-2 max-w-[72ch] text-xs leading-relaxed text-ink-dim sm:text-[13px]">
                        {episode.overview}
                      </p>
                    )}
                  </div>

                  <span
                    aria-hidden="true"
                    className="grid size-11 shrink-0 place-items-center self-center rounded-full border-2 border-white/40 text-ink transition-colors duration-[250ms] ease-smooth group-hover:border-white/80"
                  >
                    <Play size={18} className="fill-current" />
                  </span>
                </button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      )}
    </div>
  );
}
