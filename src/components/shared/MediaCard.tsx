import { FilmActionIcon } from "./FilmActionIcon";
import { useToastStore } from "../../store/useToastStore";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Variants } from "framer-motion";
import { Star } from "lucide-react";
import {
  createContext,
  memo,
  useContext,
  useMemo,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
} from "../../services/motion";
import { fetchMediaDetails } from "../../services/tmdb";
import {
  formatPlaybackTime,
  progressFraction,
  RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import { buildWatchPath, withWatchPreview } from "./catalogueUtils";
import type { MediaItem } from "../../types/media";
import TmdbImage from "./TmdbImage";

const DWELL_MS = 750;
const EXPAND_EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const HOVER_QUERY = window.matchMedia("(hover: hover)");

// Rows feed each card its slot so a dwell expansion can push neighbors aside;
// grid pages render MediaCard bare, so the expand stays row-only there
interface DwellSlotValue {
  index: number;
  onDwell: (index: number, active: boolean) => void;
}
const DwellSlotContext = createContext<DwellSlotValue | null>(null);

export function DwellSlot({
  index,
  onDwell,
  children,
}: DwellSlotValue & { children: ReactNode }) {
  // stable value keeps memoized cards from re-rendering when a sibling dwells
  const value = useMemo(() => ({ index, onDwell }), [index, onDwell]);
  return (
    <DwellSlotContext.Provider value={value}>
      {children}
    </DwellSlotContext.Provider>
  );
}

function useHoverPointer(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      HOVER_QUERY.addEventListener("change", onChange);
      return () => HOVER_QUERY.removeEventListener("change", onChange);
    },
    () => HOVER_QUERY.matches,
  );
}

const panelStagger: Variants = {
  rest: { transition: { staggerChildren: 0.03 } },
  open: { transition: { staggerChildren: 0.04, delayChildren: 0.03 } },
};

const panelChild: Variants = {
  rest: { opacity: 0, y: 8 },
  open: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.24, ease: EXPO_OUT },
  },
};

const watchlistPop: Variants = {
  initial: { scale: 0.5, opacity: 0 },
  animate: {
    scale: 1,
    opacity: 1,
    transition: SPRING_SNAPPY,
  },
  exit: { scale: 0.5, opacity: 0, transition: { duration: 0.12, ease: EXPO_IN } },
};

interface MediaCardProps {
  item: MediaItem;
  className?: string;
  caption?: boolean;
  rank?: number;
}

function MediaCardComponent({ item, className = "w-40 shrink-0", caption, rank }: MediaCardProps) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const queryClient = useQueryClient();
  const openDetail = useUIStore((state) => state.openDetail);
  const inWatchlist = useAppStore((state) =>
    state.isInWatchlist(item.id, item.mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);
  const continueEntry = useAppStore((state) =>
    state.continueWatching.find(
      (entry) => entry.id === item.id && entry.mediaType === item.mediaType,
    ),
  );
  const continueFraction = progressFraction(
    continueEntry?.positionSeconds,
    continueEntry?.durationSeconds,
  );
  const playLabel = continueEntry?.finished
    ? `Play ${item.title} again`
    : continueEntry &&
    (continueEntry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS
      ? `Resume ${item.title} at ${formatPlaybackTime(continueEntry.positionSeconds ?? 0)}`
      : `Play ${item.title}`;
  const watchPath = withWatchPreview(buildWatchPath(
    item.mediaType, item.id, continueEntry?.season, continueEntry?.episode,
  ), search);
  const detailsQuery = useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    enabled: false,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
  const details = detailsQuery.data;
  const logo = details?.titleLogos[0];
  const metaParts = [
    item.releaseYear !== null ? String(item.releaseYear) : null,
    details
      ? details.genres.slice(0, 2).map((genre) => genre.name).join(" · ")
      : null,
  ].filter((part): part is string => part !== null);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const hoverPointer = useHoverPointer();
  const still = useAppStore((s) => s.cinema.still);
  const reduceMotion = useReducedMotion() || still;
  const dwellSlot = useContext(DwellSlotContext);
  const dwellTimer = useRef<number | null>(null);
  const panelOpen = hovered || focused;
  // touch stays on the 342px poster; hover devices keep the larger art for the dwell expand
  const posterSize = hoverPointer ? "w500" : "w342";

  const preloadDetails = () => {
    void queryClient.prefetchQuery({
      queryKey: ["details", item.mediaType, item.id],
      queryFn: () => fetchMediaDetails(item.mediaType, item.id),
      staleTime: 5 * 60_000,
    });
  };

  const clearDwellTimer = () => {
    if (dwellTimer.current !== null) {
      window.clearTimeout(dwellTimer.current);
      dwellTimer.current = null;
    }
  };

  useEffect(() => clearDwellTimer, []);

  const startDwell = () => {
    if (!dwellSlot || reduceMotion) {
      return;
    }
    clearDwellTimer();
    dwellTimer.current = window.setTimeout(() => {
      dwellTimer.current = null;
      setExpanded(true);
      dwellSlot.onDwell(dwellSlot.index, true);
    }, DWELL_MS);
  };

  const collapse = () => {
    clearDwellTimer();
    if (dwellSlot) {
      dwellSlot.onDwell(dwellSlot.index, false);
    }
    setExpanded(false);
  };

  const titleFallback = (
    <p className="line-clamp-2 font-display text-sm font-semibold leading-snug text-ink">
      {item.title}
    </p>
  );

  const notify = useToastStore((s) => s.pushToast);
  const watchlistEntry = {
    id: item.id,
    mediaType: item.mediaType,
    title: item.title,
    overview: item.overview,
    posterPath: item.posterPath,
    backdropPath: item.backdropPath,
    voteAverage: item.voteAverage,
    releaseYear: item.releaseYear,
  };

  const saveTitle = () => {
    toggleWatchlist(watchlistEntry);
    notify({ title: inWatchlist ? "Removed from My List" : "Saved to My List" });
  };

  return (
    <article className={`relative ${className}`} style={{ zIndex: expanded ? 40 : hovered || focused ? 20 : 1 }}>
      <motion.div
        className="group relative"
        onHoverStart={() => {
          if (!hoverPointer) return;
          setHovered(true);
          preloadDetails();
          startDwell();
        }}
        onHoverEnd={() => {
          setHovered(false);
          collapse();
        }}
        onFocus={() => {
          setFocused(true);
          preloadDetails();
        }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setFocused(false);
          }
        }}
        whileHover={
          hoverPointer
            ? expanded
              ? {
                  y: -6,
                  scale: 1.24,
                  transition: { duration: 0.42, ease: EXPAND_EASE },
                }
              : {
                  y: -4,
                  scale: 1.03,
                  transition: SPRING_CARD,
                }
            : undefined
        }
        whileTap={{
          scale: expanded ? 1.13 : 0.97,
          transition: SPRING_SNAPPY,
        }}
        transition={{ duration: 0.28, ease: EXPO_OUT }}
      >
        <button
          data-action="tile"
          type="button"
          onClick={() => openDetail({ id: item.id, mediaType: item.mediaType })}
          onPointerDown={preloadDetails}
          aria-label={`Open details for ${item.title}`}
          className="material-card hairline-hover relative block w-full overflow-hidden rounded-card"
        >
          {item.posterPath ? (
            <TmdbImage
              path={item.posterPath}
              size={posterSize}
              alt=""
              width={500}
              height={750}
              className="touch-no-hover aspect-[2/3] w-full object-cover"
            />
          ) : (
            <div className="grid aspect-[2/3] w-full place-items-center bg-surface-2 p-3 text-center">
              <span className="font-display text-sm leading-snug text-ink-dim">
                {item.title}
              </span>
            </div>
          )}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-card ring-1 ring-inset ring-white/[0.06]"
          />
          {continueEntry?.finished && (
            <span className="absolute left-2 top-2 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur-sm">
              Finished
            </span>
          )}
          {continueFraction !== null && !continueEntry?.finished && (
            <span
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-1 bg-black/55"
            >
              <span
                className="block h-full bg-white"
                style={{ width: `${Math.round(continueFraction * 100)}%` }}
              />
            </span>
          )}
        </button>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 flex items-end gap-2 rounded-b-card bg-gradient-to-t from-[#0d0d0c]/95 via-[#0d0d0c]/40 to-transparent p-2 pt-10 [@media(hover:hover)]:hidden">
          <motion.button
            data-action="play"
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() => navigate(watchPath, { state: { from: pathname + search } })}
            title={playLabel} aria-label={playLabel}
            className="pointer-events-auto grid size-11 place-items-center rounded-full bg-white text-black transition-colors duration-250 ease-in-out hover:bg-white/80"
          >
            <FilmActionIcon action="play" size={17} className="translate-x-[1px]" />
          </motion.button>
          <motion.button
            data-action="save"
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={saveTitle}
            title={inWatchlist ? "Remove from My List" : "Save to My List"}
            aria-pressed={inWatchlist}
            aria-label={
              inWatchlist
                ? `Remove ${item.title} from watchlist`
                : `Add ${item.title} to watchlist`
            }
            className="pointer-events-auto grid size-11 place-items-center rounded-full border-2 border-white/50 bg-white/10 text-ink transition-colors duration-250 ease-in-out hover:border-white"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={inWatchlist ? "in" : "out"}
                variants={watchlistPop}
                initial="initial"
                animate="animate"
                exit="exit"
                className="grid place-items-center"
              >
                {inWatchlist ? (
                  <FilmActionIcon action="saved" size={18} />
                ) : (
                  <FilmActionIcon action="save" size={18} />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </div>

        <motion.div
          variants={{
            rest: { opacity: 0, y: 4 },
            open: {
              opacity: 1,
              y: 0,
              transition: {
                y: { duration: 0.24, ease: EXPO_OUT },
                opacity: { duration: 0.2, ease: EXPO_OUT },
              },
            },
          }}
          initial="rest"
          animate={panelOpen ? "open" : "rest"}
          className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between overflow-hidden rounded-card bg-gradient-to-t from-[#0d0d0c]/95 via-[#0d0d0c]/55 to-black/20 p-3 [@media(hover:none)]:hidden"
        >
          <div className="flex justify-end">
            <motion.button
              data-action="icon"
              type="button"
              whileTap={{ scale: 0.94 }}
              transition={SPRING_SNAPPY}
              onClick={() => openDetail({ id: item.id, mediaType: item.mediaType })}
              aria-label={`Details for ${item.title}`}
              className="pointer-events-none grid size-8 max-lg:size-11 place-items-center rounded-full border border-white/25 bg-black/55 text-white/85 backdrop-blur-sm transition-colors duration-250 hover:border-white hover:text-white group-hover:pointer-events-auto group-focus-within:pointer-events-auto [@media(pointer:coarse)]:size-11"
            >
              <FilmActionIcon action="details" size={14} />
            </motion.button>
          </div>

          <motion.div
            variants={panelStagger}
            initial="rest"
            animate={panelOpen ? "open" : "rest"}
            className="flex min-h-0 flex-col"
          >
            <motion.div variants={panelChild}>
              {logo ? (
                <TmdbImage
                  path={logo.filePath}
                  size="w500"
                  alt={item.title}
                  transparent
                  fallback={titleFallback}
                  className="max-h-9 w-auto max-w-full object-contain object-left drop-shadow-[0_2px_10px_rgba(7,8,10,0.7)]"
                />
              ) : (
                titleFallback
              )}
            </motion.div>
            <motion.p
              variants={panelChild}
              className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs"
            >
              <span className="flex items-center gap-1 font-semibold text-emerald">
                <Star size={11} className="fill-current" aria-hidden="true" />
                {item.voteAverage.toFixed(1)}
              </span>
              {metaParts.length > 0 && (
                <span className="line-clamp-1 text-ink-dim">
                  {metaParts.join(" · ")}
                </span>
              )}
            </motion.p>
            {expanded && item.overview && (
              <motion.p
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, ease: EXPO_OUT }}
                className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-white/80"
              >
                {item.overview}
              </motion.p>
            )}
            <motion.div
              variants={panelChild}
              className="pointer-events-none mt-2.5 flex items-center gap-2 group-hover:pointer-events-auto group-focus-within:pointer-events-auto"
            >
              <motion.button
                data-action="play"
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={() => navigate(watchPath, { state: { from: pathname + search } })}
                className="grid size-9 max-lg:size-11 place-items-center rounded-full bg-white text-black transition-colors duration-250 ease-in-out hover:bg-white/80 [@media(pointer:coarse)]:size-11"
                title={playLabel} aria-label={playLabel}
              >
                <FilmActionIcon action="play" size={16} className="translate-x-[1px]" />
              </motion.button>
              <motion.button
                data-action="save"
                type="button"
                whileTap={{ scale: 0.94 }}
                transition={SPRING_SNAPPY}
                onClick={saveTitle}
                title={inWatchlist ? "Remove from My List" : "Save to My List"}
                aria-pressed={inWatchlist}
                className="grid size-9 max-lg:size-11 place-items-center rounded-full border-2 border-white/50 bg-white/10 text-ink transition-colors duration-250 ease-in-out hover:border-white [@media(pointer:coarse)]:size-11"
                aria-label={
                  inWatchlist
                    ? `Remove ${item.title} from watchlist`
                    : `Add ${item.title} to watchlist`
                }
              >
                <AnimatePresence mode="wait" initial={false}>
                  <motion.span
                    key={inWatchlist ? "in" : "out"}
                    variants={watchlistPop}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="grid place-items-center"
                  >
                    {inWatchlist ? (
                      <FilmActionIcon action="saved" size={16} />
                    ) : (
                      <FilmActionIcon action="save" size={16} />
                    )}
                  </motion.span>
                </AnimatePresence>
              </motion.button>
            </motion.div>
          </motion.div>
        </motion.div>
      </motion.div>
      {caption && (
        <button
          type="button"
          tabIndex={-1}
          onClick={() => openDetail({ id: item.id, mediaType: item.mediaType })}
          aria-label={`View ${item.title}`}
          className="mt-2.5 flex w-full items-center gap-2 rounded-md text-left"
        >
          {rank && <span className="font-display text-[32px] font-bold leading-none tracking-[-.07em] text-white/75">{rank}</span>}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold leading-5 text-ink" title={item.title}>{item.title}</span>
            <span className="mt-0.5 flex items-center gap-2 text-xs text-ink-dim">
              {item.releaseYear ?? (item.mediaType === "movie" ? "Movie" : "Series")}
              {item.voteAverage > 0 && <span className="inline-flex items-center gap-1 font-semibold text-emerald"><Star size={11} className="fill-current" aria-hidden="true" />{item.voteAverage.toFixed(1)}</span>}
            </span>
          </span>
        </button>
      )}
    </article>
  );
}

export const MediaCard = memo(MediaCardComponent);

export default MediaCard;
