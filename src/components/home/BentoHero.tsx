import { buildWatchPath, standardQueryOptions } from "../shared/catalogueUtils";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Pause, Play, Plus, Star, Info, TrendingUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EXPO_OUT } from "../../services/motion";
import { RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { fetchMediaDetails, tmdbImageUrl } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";

import { TitleArt } from "../shared/TitleArt";
import TmdbImage from "../shared/TmdbImage";
import { useAverageColor } from "../watch/useAverageColor";

const ROTATE_MS = 9_000;
const keyFor = (item: MediaItem) => `${item.mediaType}-${item.id}`;

function formatRuntime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`].filter(Boolean).join(" ");
}

function Feature({ item, place }: { item: MediaItem; place: number }) {
  const openDetail = useUIStore((state) => state.openDetail);
  const saved = useAppStore((state) => state.isInWatchlist(item.id, item.mediaType));
  const toggle = useAppStore((state) => state.toggleWatchlist);
  const entry = useAppStore((state) =>
    state.continueWatching.find((e) => e.id === item.id && e.mediaType === item.mediaType),
  );
  const toast = useToastStore((state) => state.pushToast);
  const { data: details } = useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    ...standardQueryOptions,
  });
  const seasons = details?.numberOfSeasons;
  const duration = item.mediaType === "movie"
    ? details?.runtime && formatRuntime(details.runtime)
    : seasons && `${seasons} season${seasons === 1 ? "" : "s"}`;
  const play = entry?.finished ? "Play again" : (entry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ? "Resume" : "Play";
  const meta = [
    item.releaseYear,
    duration,
    details?.genres.slice(0, 2).map((g) => g.name).join(", "),
  ].filter(Boolean);

  return (
    <div className="feature-copy">
      <div className="feature-rank">
        <TrendingUp size={18} aria-hidden />
        <span>Trending #{place} this week</span>
        <span>{item.mediaType === "movie" ? "Movie" : "Series"}</span>
      </div>
      <TitleArt title={item.title} details={details} />
      <div className="feature-meta">
        {item.voteAverage > 0 && (
          <span className="flex items-center gap-1 font-bold text-emerald" aria-label={`TMDB rating ${item.voteAverage.toFixed(1)} out of 10`}>
            <Star size={14} className="fill-current" aria-hidden="true" />
            {item.voteAverage.toFixed(1)}
          </span>
        )}
        {meta.map((value) => <span key={value}>{value}</span>)}
      </div>
      {item.overview && <p className="line-clamp-3">{item.overview}</p>}
      <div className="feature-actions">
        <Link
          data-action="primary"
          to={buildWatchPath(item.mediaType, item.id, entry?.season, entry?.episode)}
          aria-label={`${play} ${item.title}`}
          className="scope-play"
        >
          <Play size={18} className="fill-current" aria-hidden="true" />{play}
        </Link>
        <button
          data-action="secondary"
          type="button"
          onClick={() => openDetail({ id: item.id, mediaType: item.mediaType })}
          aria-label={`More info about ${item.title}`}
          className="scope-info"
        >
          <Info size={19} aria-hidden /> More info
        </button>
        <button
          data-action="save"
          type="button"
          aria-pressed={saved}
          aria-label={saved ? `Remove ${item.title} from watchlist` : `Add ${item.title} to watchlist`}
          onClick={() => {
            const { id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear } = item;
            toggle({ id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear });
            toast({ title: saved ? "Removed from My List" : "Saved to My List" });
          }}
          className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-white/50 bg-black/25 transition-colors duration-250 hover:border-white active:scale-95"
        >
          {saved ? <Check size={20} aria-hidden="true" /> : <Plus size={20} aria-hidden="true" />}
        </button>
      </div>
    </div>
  );
}

interface BentoHeroProps {
  items: MediaItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function BentoHero({ items, loading, error, onRetry }: BentoHeroProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [onScreen, setOnScreen] = useState(true);
  const reduced = useReducedMotion();
  const obscured = useUIStore((s) => Boolean(s.detail || s.commandOpen || s.sourcesOpen));
  const stage = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const choices = items.slice(0, 5);
  const count = choices.length;
  const selected = count ? index % count : 0;
  const active = choices[selected];
  const art = active?.backdropPath || active?.posterPath;
  const tint = useAverageColor(art ? tmdbImageUrl(art, "w500") : null);
  const rotating = count > 1 && onScreen && !paused && !hovered && !focused && !reduced && !obscured;

  useEffect(() => {
    const el = stage.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting));
    observer.observe(el);
    return () => observer.disconnect();
  }, [count]);

  useEffect(() => {
    if (!rotating) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % count);
    }, ROTATE_MS);
    return () => window.clearInterval(timer);
  }, [rotating, count, selected]);

  if (loading) return <div aria-label="Loading featured titles" className="feature-stage shimmer" />;
  if (!active) return (
    <section className="scope-unavailable rounded-hero p-8 text-sm">
      <h2 className="font-display text-xl font-bold">Featured titles are unavailable</h2>
      <p className="mt-2 text-ink-dim">{error || "The catalogue has no featured titles right now."}</p>
      <button data-action="primary" className="mt-4 h-11 rounded-lg bg-accent px-6 font-bold text-canvas" onClick={onRetry}>Try again</button>
    </section>
  );

  const move = (delta: number) => setIndex((selected + delta + count) % count);

  return (
    <section
      ref={stage}
      aria-label="Featured this week"
      aria-roledescription="carousel"
      className="feature-stage"
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        const frames = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>(".feature-strip button"));
        const frame = frames.findIndex((button) => button === event.target);
        const from = frame >= 0 ? frame : selected;
        const next = (from + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
        setIndex(next);
        if (frame >= 0) frames[next]?.focus({ preventScroll: true });
      }}
      onPointerEnter={(e) => { if (e.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false); }}
      onTouchStart={(e) => {
        const pt = e.touches[0];
        touch.current = e.touches.length === 1 ? { x: pt.clientX, y: pt.clientY } : null;
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const pt = e.changedTouches[0];
        const dx = pt.clientX - touch.current.x;
        const dy = pt.clientY - touch.current.y;
        if (Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.6) move(dx < 0 ? 1 : -1);
        touch.current = null;
      }}
      onTouchCancel={() => { touch.current = null; }}
    >
      <AnimatePresence initial={false}>
        <motion.div
          key={keyFor(active)}
          className="feature-art"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0 : .65, ease: EXPO_OUT }}
          aria-hidden="true"
        >
          {art && (
            <TmdbImage
              path={art}
              size={active.backdropPath ? "w1280" : "w780"}
              alt=""
              width={active.backdropPath ? 1280 : 780}
              height={active.backdropPath ? 720 : 1170}
              fetchPriority="high"
              fallback={<span />}
              className={`size-full object-cover kenburns ${rotating ? "" : "kenburns-paused"}`}
            />
          )}
        </motion.div>
      </AnimatePresence>
      <div className="feature-shade" aria-hidden="true" style={{ backgroundColor: tint ?? undefined }} />
      <div className="feature-main">
        <div aria-live={rotating ? "off" : "polite"} aria-atomic>
          <Feature item={active} place={selected + 1} />
        </div>
      </div>
      {count > 1 && (
        <div className="feature-navigation">
          <div className="feature-controls">
            <span className="feature-counter" aria-hidden="true"><b>{String(selected + 1).padStart(2, "0")}</b> / {String(count).padStart(2, "0")}</span>
            <button type="button" onClick={() => move(-1)} aria-label="Previous spotlight title"><ChevronLeft size={19} /></button>
            {!reduced && (
              <button type="button" onClick={() => setPaused((p) => !p)} aria-label={paused ? "Resume spotlight rotation" : "Pause spotlight rotation"}>
                {paused ? <Play size={15} fill="currentColor" /> : <Pause size={15} fill="currentColor" />}
              </button>
            )}
            <button type="button" onClick={() => move(1)} aria-label="Next spotlight title"><ChevronRight size={19} /></button>
          </div>
          <div className="feature-strip" role="group" aria-label="Choose a featured title">
            {choices.map((item, i) => (
              <button
                key={keyFor(item)}
                type="button"
                aria-pressed={selected === i}
                aria-label={`Feature ${item.title}`}
                title={item.title}
                onClick={() => setIndex(i)}
              >
                <TmdbImage
                  path={item.backdropPath ?? item.posterPath}
                  size="w342"
                  width={128}
                  height={76}
                  alt=""
                  fallback={<span className="text-sm">{i + 1}</span>}
                  className="object-cover"
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default BentoHero;
