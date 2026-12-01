import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Variants } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Info,
  Pause,
  Play,
  Plus,
  Star,
} from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "react-router-dom";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
  SPRING_STAGE,
} from "../../services/motion";
import { fetchMediaDetails, tmdbImageUrl } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaDetails, MediaItem } from "../../types/media";
import { buildWatchPath } from "../shared/MediaCard";
import { standardQueryOptions } from "../shared/MediaRow";
import TmdbImage from "../shared/TmdbImage";
import { useAverageColor } from "../watch/useAverageColor";

const ROTATE_MS = 9000;
const HERO_HEIGHT = "h-[440px] lg:h-[420px]";

const heroStage: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055, delayChildren: 0.02 } },
};

const spotlightReveal: Variants = {
  hidden: { opacity: 0, y: 14, scale: 0.992 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.48, ease: EXPO_OUT },
  },
};

const sideReveal: Variants = {
  hidden: { opacity: 0, x: 10 },
  show: { opacity: 1, x: 0, transition: { duration: 0.42, ease: EXPO_OUT } },
};

const contentStagger: Variants = {
  hidden: { opacity: 0, x: -10 },
  show: {
    opacity: 1,
    x: 0,
    transition: {
      duration: 0.38,
      ease: EXPO_OUT,
      staggerChildren: 0.05,
      delayChildren: 0.06,
    },
  },
};

const contentRise: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.36, ease: EXPO_OUT } },
};

const TOUCH_QUERY = window.matchMedia("(hover: none) and (pointer: coarse)");

function subscribeTouch(onChange: () => void) {
  TOUCH_QUERY.addEventListener("change", onChange);
  return () => TOUCH_QUERY.removeEventListener("change", onChange);
}

function useTouchPointer(): boolean {
  return useSyncExternalStore(
    subscribeTouch,
    () => TOUCH_QUERY.matches,
  );
}

function useTitleDetails(item: MediaItem) {
  return useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    ...standardQueryOptions,
  });
}

function formatRuntime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remaining = minutes % 60;
  if (hours === 0) return `${remaining}m`;
  if (remaining === 0) return `${hours}h`;
  return `${hours}h ${remaining}m`;
}

function CTag({ item }: { item: MediaItem }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium uppercase tracking-wider text-white/85 backdrop-blur-sm">
      <span className="font-display font-bold text-white">C</span>
      {item.mediaType === "movie" ? "Film" : "Series"}
    </span>
  );
}

function SpotlightContent({ item }: { item: MediaItem }) {
  const navigate = useNavigate();
  const openDetail = useUIStore((state) => state.openDetail);
  const inWatchlist = useAppStore((state) =>
    state.isInWatchlist(item.id, item.mediaType),
  );
  const toggleWatchlist = useAppStore((state) => state.toggleWatchlist);
  const details: MediaDetails | undefined = useTitleDetails(item).data;
  const logo = details?.titleLogos[0];

  const lengthPart =
    item.mediaType === "movie"
      ? details && details.runtime !== null
        ? formatRuntime(details.runtime)
        : null
      : details && details.numberOfSeasons > 0
        ? `${details.numberOfSeasons} Season${details.numberOfSeasons === 1 ? "" : "s"}`
        : null;
  const genrePart = details
    ? details.genres.slice(0, 2).map((genre) => genre.name).join(", ")
    : null;
  const metaParts = [
    item.releaseYear !== null ? String(item.releaseYear) : null,
    lengthPart,
    genrePart || null,
  ].filter((part): part is string => part !== null);

  const displayTitle = details ? details.title : item.title;
  const titleHeading = (
    <h2 className="line-clamp-2 font-display text-3xl font-extrabold leading-tight tracking-tight text-ink drop-shadow-[0_4px_24px_rgba(7,8,10,0.75)] sm:text-4xl">
      {displayTitle}
    </h2>
  );

  return (
    <motion.div
      className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-end"
      variants={contentStagger}
      initial="hidden"
      animate="show"
      exit={{ opacity: 0, x: 8, transition: { duration: 0.18, ease: EXPO_IN } }}
    >
      <div className="pointer-events-auto max-w-xl p-5 pb-6 sm:p-7 sm:pb-7">
        <motion.div variants={contentRise}>
          <CTag item={item} />
        </motion.div>
        <motion.div
          variants={contentRise}
          className="mt-3 flex min-h-[60px] items-end"
        >
          {logo ? (
            <TmdbImage
              path={logo.filePath}
              size="w500"
              alt={displayTitle}
              transparent
              fallback={titleHeading}
              className="max-h-[68px] w-auto max-w-[380px] object-contain drop-shadow-[0_4px_24px_rgba(7,8,10,0.75)] max-lg:max-w-full"
            />
          ) : (
            titleHeading
          )}
        </motion.div>
        <motion.div
          variants={contentRise}
          className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm sm:text-[15px]"
        >
          {item.voteAverage > 0 && (
            <span className="flex items-center gap-1 font-semibold text-emerald">
              <Star size={13} className="fill-current" aria-hidden="true" />
              {item.voteAverage.toFixed(1)}
            </span>
          )}
          {metaParts.map((part) => (
            <span key={part} className="text-white/85">
              {part}
            </span>
          ))}
        </motion.div>
        <motion.p
          variants={contentRise}
          className="mt-3 line-clamp-2 max-w-lg text-sm leading-relaxed text-white/80 sm:line-clamp-3"
        >
          {item.overview}
        </motion.p>
        <motion.div
          variants={contentRise}
          className="mt-5 flex flex-wrap items-center gap-3"
        >
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() => navigate(buildWatchPath(item.mediaType, item.id))}
            aria-label={`Play ${displayTitle}`}
            className="inline-flex h-11 items-center gap-2 rounded-lg bg-white px-6 text-sm font-bold text-black transition-colors duration-250 ease-in-out hover:bg-white/80"
          >
            <Play size={16} className="fill-current" aria-hidden="true" />
            Play
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() =>
              openDetail({ id: item.id, mediaType: item.mediaType })
            }
            aria-label={`More info about ${displayTitle}`}
            className="inline-flex h-11 items-center gap-2 rounded-lg border border-white/15 bg-white/12 px-5 text-sm font-semibold text-white backdrop-blur-md transition-colors duration-250 ease-in-out hover:bg-white/22"
          >
            <Info size={16} aria-hidden="true" />
            More Info
          </motion.button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.94 }}
            transition={SPRING_SNAPPY}
            onClick={() =>
              toggleWatchlist({
                id: item.id,
                mediaType: item.mediaType,
                title: item.title,
                overview: item.overview,
                posterPath: item.posterPath,
                backdropPath: item.backdropPath,
                voteAverage: item.voteAverage,
                releaseYear: item.releaseYear,
              })
            }
            aria-label={
              inWatchlist
                ? `Remove ${displayTitle} from watchlist`
                : `Add ${displayTitle} to watchlist`
            }
            className="grid size-11 place-items-center rounded-full border-2 border-white/50 bg-white/10 text-ink backdrop-blur-md transition-colors duration-250 ease-in-out hover:border-white hover:bg-white/15"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={inWatchlist ? "in" : "out"}
                initial={{ scale: 0.6, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.6, opacity: 0 }}
                transition={{ duration: 0.16 }}
                className="grid place-items-center"
              >
                {inWatchlist ? (
                  <Check size={18} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>
        </motion.div>
      </div>
    </motion.div>
  );
}

function SpotlightCard({
  spots,
  index,
  paused,
  hovered,
  onHoverChange,
  onTogglePause,
  onSelect,
}: {
  spots: MediaItem[];
  index: number;
  paused: boolean;
  hovered: boolean;
  onHoverChange: (next: boolean) => void;
  onTogglePause: () => void;
  onSelect: (index: number) => void;
}) {
  const active = spots[index];
  const itemKey = `${active.mediaType}-${active.id}`;
  const touchPointer = useTouchPointer();
  const reduceMotion = useReducedMotion();
  const rotationStopped = paused || hovered || Boolean(reduceMotion);
  const rotate = (direction: 1 | -1) =>
    onSelect((index + direction + spots.length) % spots.length);

  return (
    <motion.div
      variants={spotlightReveal}
      drag={touchPointer ? "x" : false}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.18}
      onDragEnd={(_, info) => {
        if (info.offset.x < -60) {
          rotate(1);
        } else if (info.offset.x > 60) {
          rotate(-1);
        }
      }}
      onMouseEnter={() => onHoverChange(true)}
      onMouseLeave={() => onHoverChange(false)}
      className={`material-card hairline-hover relative ${HERO_HEIGHT} overflow-hidden rounded-hero md:col-span-8`}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={itemKey}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.65, ease: EXPO_OUT }}
        >
          {active.backdropPath ? (
            <TmdbImage
              path={active.backdropPath}
              size="w1280"
              alt=""
              width={1280}
              height={720}
              fetchPriority="high"
              className={`kenburns h-full w-full object-cover ${
                paused || hovered ? "kenburns-paused" : ""
              }`}
            />
          ) : active.posterPath ? (
            <TmdbImage
              path={active.posterPath}
              size="w780"
              alt=""
              width={780}
              height={1170}
              fetchPriority="high"
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-surface-2" />
          )}
        </motion.div>
      </AnimatePresence>
      <div aria-hidden="true" className="cinema-scrim absolute inset-0" />
      <div aria-hidden="true" className="cinema-scrim-bottom absolute inset-0" />
      <AnimatePresence initial={false}>
        <SpotlightContent key={itemKey} item={active} />
      </AnimatePresence>
      {spots.length > 1 && (
        <div
          className={`absolute right-4 top-4 z-20 flex items-center gap-1.5 ${
            touchPointer ? "" : "xl:bottom-5 xl:right-5 xl:top-auto"
          }`}
        >
          <button
            type="button"
            onClick={() => rotate(-1)}
            aria-label="Previous spotlight title"
            className="grid size-8 max-lg:size-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white/85 backdrop-blur-md transition-colors duration-250 hover:border-white/35 hover:text-white [@media(pointer:coarse)]:size-11"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onTogglePause}
            aria-pressed={paused}
            aria-label={
              paused ? "Resume spotlight rotation" : "Pause spotlight rotation"
            }
            className="grid size-8 max-lg:size-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white/85 backdrop-blur-md transition-colors duration-250 hover:border-white/35 hover:text-white [@media(pointer:coarse)]:size-11"
          >
            {paused ? (
              <Play size={13} className="translate-x-[0.5px] fill-current" aria-hidden="true" />
            ) : (
              <Pause size={13} className="fill-current" aria-hidden="true" />
            )}
          </button>
          <div className="flex items-center rounded-full border border-white/15 bg-black/45 px-2 backdrop-blur-md">
            {spots.map((spot, i) => {
              const activeDot = i === index;
              return (
                <button
                  key={`${spot.mediaType}-${spot.id}`}
                  type="button"
                  onClick={() => onSelect(i)}
                  aria-label={`Show ${spot.title}`}
                  aria-current={activeDot}
                  className="grid h-8 max-lg:h-11 px-1 place-items-center [@media(pointer:coarse)]:h-11"
                >
                  <span
                    aria-hidden="true"
                    className={`relative block h-1.5 overflow-hidden rounded-full transition-[width,background-color] duration-250 ease-in-out ${
                      activeDot
                        ? "w-6 bg-white/35"
                        : "w-1.5 bg-white/40 hover:bg-white/75"
                    }`}
                  >
                    {activeDot && (
                      <motion.span
                        key={`${itemKey}-${rotationStopped ? "stopped" : "live"}`}
                        className="absolute inset-0 block origin-left rounded-full bg-white"
                        initial={{ scaleX: rotationStopped ? 1 : 0 }}
                        animate={{ scaleX: 1 }}
                        transition={
                          rotationStopped
                            ? { duration: 0 }
                            : { duration: ROTATE_MS / 1000, ease: "linear" }
                        }
                      />
                    )}
                  </span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => rotate(1)}
            aria-label="Next spotlight title"
            className="grid size-8 max-lg:size-11 place-items-center rounded-full border border-white/15 bg-black/45 text-white/85 backdrop-blur-md transition-colors duration-250 hover:border-white/35 hover:text-white [@media(pointer:coarse)]:size-11"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </motion.div>
  );
}

function HeroSideCard({ item }: { item: MediaItem }) {
  const navigate = useNavigate();
  const openDetail = useUIStore((state) => state.openDetail);
  const details: MediaDetails | undefined = useTitleDetails(item).data;
  const genreLine = details
    ? details.genres.slice(0, 2).map((genre) => genre.name).join(" · ")
    : item.mediaType === "movie"
      ? "Film"
      : "Series";

  return (
    <motion.article
      variants={sideReveal}
      whileHover={{ y: -3, transition: SPRING_CARD }}
      className="material-card hairline-hover group relative flex h-[190px] w-[82%] shrink-0 snap-start overflow-hidden rounded-hero sm:w-auto md:h-full"
    >
      {item.backdropPath ? (
        <TmdbImage
          path={item.backdropPath}
          size="w780"
          alt=""
          width={780}
          height={439}
          className="touch-no-hover absolute inset-0 h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.03]"
        />
      ) : item.posterPath ? (
        <TmdbImage
          path={item.posterPath}
          size="w500"
          alt=""
          width={500}
          height={750}
          className="touch-no-hover absolute inset-0 h-full w-full object-cover transition-transform duration-350 ease-[cubic-bezier(0.4,0,0.2,1)] group-hover:scale-[1.03]"
        />
      ) : (
        <div className="absolute inset-0 bg-surface-2" />
      )}
      <div
        aria-hidden="true"
        className="cinema-scrim-bottom absolute inset-0"
      />
      <button
        type="button"
        onClick={() => openDetail({ id: item.id, mediaType: item.mediaType })}
        aria-label={`Open details for ${item.title}`}
        className="absolute inset-0 z-10 text-left focus-visible:outline-offset-[-2px]"
      />
      <div className="pointer-events-none relative z-10 mt-auto w-full p-4 pr-14">
        <p className="line-clamp-1 font-display text-base font-bold leading-snug text-ink drop-shadow-[0_2px_10px_rgba(7,8,10,0.7)]">
          {item.title}
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs">
          {item.voteAverage > 0 && (
            <span className="flex items-center gap-1 font-semibold text-emerald">
              <Star size={11} className="fill-current" aria-hidden="true" />
              {item.voteAverage.toFixed(1)}
            </span>
          )}
          {item.releaseYear !== null && (
            <span className="text-white/80">{item.releaseYear}</span>
          )}
          <span className="text-ink-dim">{genreLine}</span>
        </p>
      </div>
      <motion.button
        type="button"
        whileTap={{ scale: 0.94 }}
        transition={SPRING_SNAPPY}
        onClick={() => navigate(buildWatchPath(item.mediaType, item.id))}
        aria-label={`Play ${item.title}`}
        className="absolute bottom-3.5 right-3.5 z-20 grid size-9 max-lg:size-11 place-items-center rounded-full border border-white/35 bg-black/55 text-white opacity-0 backdrop-blur-sm transition duration-250 hover:border-white hover:bg-white hover:text-black group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100 [@media(pointer:coarse)]:size-11 [@media(pointer:coarse)]:opacity-100"
      >
        <Play size={15} className="translate-x-[1px] fill-current" aria-hidden="true" />
      </motion.button>
    </motion.article>
  );
}

function BentoSkeleton() {
  return (
    <div className="grid gap-4 md:grid-cols-12" aria-hidden="true">
      <div className={`shimmer ${HERO_HEIGHT} rounded-hero md:col-span-8`} />
      <div className="flex flex-col gap-3 md:col-span-4 md:h-[440px] lg:h-[420px]">
        <div className="shimmer h-5 w-40 rounded-md" />
        <div className="grid gap-3 sm:grid-cols-2 md:flex-1 md:grid-cols-1 md:grid-rows-2">
          <div className="shimmer h-[190px] rounded-hero md:h-full" />
          <div className="shimmer h-[190px] rounded-hero md:h-full" />
        </div>
      </div>
    </div>
  );
}

interface BentoHeroProps {
  items: MediaItem[];
  loading: boolean;
  error: string | null;
}

export function BentoHero({ items, loading, error }: BentoHeroProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const reduceMotion = useReducedMotion();
  const spots = items.slice(0, 3);
  const sides = items.slice(3, 5);
  const activeIndex = spots.length === 0 ? 0 : index % spots.length;

  const spillColor = useAverageColor(
    spots[activeIndex]?.backdropPath
      ? tmdbImageUrl(spots[activeIndex].backdropPath, "w500")
      : null,
  );

  useEffect(() => {
    if (spots.length < 2 || paused || hovered || reduceMotion) {
      return;
    }
    const timer = window.setInterval(
      () => setIndex((i) => (i + 1) % spots.length),
      ROTATE_MS,
    );
    return () => window.clearInterval(timer);
  }, [activeIndex, spots.length, paused, hovered, reduceMotion]);

  if (error) {
    return (
      <div
        className={`material-card grid ${HERO_HEIGHT} place-items-center rounded-hero px-6 text-center`}
      >
        <p className="max-w-md text-sm leading-relaxed text-ink-dim">
          Could not load the spotlight. {error} Check your connection and
          reload the page.
        </p>
      </div>
    );
  }

  if (loading) {
    return <BentoSkeleton />;
  }

  if (spots.length === 0) {
    return null;
  }

  return (
    <div className="relative">
      <AnimatePresence initial={false}>
        {spillColor && (
          <motion.div
            key={spillColor}
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-[-6%] top-[-48px] h-[420px] blur-[110px] max-lg:blur-[72px]"
            style={{
              background: `radial-gradient(ellipse 50% 45% at 50% 40%, ${spillColor}, transparent)`,
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.16 }}
            exit={{ opacity: 0, transition: { duration: 0.36, ease: EXPO_IN } }}
            transition={{ duration: 0.75, ease: EXPO_OUT }}
          />
        )}
      </AnimatePresence>
      <motion.div
        variants={heroStage}
        initial="hidden"
        animate="show"
        transition={SPRING_STAGE}
        className="relative grid gap-4 md:grid-cols-12"
      >
        <SpotlightCard
          spots={spots}
          index={activeIndex}
          paused={paused}
          hovered={hovered}
          onHoverChange={setHovered}
          onTogglePause={() => setPaused((p) => !p)}
          onSelect={setIndex}
        />
        {sides.length > 0 && (
          <div className="flex flex-col gap-3 md:col-span-4 md:h-[440px] lg:h-[420px]">
            <p className="font-display text-sm font-semibold text-ink-dim">
              Up Next in Spotlight
            </p>
            <div className="flex snap-x gap-3 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:grid sm:grid-cols-2 sm:overflow-visible sm:pb-0 md:min-h-0 md:flex-1 md:grid-cols-1 md:grid-rows-2">
              {sides.map((item) => (
                <HeroSideCard key={`${item.mediaType}-${item.id}`} item={item} />
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
}

export default BentoHero;
