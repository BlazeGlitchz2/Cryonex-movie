import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, Clock, Play, Plus } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { Link } from "react-router-dom";

import { fetchMediaDetails, tmdbImageUrl } from "../../services/tmdb";
import { formatPlaybackTime, formatTimeLeft, RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { readUIStyle } from "../../store/cinema";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { buildWatchPath, standardQueryOptions } from "../shared/catalogueUtils";
import { TitleArt } from "../shared/TitleArt";
import TmdbImage from "../shared/TmdbImage";
import { useAverageColor } from "../watch/useAverageColor";
import { formatRuntime, lineup, titleKey } from "./tonight";
import "./discovery.css";

const PHONE = window.matchMedia("(max-width: 620px)");
function subscribePhone(listener: () => void) {
  PHONE.addEventListener("change", listener);
  return () => PHONE.removeEventListener("change", listener);
}

function FinishTime({ seconds }: { seconds: number }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const update = () => { if (!document.hidden) setNow(Date.now()); };
    const timer = window.setInterval(update, 60_000);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const end = new Date(now + seconds * 1000);
  return <span className="film-finish"><Clock size={15} aria-hidden />
    Ends around {end.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
  </span>;
}

function Feature({ item, reason, editorial }: { item: MediaItem; reason: string; editorial: boolean }) {
  const open = useUIStore((s) => s.openDetail);
  const saved = useAppStore((s) => s.isInWatchlist(item.id, item.mediaType));
  const toggle = useAppStore((s) => s.toggleWatchlist);
  const entry = useAppStore((s) => s.continueWatching.find((e) => titleKey(item) === titleKey(e)));
  const toast = useToastStore((s) => s.pushToast);
  const { data: details } = useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    ...standardQueryOptions,
  });
  const film = item.mediaType === "movie";
  const duration = details?.runtime;
  const seasons = details?.numberOfSeasons;
  const resume = !entry?.finished && (entry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  const play = entry?.finished ? "Play again" : resume ? "Resume" : "Play";
  const seconds = (resume ? entry?.durationSeconds : null) || (film && duration ? duration * 60 : 0);
  const remaining = seconds - (resume ? entry?.positionSeconds ?? 0 : 0);
  const episode = !film && entry?.season != null && entry.episode != null
    ? "S" + entry.season + " E" + entry.episode : null;
  const meta = [
    episode || (film ? "Movie" : "Series"),
    item.releaseYear,
    resume ? "Saved at " + formatPlaybackTime(entry?.positionSeconds)
      : duration && duration > 0 ? formatRuntime(duration) + (film ? "" : " / ep")
        : seasons ? seasons + (seasons === 1 ? " season" : " seasons") : null,
    resume ? formatTimeLeft(entry?.positionSeconds, seconds) : details?.genres[0]?.name,
  ].filter(Boolean);

  return (
    <div className="film-lead">
      <span className="film-credit">{reason}</span>
      <TitleArt title={item.title} details={editorial ? undefined : details} />
      <div className="film-facts">
        {item.voteAverage > 0 && <span className="film-rating" aria-label={"TMDB rating " + item.voteAverage.toFixed(1) + " out of 10"}>{item.voteAverage.toFixed(1)}<span>/10</span></span>}
        {meta.map((label) => <span key={label}>{label}</span>)}
      </div>
      {(item.overview || details?.tagline) && <p>{item.overview || details?.tagline}</p>}
      <div className="film-buttons">
        <Link state={{ from: "/" }} data-action="primary" to={buildWatchPath(item.mediaType, item.id, entry?.season, entry?.episode)}
          aria-label={play + " " + item.title + (episode ? " " + episode : "")}>
          <Play size={18} fill="currentColor" aria-hidden />{play}
        </Link>
        <button data-action="secondary" type="button" aria-pressed={saved}
          aria-label={saved ? "Remove " + item.title + " from watchlist" : "Add " + item.title + " to watchlist"}
          onClick={() => {
            const { id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear } = item;
            toggle({ id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear });
            toast({ title: saved ? "Removed from My List" : "Saved to My List" });
          }}>
          {saved ? <Check size={19} aria-hidden /> : <Plus size={19} aria-hidden />}
          {saved ? "Saved" : "My List"}
        </button>
        <button data-action="quiet" type="button" onClick={() => open({ id: item.id, mediaType: item.mediaType })}
          aria-label={"More info about " + item.title}>Details<ChevronRight size={16} aria-hidden /></button>
      </div>
      {remaining > 0 && <FinishTime seconds={remaining} />}
    </div>
  );
}

interface BentoHeroProps {
  items: MediaItem[];
  series: MediaItem[];
  films: MediaItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export function BentoHero({ items, series, films, loading, error, onRetry }: BentoHeroProps) {
  const hidden = useAppStore((s) => s.taste.hidden);
  const excluded = new Set(hidden.map(titleKey));
  const picks = lineup(items, series, films).filter(({ item }) => !excluded.has(titleKey(item)));
  const [start, setStart] = useState(0);
  const [selected, setSelected] = useState(0);
  const phone = useSyncExternalStore(subscribePhone, () => PHONE.matches);
  const style = useAppStore((s) => readUIStyle(s.cinema.uiStyle));
  const guide = style === "guide";
  const still = useAppStore((s) => s.cinema.still);
  const reduced = useReducedMotion() || still;
  const touch = useRef<{ x: number; y: number } | null>(null);
  const rail = useRef<HTMLDivElement>(null);
  const choices = picks.length ? Array.from({ length: loading ? 1 : Math.min(3, picks.length) },
    (_, i) => picks[(start + i) % picks.length]) : [];
  const current = choices[selected] ? selected : 0;
  const active = choices[current]?.item;
  const art = active?.backdropPath || active?.posterPath;
  const tint = useAverageColor(art && !phone ? tmdbImageUrl(art, "w500") : null);

  if (!active && loading) return <div className="film-stage shimmer" aria-busy aria-label="Loading featured titles" />;
  if (!active) return (
    <section className="scope-unavailable rounded-hero p-8 text-sm">
      <h1 className="font-display text-xl font-bold">Tonight’s picks are unavailable</h1>
      <p className="mt-2 text-ink-dim">{error || "There are no featured titles right now."}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button type="button" data-action="primary" onClick={onRetry}>Try again</button>
        <Link data-action="secondary" to="/my-list">Open My List</Link>
      </div>
    </section>
  );

  const select = (index: number, focus = false) => {
    const next = (index + choices.length) % choices.length;
    setSelected(next);
    const strip = rail.current;
    const button = strip?.children[next] as HTMLButtonElement | undefined;
    if (!strip || !button) return;
    if (focus) button.focus({ preventScroll: true });
    if (!guide) strip.scrollTo({ left: button.offsetLeft - (strip.clientWidth - button.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" });
  };

  return (
    <section aria-label="Tonight’s picks" aria-roledescription="carousel"
      className="film-stage" style={{ "--film-tint": tint ?? "var(--scope-ice)" } as CSSProperties}
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
        const at = Array.from(rail.current?.children ?? []).indexOf(e.target as Element);
        const base = at < 0 ? current : at;
        const to = e.key === "ArrowLeft" || (guide && at >= 0 && e.key === "ArrowUp") ? base - 1
          : e.key === "ArrowRight" || (guide && at >= 0 && e.key === "ArrowDown") ? base + 1
          : e.key === "Home" && at >= 0 ? 0 : e.key === "End" && at >= 0 ? choices.length - 1 : null;
        if (to == null) return;
        e.preventDefault();
        select(to, at >= 0);
      }}>
      <h1 className="sr-only">Tonight’s picks</h1>
      <div className="film-screen"
        onTouchStart={(e) => {
          const pt = e.touches[0];
          touch.current = e.touches.length === 1 ? { x: pt.clientX, y: pt.clientY } : null;
        }}
        onTouchEnd={(e) => {
          if (!touch.current) return;
          const pt = e.changedTouches[0];
          const dx = pt.clientX - touch.current.x;
          const dy = pt.clientY - touch.current.y;
          if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) select(current + (dx < 0 ? 1 : -1));
          touch.current = null;
        }}
        onTouchCancel={() => { touch.current = null; }}>
        <AnimatePresence initial={false}>
          <motion.div key={titleKey(active)} className="film-still" aria-hidden
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            transition={{ duration: reduced ? 0 : .24, ease: "easeInOut" }}>
            {art && <TmdbImage path={art} size={active.backdropPath && !phone ? "w1280" : "w780"}
              width={1280} height={720} fetchPriority="high" fallback={<span />} alt="" className="size-full object-cover" />}
          </motion.div>
        </AnimatePresence>
        <Feature item={active} reason={choices[current].reason} editorial={style === "journal"} />
        <span className="sr-only" aria-live="polite" aria-atomic>{active.title}. {choices[current].reason}</span>
      </div>
      {(choices.length > 1 || guide) && <div className="film-selection">
        <div className="film-selector">
          <span aria-hidden>Tonight’s picks</span>
          {picks.length > 3 && <div>
            <button type="button" data-action="icon" aria-label="Previous picks" onClick={() => {
              setStart((start - 3 + picks.length) % picks.length); select(0);
            }}><ChevronLeft size={20} aria-hidden /></button>
            <button type="button" data-action="icon" aria-label="More picks" onClick={() => {
              setStart((start + 3) % picks.length); select(0);
            }}><ChevronRight size={20} aria-hidden /></button>
          </div>}
        </div>
        <div ref={rail} role="group" aria-label="Choose a featured title" className="film-frames">
          {choices.map(({ item, reason }, i) =>
            <button key={titleKey(item)} type="button" data-action="tile" aria-pressed={current === i}
              aria-label={"Feature " + item.title + ", " + reason} title={item.title} onClick={() => select(i)}>
              <span className="film-frame-image">
                <TmdbImage path={item.backdropPath || item.posterPath} size="w342" alt=""
                  className="size-full object-cover" width={342} height={192} />
                {current === i && <Check size={20} strokeWidth={3} aria-hidden />}
              </span>
              <span className="film-label">{item.title}</span>
              {guide && <span className="film-list-meta" aria-hidden>
                {item.mediaType === "movie" ? "Movie" : "Series"}{item.releaseYear ? " · " + item.releaseYear : ""}
                {item.voteAverage > 0 ? " · " + item.voteAverage.toFixed(1) + "/10" : ""}
              </span>}
            </button>
          )}
        </div>
        {guide && <nav className="film-guide-links" aria-label="Browse the library">
          <Link to="/movies">Movies<ChevronRight size={16} aria-hidden /></Link>
          <Link to="/series">TV Shows<ChevronRight size={16} aria-hidden /></Link>
          <Link to="/anime">Anime<ChevronRight size={16} aria-hidden /></Link>
        </nav>}
      </div>}
    </section>
  );
}

export default BentoHero;
