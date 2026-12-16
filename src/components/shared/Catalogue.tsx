import { queryErrorMessage, standardQueryOptions } from "./catalogueUtils";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowDownWideNarrow, ChevronDown, Shuffle, GalleryHorizontal, LayoutGrid, PanelsTopLeft } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useMemo, useState, type ReactNode } from "react";
import "./catalogue.css";
import {
  fetchAiringTodayTv, fetchGenres, fetchHomeCataloguePage,
  fetchPopularMovies, fetchPopularTv, fetchTopRatedMovies,
  fetchTopRatedTv, fetchUpcomingMovies,
} from "../../services/tmdb";
import { MediaGlyph } from "../shell/MediaGlyph";
import { useSiteStyle } from "../shell/siteStyleContext";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem, MediaType } from "../../types/media";
import { CatalogueResults } from "./CatalogueResults";
import { CatalogueEnd } from "../home/CatalogueEnd";
import { mergeCataloguePages, movieBrowseKey, nextCataloguePage } from "../home/cataloguePages";
import "../home/home-catalogue.css";

const collections = {
  movie: [
    { id: "all", label: "Browse all", key: "all-movies", fetch: fetchPopularMovies },
    { id: "popular", label: "Popular", key: "popular-movies", fetch: fetchPopularMovies },
    { id: "top", label: "Top rated", key: "top-rated-movies", fetch: fetchTopRatedMovies },
    { id: "upcoming", label: "Coming soon", key: "upcoming-movies", fetch: fetchUpcomingMovies },
  ],
  tv: [
    { id: "all", label: "Browse all", key: "all-series", fetch: fetchPopularTv },
    { id: "popular", label: "Popular", key: "popular-tv", fetch: fetchPopularTv },
    { id: "top", label: "Top rated", key: "top-rated-tv", fetch: fetchTopRatedTv },
    { id: "airing", label: "Airing today", key: "airing-today-tv", fetch: fetchAiringTodayTv },
  ],
};

export function PickTitle({ items }: { items: Pick<MediaItem, "id" | "mediaType">[] }) {
  const openDetail = useUIStore((s) => s.openDetail);
  const y2k = useSiteStyle() === "y2k";
  if (items.length < 2) return null;
  return (
    <button
      data-action="secondary"
      type="button"
      onClick={() => {
        const { id, mediaType } = items[Math.floor(Math.random() * items.length)];
        openDetail({ id, mediaType });
      }}
      title="Open a random title from these results"
      className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-ctl border border-hairline bg-white/5 px-3.5 text-sm font-semibold transition-colors duration-250 hover:bg-white/10"
    >
      {y2k ? <MediaGlyph name="dice" size={19} /> : <Shuffle size={16} aria-hidden />}Pick for me
    </button>
  );
}

function Select({ label, value, onChange, children, sort = false }: {
  label: string;
  value: string;
  onChange: (next: string) => void;
  children: ReactNode;
  sort?: boolean;
}) {
  return (
    <label className="relative flex min-w-0 items-center rounded-ctl border border-rim bg-surface hover:border-white/30">
      {sort && <ArrowDownWideNarrow className="pointer-events-none absolute left-3 hidden text-ink-dim sm:block" aria-hidden size={16} />}
      <select
        aria-label={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`h-11 min-w-0 flex-1 appearance-none truncate rounded-ctl bg-transparent pl-3 pr-8 text-sm text-ink ${sort ? "sm:pl-9" : ""}`}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute right-2.5 text-ink-dim" aria-hidden size={16} />
    </label>
  );
}

export function Catalogue({ type }: { type: MediaType }) {
  const y2k = useSiteStyle() === "y2k";
  const [params, setParams] = useSearchParams();
  const group = collections[type];
  const selected = group.find((c) => c.id === params.get("collection")) ?? group[0];
  const genres = useQuery({
    queryKey: ["genres", type],
    queryFn: () => fetchGenres(type),
    ...standardQueryOptions,
  });
  const genre = genres.data?.find((g) => String(g.id) === params.get("genre"));
  const waitingForGenre = params.has("genre") && genres.isPending;
  const paged = !!genre || selected.id === "all";
  const single = useQuery({
    queryKey: [selected.key],
    queryFn: selected.fetch,
    enabled: !waitingForGenre && !paged,
    ...standardQueryOptions,
  });
  const pages = useInfiniteQuery({
    queryKey: type === "movie" ? movieBrowseKey(genre?.id) : ["home-catalogue", "catalogue", "tv", "", genre?.id ?? null],
    queryFn: ({ pageParam, signal }) => fetchHomeCataloguePage({
      mediaType: type, page: pageParam, genre: genre?.id,
    }, signal),
    initialPageParam: 1,
    getNextPageParam: nextCataloguePage,
    enabled: !waitingForGenre && paged,
    ...standardQueryOptions,
  });
  const merged = useMemo(() => mergeCataloguePages(pages.data?.pages ?? []), [pages.data]);
  const feed = paged ? pages : single;
  const initialError = feed.isError && !feed.data;
  const firstID = group[0].id;
  const order = params.get("order") ?? "default";
  const [text, setText] = useState("");
  const term = text.trim().toLocaleLowerCase();
  const data = (paged ? merged.entries : single.data ?? []).filter((item) => item.title.toLocaleLowerCase().includes(term));
  if (order === "rating") data.sort((a, b) => b.voteAverage - a.voteAverage);
  if (order === "year") data.sort((a, b) => (b.releaseYear ?? 0) - (a.releaseYear ?? 0));
  if (order === "title") data.sort((a, b) => a.title.localeCompare(b.title));
  const heading = genre?.name ?? selected.label;
  const loading = waitingForGenre || feed.isPending;
  const preferredLayout = useAppStore((s) => s.cinema.layout);
  const view = params.get("layout");
  const layout = view === "posters" || view === "scenes" ? view : view === "theme" ? undefined : preferredLayout === "scenes" ? "scenes" : undefined;
  const wide = layout === "scenes";
  const resetFeed = (next: Record<string, string>, clearSort = false) => {
    const updated = new URLSearchParams(next);
    if (view) updated.set("layout", view);
    if (params.has("uiPreview")) updated.set("uiPreview", params.get("uiPreview")!);
    if (!clearSort && order !== "default") updated.set("order", order);
    setText("");
    setParams(updated);
  };
  const filtered = !!genre || order !== "default" || !!term;
  const chooseFeed = (id: string) => resetFeed(id === firstID ? {} : { collection: id });

  return (
    <div className="scope-catalogue film-catalogue">
      <div className="browse-heading">
        <h1 className="catalogue-title">{type === "movie" ? "Movies" : "TV shows"}</h1>
        <div className="flex flex-wrap items-center gap-3">
          <PickTitle items={data} />
          <div className="scope-pick" role="group" aria-label="Title layout">
            {(["theme", "posters", "scenes"] as const).map((mode) => (
              <button key={mode} type="button" aria-pressed={mode === (layout ?? "theme")}
                title={mode === "theme" ? "Theme layout" : mode === "scenes" ? "Widescreen view" : "Poster view"}
                aria-label={mode === "theme" ? "Theme layout" : mode === "scenes" ? "Widescreen view" : "Poster view"}
                onClick={() => {
                  const next = new URLSearchParams(params);
                  next.set("layout", mode);
                  setParams(next, { replace: true });
                }}>
                {y2k ? <MediaGlyph name={mode === "theme" ? "menu" : mode} size={20} /> : mode === "theme" ? <PanelsTopLeft size={17} aria-hidden /> : mode === "scenes" ? <GalleryHorizontal size={17} aria-hidden /> : <LayoutGrid size={17} aria-hidden />}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="browse-layout">
        <div className="browse-bar">
          <div role="group" aria-label="Collection" className="catalogue-tabs">
            {group.map((c) => (
              <button
                type="button"
                key={c.id}
                aria-pressed={!genre && c.id === selected.id}
                onClick={() => chooseFeed(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>
          <div className="browse-options">
            {genres.isPending ? (
              <div className="shimmer h-11 rounded-ctl" aria-label="Loading genres" />
            ) : genres.data?.length ? (
              <Select
                label="Browse by genre"
                value={genre ? String(genre.id) : ""}
                onChange={(id) => resetFeed(id ? { collection: selected.id, genre: id } : { collection: selected.id })}
              >
                <option value="">All genres</option>
                {genres.data.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}
              </Select>
            ) : (
              <button data-action="secondary" className="h-11 rounded-ctl border border-rim text-sm" type="button" disabled={genres.isFetching} onClick={() => void genres.refetch()}>Retry genres</button>
            )}
            <Select
              label="Sort titles"
              sort
              value={order}
              onChange={(id) => {
                const next = new URLSearchParams(params);
                if (id === "default") next.delete("order");
                else next.set("order", id);
                setParams(next, { replace: true });
              }}
            >
              <option value="default">Sort by</option>
              <option value="rating">Rating</option>
              <option value="year">Year</option>
              <option value="title">Title A-Z</option>
            </Select>
          </div>
          <input type="search" aria-label="Filter this collection by title" placeholder="Find in this collection"
            value={text} onChange={(e) => setText(e.target.value)} />
          {genres.isError && <p className="text-sm text-ink-dim">Genres couldn't load. {queryErrorMessage(genres.error)} You can still browse collections.</p>}
        </div>
        <div className="min-w-0">
          <div className="browse-count" aria-live="polite">
            <h2>{heading}</h2>
            {!loading && !initialError && (
              <span className="text-sm text-ink-dim">{data.length} {data.length === 1 ? "title" : "titles"}{paged && pages.hasNextPage ? " loaded" : ""}</span>
            )}
            {filtered && (
              <button type="button" data-action="quiet" className="ml-auto"
                onClick={() => resetFeed({ collection: selected.id }, true)}>
                Reset filters
              </button>
            )}
          </div>
          {loading ? (
            <div className={wide ? "scene-grid" : "catalogue-grid"} aria-label="Loading titles" aria-busy>
              {Array.from({ length: 10 }, (_, i) => <div key={i} className={wide ? "shimmer mb-12 aspect-video rounded-card" : "shimmer mb-12 aspect-[2/3] rounded-card"} />)}
            </div>
          ) : initialError ? (
            <div role="alert">
              <p className="text-sm text-ink-dim">Could not load this collection. {queryErrorMessage(feed.error)}</p>
              <button data-action="primary" className="mt-3 h-11 rounded-ctl bg-accent px-4 text-sm font-bold text-canvas" type="button" disabled={feed.isFetching} onClick={() => void feed.refetch()}>Try again</button>
            </div>
          ) : !data.length && term ? (
            <div>
              <p className="text-sm text-ink-dim">{paged && pages.hasNextPage ? "No matches in the titles loaded so far." : "No titles match in this collection."}</p>
              <button data-action="secondary" className="mt-3" type="button" onClick={() => setText("")}>Clear search</button>
            </div>
          ) : !data.length ? (
            <div>
              <p className="text-sm text-ink-dim">No titles in this collection right now.</p>
              <button data-action="secondary" className="mt-3 min-h-11 font-semibold" onClick={() => chooseFeed(selected.id === firstID && !genre ? "top" : firstID)}>Browse another collection</button>
            </div>
          ) : <CatalogueResults items={data} layout={layout} heading={heading} />}
          {paged && pages.data && (pages.hasNextPage || merged.entries.length > 0) &&
            <div className="cx-catalogue-status"><CatalogueEnd
              key={genre?.id ?? "all"} hasNext={pages.hasNextPage} fetching={pages.isFetchingNextPage}
              error={pages.isFetchNextPageError ? queryErrorMessage(pages.error) ?? "Could not load more titles." : null}
              pageCount={pages.data.pages.length} automatic={merged.newOnLastPage > 0 && !term && order === "default"}
              load={() => { if (pages.hasNextPage && !pages.isFetching) void pages.fetchNextPage({ cancelRefetch: false }); }}
            /></div>}
        </div>
      </div>
    </div>
  );
}
