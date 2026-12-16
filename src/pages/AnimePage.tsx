import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ChoiceGroup } from "../components/shared/ChoiceGroup";
import { ThemeIcon } from "../components/shell/ThemeIcon";
import { FilmActionIcon } from "../components/shared/FilmActionIcon";
import { MediaCard } from "../components/shared/MediaCard";
import { CatalogueResults } from "../components/shared/CatalogueResults";
import { CatalogueEnd } from "../components/home/CatalogueEnd";
import { mergeCataloguePages, nextCataloguePage } from "../components/home/cataloguePages";
import { useSiteStyle } from "../components/shell/siteStyleContext";
import { TmdbImage } from "../components/shared/TmdbImage";
import { buildWatchPath, standardQueryOptions, withWatchPreview } from "../components/shared/catalogueUtils";
import { fetchAnime, fetchGenres, type CatalogueItem } from "../services/tmdb";
import { RESUME_MIN_SECONDS } from "../services/watchProgress";
import { useAppStore } from "../store/useAppStore";
import { sameTitle } from "../store/taste";
import { useUIStore } from "../store/useUIStore";
import type { MediaItem } from "../types/media";
import "./anime.css";
import "../components/home/home-catalogue.css";

const formats = [{ id: "tv", label: "Series" }, { id: "movie", label: "Films" }] as const;
const sorts = [{ id: "popular", label: "Popular" }, { id: "top", label: "Top rated" }, { id: "new", label: "Latest" }] as const;
const number = (n: number) => String(n).padStart(2, "0");

// Rank only the feature reel. Preserve the catalogue's selected sort and
// keep hidden titles searchable. Shrink tiny vote samples toward neutral.
function reel(items: CatalogueItem[], hidden: MediaItem[]) {
  const scored = items.flatMap((item) => {
    if (!item.backdropPath || hidden.some((h) => sameTitle(h, item))) return [];
    const votes = Math.max(0, item.voteCount ?? 0);
    const quality = (item.voteAverage * votes + 6 * 100) / (votes + 100);
    const era = item.releaseYear ? Math.floor(item.releaseYear / 10) : null;
    return [{ item, era, quality }];
  });
  const chosen: MediaItem[] = [];
  const eras = new Set<number | null>();
  const genres = new Set<number>();
  const score = ({ item, era, quality }: typeof scored[number]) => quality
    + (eras.has(era) ? 0 : .65)
    + (item.genreIds.some((g) => g !== 16 && !genres.has(g)) ? .6 : 0);
  while (chosen.length < 5 && scored.length) {
    scored.sort((a, b) => score(b) - score(a));
    const { item, era } = scored.shift()!;
    chosen.push(item);
    eras.add(era);
    item.genreIds.forEach((genre) => genres.add(genre));
  }
  return chosen;
}

function AnimeFeature({ items }: { items: MediaItem[] }) {
  const location = useLocation();
  const [index, setIndex] = useState(0);
  const open = useUIStore((s) => s.openDetail);
  const hidden = useAppStore((s) => s.taste.hidden);
  const picks = reel(items, hidden);
  const current = index < picks.length ? index : 0;
  const item = picks[current];
  const saved = useAppStore((s) => !!item && s.isInWatchlist(item.id, item.mediaType));
  const toggle = useAppStore((s) => s.toggleWatchlist);
  const entry = useAppStore((s) => item && s.continueWatching.find((t) => t.mediaType === item.mediaType && t.id === item.id));
  if (!item) return null;
  const { title, id, mediaType, overview, posterPath, backdropPath, voteAverage, releaseYear } = item;
  const play = entry?.finished ? "Play again" : (entry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS ? "Resume" : "Play";
  const step = (delta: number) => setIndex((current + delta + picks.length) % picks.length);

  return (
    <section aria-label="Featured anime" aria-roledescription="carousel" className="anime-hero"
      onKeyDown={(e) => {
        if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || picks.length < 2) return;
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          step(e.key === "ArrowLeft" ? -1 : 1);
        }
      }}>
      <TmdbImage path={backdropPath} alt="" width={1280} height={720} size="w1280"
        fetchPriority="high" className="anime-backdrop" fallback={<span />} />
      <div className="anime-copy">
        <span className="anime-mark"><span lang="ja">アニメ</span> {mediaType === "tv" ? "Series" : "Film"}</span>
        <h2 aria-live="polite" className={title.length > 24 ? "anime-long" : ""}>{title}</h2>
        <div className="anime-meta">
          {releaseYear && <span>{releaseYear}</span>}
          {voteAverage > 0 && <span aria-label={"TMDB rating " + voteAverage.toFixed(1) + " out of 10"}>{voteAverage.toFixed(1)} / 10</span>}
          {entry?.season != null && entry.episode != null && <span>S{entry.season} E{entry.episode}</span>}
        </div>
        {overview && <p>{overview}</p>}
        <div className="anime-actions">
          <Link to={withWatchPreview(buildWatchPath(mediaType, id, entry?.season, entry?.episode), location.search)}
            state={{ from: location.pathname + location.search }} data-action="primary" aria-label={play + " " + title}>
            <FilmActionIcon action="play" size={18} />{play}
          </Link>
          <button type="button" data-action="choice" aria-pressed={saved}
            aria-label={saved ? "Remove " + title + " from watchlist" : "Add " + title + " to watchlist"}
            onClick={() => toggle({ id, mediaType, title, overview, posterPath, backdropPath, voteAverage, releaseYear })}>
            <FilmActionIcon action={saved ? "saved" : "save"} size={18} />{saved ? "Saved" : "My List"}
          </button>
          <button type="button" data-action="quiet" onClick={() => open({ id, mediaType })}>Details<ChevronRight size={17} aria-hidden /></button>
        </div>
      </div>
      {picks.length > 1 && <div className="anime-pagination">
        <button type="button" data-action="quiet" onClick={() => step(-1)} aria-label="Previous featured anime"><ChevronLeft aria-hidden /></button>
        <b>{number(current + 1)} / {number(picks.length)}</b>
        <button type="button" data-action="quiet" onClick={() => step(1)} aria-label="Next featured anime"><ChevronRight aria-hidden /></button>
      </div>}
      <svg className="anime-swipe" viewBox="0 0 1600 60" preserveAspectRatio="none" aria-hidden>
        <path d="M0 5L1600 55V60H0Z" fill="var(--anime-ink)" />
        <path d="M0 3l264 6-108-1 633 18-97-1 604 20-51-1 355 11-163-3 111 4-604-17 34 2-730-24 88 1-267-10 149 3Z" fill="currentColor" />
      </svg>
    </section>
  );
}

export default function AnimePage() {
  const [params, setParams] = useSearchParams();
  const style = useSiteStyle();
  const heading = useRef<HTMLHeadingElement>(null);
  const type = params.get("type") === "movie" ? "movie" : "tv";
  const pageNumber = Number(params.get("page"));
  const page = Number.isInteger(pageNumber) && pageNumber > 0 && pageNumber <= 500 ? pageNumber : 1;
  const query = (params.get("q") || "").trim().slice(0, 120);
  const sort = sorts.find((s) => s.id === params.get("sort"))?.id ?? "popular";
  const genres = useQuery({ queryKey: ["genres", type], queryFn: () => fetchGenres(type), ...standardQueryOptions });
  const options = genres.data?.filter((g) => g.id !== 16);
  const genre = options?.find((g) => String(g.id) === params.get("genre"));
  const waiting = params.has("genre") && genres.isPending;
  const feed = useInfiniteQuery({
    queryKey: ["anime-feed", type, page, query, sort, genre?.id],
    queryFn: ({ signal, pageParam }) => fetchAnime({ mediaType: type, page: pageParam, query, sort, genre: genre?.id }, signal),
    initialPageParam: page,
    getNextPageParam: nextCataloguePage,
    enabled: !waiting, ...standardQueryOptions,
  });
  const folded = useMemo(() => mergeCataloguePages(feed.data?.pages ?? []), [feed.data]);
  const items = folded.entries;
  const first = feed.data?.pages[0];
  const total = first?.totalPages ?? page;
  const wholeResults = !query;
  const initialError = feed.isError && !feed.data;
  const loading = waiting || feed.isPending;
  const featured = !query && page === 1 && !params.has("genre") && sort === "popular";
  function change(values: Record<string, string>) {
    const next = new URLSearchParams(params);
    next.delete("page");
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setParams(next);
    if ("page" in values) {
      heading.current?.focus({ preventScroll: true });
      document.getElementById("canvas-scroll")?.scrollTo(0, 0);
    }
  }

  return (
    <div className="anime-page">
      {featured && (loading ? <div className="anime-hero shimmer" aria-busy aria-label="Loading featured anime" />
        : <AnimeFeature key={type} items={first?.items ?? []} />)}
      <section className="anime-library" aria-labelledby="anime-heading">
        <div className="anime-toolbar">
          <h1 ref={heading} tabIndex={-1} id="anime-heading">Anime</h1>
          <ChoiceGroup label="Anime format" options={formats} value={type}
            onChange={(id) => { if (type !== id) change({ type: id, genre: "" }); }} />
          <form key={query} role="search" aria-label="Anime" className="anime-search"
            onSubmit={(event) => {
              event.preventDefault();
              change({ q: String(new FormData(event.currentTarget).get("term") || "").trim() });
            }}>
            <input type="text" name="term" maxLength={120} aria-label="Search anime" placeholder="Search anime"
              enterKeyHint="search" defaultValue={query} />
            {query && <button type="button" data-action="quiet" onClick={() => change({ q: "" })} aria-label="Clear anime search"><X size={18} /></button>}
            <button type="submit" data-action="quiet" aria-label="Run anime search"><ThemeIcon role="search" size={20} /></button>
          </form>
        </div>
        <div className="anime-tools">
          {query ? <h2>Results for “{query}”</h2> : <ChoiceGroup label="Sort anime" options={sorts} value={sort} onChange={(id) => change({ sort: id })} />}
          {genres.isPending ? <span className="shimmer w-24 h-11" aria-busy aria-label="Loading genres" />
            : options?.length ? <select aria-label="Anime genre" value={genre?.id ?? ""}
              onChange={(e) => change({ genre: e.target.value })}>
              <option value="">All genres</option>
              {options.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
            </select> : <button type="button" data-action="quiet" disabled={genres.isFetching} onClick={() => void genres.refetch()}>Retry genres</button>}
        </div>
        {genres.isError && <p role="status">Genre filters couldn’t load. Showing all genres.</p>}
        {loading ? <div className="anime-grid" aria-busy aria-label="Loading anime">
          {Array.from({ length: 6 }, (_, i) => <div key={i} className="shimmer aspect-[2/3]" />)}
        </div> : initialError ? <div className="anime-status" role="alert">
          <p>Couldn’t load anime. {feed.error?.message}</p>
          <button type="button" data-action="secondary" disabled={feed.isFetching} onClick={() => void feed.refetch()}>Try again</button>
        </div> : !items.length ? <div className="anime-status" role="status">
          <p>No anime {type === "tv" ? "series" : "films"} match on this page. {page < total ? "Try the next page or change filters." : "Try another title or switch format."}</p>
          <button type="button" data-action="secondary" onClick={() => change({ type: "", q: "", sort: "", genre: "" })}>Browse all series</button>
        </div> : style === "screening" ? <div className="anime-grid">
          {items.map((item) => <MediaCard key={type + item.id} item={item} caption className="w-full min-w-0" />)}
        </div> : <CatalogueResults items={items} heading="Anime" />}
        {wholeResults && !initialError && feed.data && (feed.hasNextPage || items.length > 0) &&
          <div className="cx-catalogue-status"><CatalogueEnd
            key={`${type}:${sort}:${genre?.id ?? "all"}:${page}`}
            hasNext={feed.hasNextPage} fetching={feed.isFetchingNextPage}
            error={feed.isFetchNextPageError ? (feed.error?.message ?? "Couldn’t load more anime.") : null}
            automatic={folded.newOnLastPage > 0} pageCount={feed.data.pages.length}
            load={() => { if (feed.hasNextPage && !feed.isFetching) void feed.fetchNextPage({ cancelRefetch: false }); }}
          /></div>}
        {!wholeResults && !loading && (page > 1 || total > 1) && <nav aria-label="Anime pages" className="anime-pages">
          <button type="button" data-action="secondary" aria-label="Previous page" disabled={page === 1} onClick={() => change({ page: String(page - 1) })}><ChevronLeft size={18} />Prev</button>
          <span aria-live="polite">{page} / {total}</span>
          <button type="button" data-action="secondary" aria-label="Next page" disabled={page >= total} onClick={() => change({ page: String(page + 1) })}>Next<ChevronRight size={18} /></button>
        </nav>}
        <p className="anime-note">Japanese-language animation listed on TMDB. Availability varies by title.</p>
      </section>
    </div>
  );
}
