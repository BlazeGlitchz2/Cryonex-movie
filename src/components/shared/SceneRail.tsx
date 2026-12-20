import { FilmActionIcon } from "./FilmActionIcon";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import type { MediaItem } from "../../types/media";
import { useUIStore } from "../../store/useUIStore";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import { RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { TmdbImage } from "./TmdbImage";
import { TasteActions } from "./TasteActions";
import type { Taste } from "../../store/taste";
import { buildWatchPath, withWatchPreview } from "./catalogueUtils";

interface Feedback {
  reason: string;
  onRate: (item: MediaItem, vote: keyof Taste) => void;
}

export function SceneCard({ item, rank, showArt = true, feedback, deferArt }: {
  item: MediaItem; rank?: number; showArt?: boolean; feedback?: Feedback; deferArt?: boolean;
}) {
  const location = useLocation();
  const open = useUIStore((s) => s.openDetail);
  const { id, mediaType, title, posterPath, backdropPath, voteAverage, releaseYear, overview } = item;
  const saved = useAppStore((s) => s.isInWatchlist(id, mediaType));
  const toggle = useAppStore((s) => s.toggleWatchlist);
  const toast = useToastStore((s) => s.pushToast);
  const last = useAppStore((s) => s.continueWatching.find((e) => e.id === id && e.mediaType === mediaType));
  const play = last?.finished ? "Play again" : (last?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ? "Resume" : "Play";
  return (
    <article className="scene-card">
      <button data-action="tile" type="button" className="scene-open" aria-label={`Open details for ${title}`} title={title}
        onClick={() => open({ id, mediaType })}>
        <span className="scene-shot">
          {showArt && <TmdbImage path={rank ? posterPath || backdropPath : backdropPath || posterPath}
            alt="" width={500} height={rank ? 750 : 281} size={rank ? "w342" : "w500"}
            className="size-full object-cover" deferOffscreen={deferArt} fallback={<span className="scene-blank">{title}</span>} />}
          {rank && <span className="scene-number" aria-hidden>{rank}</span>}
        </span>
        <span className="scene-caption">
          <b>{title}</b>
          {voteAverage > 0 && <span className="scene-score">
            <Star size={12} fill="currentColor" aria-hidden />{voteAverage.toFixed(1)}
          </span>}
        </span>
        <span className="scene-meta">
          {mediaType === "movie" ? "Movie" : "Series"}
          {releaseYear ? ` · ${releaseYear}` : ""}
          {last?.season != null && last.episode != null && ` · S${last.season} E${last.episode}`}
        </span>
      </button>
      {feedback && <p className="pick-reason" title={feedback.reason}>{feedback.reason}</p>}
      <div className="scene-quick">
        <Link state={{ from: location.pathname + location.search }} data-action="play" to={withWatchPreview(buildWatchPath(mediaType, id, last?.season, last?.episode), location.search)} title={play} aria-label={`${play} ${title}`}>
          <FilmActionIcon action="play" size={16} />{play}
        </Link>
        <button data-action="save" type="button" aria-pressed={saved} title={saved ? "Remove from My List" : "Save to My List"}
          aria-label={saved ? `Remove ${title} from watchlist` : `Add ${title} to watchlist`}
          onClick={() => {
            toggle({ id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear });
            toast({ title: saved ? "Removed from My List" : "Saved to My List" });
          }}>
          {saved ? <FilmActionIcon action="saved" size={19} /> : <FilmActionIcon action="save" size={19} />}
        </button>
        {feedback && <TasteActions item={item} compact onRate={feedback.onRate} />}
      </div>
    </article>
  );
}

interface Props {
  title: string;
  items: MediaItem[];
  loading: boolean;
  error: string | null;
  onRetry: () => void;
  actionTo?: string;
  children?: ReactNode;
  ranked?: boolean;
  resetKey?: string;
  feedback?: (index: number) => Feedback;
  intro?: ReactNode;
  empty?: ReactNode;
}

export function SceneRail({ title, items, loading, error, onRetry, actionTo, children, ranked, feedback, intro, empty, resetKey }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [artLimit, setArtLimit] = useState(2);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      setLeft(el.scrollLeft > 1);
      setRight(el.scrollLeft + el.clientWidth + 1 < el.scrollWidth);
      const stride = (el.children[1] as HTMLElement)?.offsetLeft - (el.children[0] as HTMLElement)?.offsetLeft;
      if (stride > 0) {
        const visible = Math.ceil((el.scrollLeft + el.clientWidth) / stride) + 2;
        setArtLimit((limit) => Math.max(limit, visible));
      }
    };
    el.scrollLeft = 0;
    // Two cards render immediately. Measure each rail before fetching overscan art.
    setArtLimit(2);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener("scroll", update);
    };
  }, [actionTo, items.length, loading, error, resetKey]);

  function step(direction: number) {
    const el = ref.current;
    if (!el) return;
    const stride = (el.children[1] as HTMLElement)?.offsetLeft - (el.children[0] as HTMLElement)?.offsetLeft;
    if (stride > 0) el.scrollBy({
      left: direction * stride * Math.max(1, Math.floor(el.clientWidth / stride)),
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  }

  return (
    <section className="scope-rail" aria-label={title}>
      <div className="scope-rail-head">
        <h2>{actionTo ? <Link to={actionTo}>{title}<ChevronRight size={18} aria-hidden /></Link> : title}</h2>
        {children}
        {!loading && !error && (left || right) && <div className="scope-step">
          <button type="button" onClick={() => step(-1)} disabled={!left} aria-label={`Scroll ${title} left`}><ChevronLeft size={19} /></button>
          <button type="button" onClick={() => step(1)} disabled={!right} aria-label={`Scroll ${title} right`}><ChevronRight size={19} /></button>
        </div>}
      </div>
      {intro}
      {!loading && !error && !items.length && empty ? empty : (error || (!loading && !items.length)) ? (
        <p role="status" className="py-4 text-sm text-ink-dim">{error || "No titles are available here right now."}{" "}
          <button type="button" data-action="quiet" onClick={onRetry}>Try again</button>
        </p>
      ) : (
        <div ref={ref} className="scope-track" aria-busy={loading} onKeyDown={(event) => {
          if (event.altKey || event.ctrlKey || event.metaKey) return;
          const target = event.target as HTMLElement;
          const card = target.closest("article");
          let sibling: Element | null | undefined;
          switch (event.key) {
            case "Home": sibling = event.currentTarget.firstElementChild; break;
            case "End": sibling = event.currentTarget.lastElementChild; break;
            case "ArrowLeft": sibling = card?.previousElementSibling; break;
            case "ArrowRight": sibling = card?.nextElementSibling; break;
            default: return;
          }
          const match = target.dataset.vote ? '[data-vote="' + target.dataset.vote + '"]'
            : target.matches("a") ? ".scene-quick a"
            : target.hasAttribute("aria-pressed") ? ".scene-quick button" : ".scene-open";
          const item = sibling?.querySelector<HTMLElement>(match);
          if (item) {
            event.preventDefault();
            item.focus({ preventScroll: true });
            item.scrollIntoView({ block: "nearest", inline: "nearest" });
          }
        }}>
          {loading ? Array.from({ length: 5 }, (_, i) => <div key={i} className="scene-card shimmer aspect-video rounded-card" />)
            : items.map((item, i) => <SceneCard key={`${item.mediaType}-${item.id}`} item={item} feedback={feedback?.(i)} showArt={i < artLimit} rank={ranked ? i + 1 : undefined} />)}
        </div>
      )}
    </section>
  );
}
