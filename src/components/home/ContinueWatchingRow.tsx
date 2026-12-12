import { buildWatchPath } from "../shared/catalogueUtils";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Play, RotateCcw, X } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { EXPO_IN, EXPO_OUT, SPRING_SNAPPY } from "../../services/motion";
import {
  formatPlaybackTime,
  formatTimeLeft,
  formatWatchedAgo,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";

import TmdbImage from "../shared/TmdbImage";

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;

export function ContinueWatchingRow() {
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
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      setCanLeft(el.scrollLeft > 4);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    const scheduleUpdate = () => {
      if (raf === 0) {
        raf = requestAnimationFrame(update);
      }
    };
    update();
    el.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [entries]);

  const scrollToCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cards = Array.from(el.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement,
    );
    const target =
      direction === 1
        ? cards.find(
            (card) => card.offsetLeft > el.scrollLeft + el.clientWidth * 0.5,
          )
        : cards
            .filter(
              (card) => card.offsetLeft < el.scrollLeft - el.clientWidth * 0.5,
            )
            .pop();
    target?.scrollIntoView({
      behavior: "smooth",
      inline: "start",
      block: "nearest",
    });
  };

  if (entries.length === 0) return null;

  return (
    <section>
      <h2>
        <Link
          to="/continue"
          className="group/hdr inline-flex items-center gap-1 font-display text-lg font-semibold text-ink transition-colors duration-250 hover:text-white"
        >
          <span>Continue Watching</span>
          <ChevronRight
            size={16}
            aria-hidden="true"
            className="text-ink-dim transition-transform duration-250 ease-in-out group-hover/hdr:translate-x-0.5 group-hover/hdr:text-ink"
          />
        </Link>
      </h2>
      <div className="relative mt-4">
        <div
          ref={scrollerRef}
          className="flex snap-x gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-1 [transform:translateZ(0)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {entries.map((entry, i) => {
            const label =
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
                  ]
                    .filter((part): part is string => part !== null)
                    .join(" · ")
                : formatWatchedAgo(entry.lastWatchedAt);

            return (
              <motion.div
                key={`${entry.mediaType}-${entry.id}`}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: Math.min(i, STAGGER_CAP) * STAGGER_STEP,
                  duration: 0.32,
                  ease: EXPO_OUT,
                }}
                className="group relative w-[264px] shrink-0 snap-start sm:w-72"
              >
                <motion.button
                  data-action="tile"
                  type="button"
                  whileTap={{ scale: 0.98, transition: SPRING_SNAPPY }}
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
                  aria-label={`Continue ${entry.title}. ${label}. ${resumeLine}`}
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
                      <div className="h-full w-full bg-surface-2" />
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
                        className="grid size-10 place-items-center rounded-full border border-white/45 bg-black/45 text-ink opacity-75 backdrop-blur-sm transition duration-250 ease-in-out group-hover:scale-105 group-hover:border-white group-hover:bg-white group-hover:text-black group-hover:opacity-100"
                      >
                        <Play size={17} className="translate-x-[1px] fill-current" />
                      </span>
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 flex items-end justify-between gap-2 p-3 pb-3.5">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-ink">
                          {entry.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-white/75">
                          {resumeLine}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-white/15 bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white/80 backdrop-blur-sm">
                        {label}
                      </span>
                    </div>
                  </div>
                </motion.button>
                <div className="absolute right-2 top-2 z-10 flex gap-1.5">
                  {(entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ||
                  entry.finished ? (
                    <motion.button
                      data-action="icon"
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
                    data-action="icon"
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
              </motion.div>
            );
          })}
        </div>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
            canLeft ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
            canRight ? "opacity-100" : "opacity-0"
          }`}
        />
        <AnimatePresence>
          {canLeft && (
            <motion.button
              data-action="icon"
              type="button"
              initial={{ opacity: 0, x: -4, y: "-50%" }}
              animate={{ opacity: 1, x: 0, y: "-50%" }}
              exit={{ opacity: 0, x: -4, y: "-50%", transition: { duration: 0.14, ease: EXPO_IN } }}
              transition={{ duration: 0.2, ease: EXPO_OUT }}
              whileHover={{
                scale: 1.06,
                transition: SPRING_SNAPPY,
              }}
              whileTap={{
                scale: 0.92,
                transition: SPRING_SNAPPY,
              }}
              onClick={() => scrollToCard(-1)}
              className="touch-hide material-dock absolute -left-3 top-1/2 z-20 grid h-10 w-10 place-items-center rounded-full text-ink transition-colors duration-250 ease-in-out hover:bg-white/15 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
              aria-label="Scroll Continue Watching backward"
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {canRight && (
            <motion.button
              data-action="icon"
              type="button"
              initial={{ opacity: 0, x: 4, y: "-50%" }}
              animate={{ opacity: 1, x: 0, y: "-50%" }}
              exit={{ opacity: 0, x: 4, y: "-50%", transition: { duration: 0.14, ease: EXPO_IN } }}
              transition={{ duration: 0.2, ease: EXPO_OUT }}
              whileHover={{
                scale: 1.06,
                transition: SPRING_SNAPPY,
              }}
              whileTap={{
                scale: 0.92,
                transition: SPRING_SNAPPY,
              }}
              onClick={() => scrollToCard(1)}
              className="touch-hide material-dock absolute -right-3 top-1/2 z-20 grid h-10 w-10 place-items-center rounded-full text-ink transition-colors duration-250 ease-in-out hover:bg-white/15 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
              aria-label="Scroll Continue Watching forward"
            >
              <ChevronRight size={18} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

export default ContinueWatchingRow;
