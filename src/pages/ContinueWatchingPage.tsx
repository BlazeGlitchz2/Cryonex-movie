import { motion } from "framer-motion";
import { Play, RotateCcw, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import {
  formatPlaybackTime,
  formatTimeLeft,
  formatWatchedAgo,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../services/watchProgress";
import { useAppStore } from "../store/useAppStore";
import { useToastStore } from "../store/useToastStore";
import { buildWatchPath } from "../components/shared/MediaCard";
import TmdbImage from "../components/shared/TmdbImage";
import { EXPO_OUT, SPRING_SNAPPY } from "../services/motion";

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;

export function ContinueWatchingPage() {
  const entries = useAppStore((state) => state.continueWatching);
  const removeFromContinueWatching = useAppStore(
    (state) => state.removeFromContinueWatching,
  );
  const clearEpisodeProgress = useAppStore(
    (state) => state.clearEpisodeProgress,
  );
  const providers = useAppStore((state) => state.providers);
  const pushToast = useToastStore((state) => state.pushToast);
  const navigate = useNavigate();

  return (
    <div className="px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <div className="flex items-baseline gap-3">
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Continue Watching
        </h1>
        {entries.length > 0 && (
          <span className="text-sm text-ink-dim">
            {entries.length} title{entries.length === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {entries.length === 0 && (
        <div className="mt-6 max-w-md">
          <p className="text-sm leading-relaxed text-ink-dim">
            Nothing in progress yet. Play a title and it appears here with
            resume controls.
          </p>
          <Link
            to="/"
            className="mt-5 inline-flex h-11 items-center rounded-lg bg-white/10 px-7 text-sm font-bold text-ink transition-colors duration-250 ease-in-out hover:bg-white/20"
          >
            Find something to play
          </Link>
        </div>
      )}

      {entries.length > 0 && (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {entries.map((entry, index) => {
            const subtitle =
              entry.mediaType === "tv" &&
              entry.season !== null &&
              entry.episode !== null
                ? `S${entry.season} E${entry.episode}`
                : "Movie";
            const fraction = progressFraction(
              entry.positionSeconds,
              entry.durationSeconds,
            );
            const providerName = entry.providerId
              ? (providers.find((provider) => provider.id === entry.providerId)
                  ?.name ?? null)
              : null;
            const timeLeft = formatTimeLeft(
              entry.positionSeconds,
              entry.durationSeconds,
            );
            const resumeLine = entry.finished
              ? "Finished"
              : (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS
                ? [
                    `Resume ${formatPlaybackTime(entry.positionSeconds ?? 0)}`,
                    timeLeft,
                    providerName,
                    `watched ${formatWatchedAgo(entry.lastWatchedAt)}`,
                  ]
                    .filter((part): part is string => part !== null)
                    .join(" · ")
                : `watched ${formatWatchedAgo(entry.lastWatchedAt)}`;
            return (
              <motion.article
                key={`${entry.mediaType}-${entry.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: Math.min(index, STAGGER_CAP) * STAGGER_STEP,
                  duration: 0.32,
                  ease: EXPO_OUT,
                }}
                className="group relative"
              >
                <button
                  type="button"
                  onClick={() =>
                    navigate(
                      buildWatchPath(
                        entry.mediaType,
                        entry.id,
                        entry.season,
                        entry.episode,
                      ),
                    )
                  }
                  aria-label={`Continue ${entry.title}. ${resumeLine}`}
                  className="material-card hairline-hover block w-full overflow-hidden rounded-hero text-left"
                >
                  <div className="relative aspect-video w-full bg-surface-2">
                    {entry.backdropPath ? (
                      <TmdbImage
                        path={entry.backdropPath}
                        size="w780"
                        alt=""
                        width={780}
                        height={439}
                        className="touch-no-hover h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.03]"
                      />
                    ) : entry.posterPath ? (
                      <TmdbImage
                        path={entry.posterPath}
                        size="w500"
                        alt=""
                        width={500}
                        height={750}
                        className="touch-no-hover h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="h-full w-full" aria-hidden="true" />
                    )}
                    <div
                      aria-hidden="true"
                      className="cinema-scrim-bottom absolute inset-0"
                    />
                    {fraction !== null && (
                      <div
                        aria-hidden="true"
                        className="absolute inset-x-0 bottom-0 h-1 bg-black/60"
                      >
                        <div
                          className="h-full bg-white"
                          style={{ width: `${Math.round(fraction * 100)}%` }}
                        />
                      </div>
                    )}
                    <div className="absolute inset-0 grid place-items-center">
                      <span
                        aria-hidden="true"
                        className="grid size-11 place-items-center rounded-full border border-white/45 bg-black/45 text-ink opacity-75 backdrop-blur-sm transition duration-250 ease-in-out group-hover:scale-105 group-hover:border-white group-hover:bg-white group-hover:text-black group-hover:opacity-100"
                      >
                        <Play size={18} className="translate-x-[1px] fill-current" />
                      </span>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-2 p-4 pb-4">
                      <div className="min-w-0">
                        <p className="truncate text-base font-semibold text-ink">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-white/75">
                          {resumeLine}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/15 bg-black/55 px-2.5 py-0.5 text-xs font-medium text-white/80 backdrop-blur-sm">
                        {subtitle}
                      </span>
                    </div>
                  </div>
                </button>
                <div className="absolute right-2.5 top-2.5 z-10 flex gap-1.5">
                  {(entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ||
                  entry.finished ? (
                    <motion.button
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      transition={SPRING_SNAPPY}
                      onClick={() => {
                        clearEpisodeProgress(
                          entry.id,
                          entry.mediaType,
                          entry.season,
                          entry.episode,
                        );
                        pushToast({
                          title: `${entry.title} will start from the beginning`,
                          tone: "success",
                        });
                      }}
                      className="grid size-9 max-lg:size-11 place-items-center rounded-full border border-white/30 bg-black/55 text-ink-dim opacity-0 backdrop-blur-sm transition duration-250 ease-in-out hover:border-white hover:text-ink group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:opacity-100"
                      aria-label={`Restart ${entry.title} from the beginning`}
                      title="Restart from beginning"
                    >
                      <RotateCcw size={15} aria-hidden="true" />
                    </motion.button>
                  ) : null}
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.94 }}
                    transition={SPRING_SNAPPY}
                    onClick={() =>
                      removeFromContinueWatching(entry.id, entry.mediaType)
                    }
                    className="grid size-9 max-lg:size-11 place-items-center rounded-full border border-white/30 bg-black/55 text-ink-dim opacity-0 backdrop-blur-sm transition duration-250 ease-in-out hover:border-white hover:text-ink group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:opacity-100"
                    aria-label={`Remove ${entry.title} from continue watching`}
                  >
                    <X size={16} aria-hidden="true" />
                  </motion.button>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default ContinueWatchingPage;
