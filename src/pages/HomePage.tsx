import { useQuery } from "@tanstack/react-query";
import { useInView } from "framer-motion";
import { useRef, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { BentoHero } from "../components/home/BentoHero";
import { ContinueWatchingRow } from "../components/home/ContinueWatchingRow";
import { Top10Row } from "../components/home/Top10Row";
import { MediaRow } from "../components/shared/MediaRow";
import { SceneRail } from "../components/shared/SceneRail";
import { queryErrorMessage, standardQueryOptions } from "../components/shared/catalogueUtils";
import {
  fetchMediaDetails, fetchPopularMovies, fetchPopularTv, fetchTopRatedMovies,
  fetchTopRatedTv, fetchTrendingAll,
} from "../services/tmdb";
import { useAppStore } from "../store/useAppStore";
import type { MediaType } from "../types/media";

// Defer whole shelves, not individual WebView images inside scrolling rows.
function Shelf({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "0px 0px 180px 0px", once: true });
  const [requested, setRequested] = useState(false);
  return (
    <div ref={ref} className="film-shelf">
      {near || requested || typeof IntersectionObserver === "undefined" ? children : (
        <button type="button" data-action="secondary" onClick={() => setRequested(true)}>Show more titles</button>
      )}
    </div>
  );
}

function RelatedTitles() {
  const last = useAppStore((s) => s.continueWatching[0]);
  const related = useQuery({
    queryKey: ["details", last?.mediaType, last?.id],
    queryFn: () => fetchMediaDetails(last!.mediaType, last!.id),
    enabled: !!last,
    ...standardQueryOptions,
  });
  if (!last) return null;
  return <MediaRow title={"Because you watched " + last.title}
    items={related.data?.similar ?? []} loading={related.isLoading}
    error={queryErrorMessage(related.error)} onRetry={() => void related.refetch()} hideWhenEmpty />;
}

function RatedSeries() {
  const shows = useQuery({
    queryKey: ["top-rated-tv"], queryFn: fetchTopRatedTv, ...standardQueryOptions,
  });
  return <MediaRow title="Top-rated series" items={shows.data ?? []} loading={shows.isLoading}
    error={queryErrorMessage(shows.error)} onRetry={() => void shows.refetch()} actionTo="/series?collection=top" />;
}

export function HomePage() {
  const weekly = useQuery({ queryKey: ["trending"], queryFn: fetchTrendingAll, ...standardQueryOptions });
  const movies = useQuery({ queryKey: ["popular-movies"], queryFn: fetchPopularMovies, ...standardQueryOptions });
  const series = useQuery({ queryKey: ["popular-tv"], queryFn: fetchPopularTv, ...standardQueryOptions });
  const films = useQuery({ queryKey: ["top-rated-movies"], queryFn: fetchTopRatedMovies, ...standardQueryOptions });
  const [category, setCategory] = useState<MediaType>("movie");
  const popular = category === "movie" ? movies : series;
  const saved = useAppStore((s) => s.watchlist);
  const libraryFirst = useAppStore((s) => s.cinema.home === "library");
  const hasHistory = useAppStore((s) => s.continueWatching.length > 0);

  return (
    <div className="scope-screen film-home">
      {libraryFirst && <div className="scope-shelves cx-first">
        <h1 className="catalogue-title">Your library</h1>
        <ContinueWatchingRow />
        {saved.length ? <MediaRow title="My List" items={saved.slice(0, 12).map((e) => ({ ...e, genreIds: [] }))}
          actionTo="/my-list" /> : <Link to="/movies" className="text-ink-dim underline underline-offset-4">Browse movies to save to My List</Link>}
      </div>}
      <BentoHero items={weekly.data ?? []} series={weekly.isPending ? [] : series.data ?? []}
        films={weekly.isPending ? [] : films.data ?? []}
        loading={weekly.isLoading || series.isLoading || films.isLoading}
        error={queryErrorMessage(weekly.error ?? series.error ?? films.error)}
        onRetry={() => { void weekly.refetch(); void series.refetch(); void films.refetch(); }}
      />
      <div className="scope-shelves">
        {!libraryFirst && <ContinueWatchingRow />}
        <Shelf>
          <SceneRail title="Popular now" items={popular.data ?? []} loading={popular.isLoading}
            error={queryErrorMessage(popular.error)} onRetry={() => void popular.refetch()}
            actionTo={category === "movie" ? "/movies" : "/series"} ranked>
            <div role="group" aria-label="Popular now" className="film-feeds">
              <button type="button" aria-pressed={category === "movie"} onClick={() => setCategory("movie")}>Movies</button>
              <button type="button" aria-pressed={category === "tv"} onClick={() => setCategory("tv")}>TV shows</button>
            </div>
          </SceneRail>
        </Shelf>
        {hasHistory && <Shelf><RelatedTitles /></Shelf>}
        <Shelf>
          <Top10Row title="Top-rated movies" items={films.data ?? []} loading={films.isLoading}
            error={queryErrorMessage(films.error)} onRetry={() => void films.refetch()}
            actionTo="/movies?collection=top" />
        </Shelf>
        <Shelf>
          <SceneRail title="Trending this week" items={weekly.data ?? []} loading={weekly.isLoading}
            error={queryErrorMessage(weekly.error)} onRetry={() => void weekly.refetch()} actionTo="/new" />
        </Shelf>
        <Shelf><RatedSeries /></Shelf>
        <nav aria-label="More to explore" className="film-more">
          <Link data-action="secondary" to="/movies">Browse movies</Link>
          <Link data-action="secondary" to="/series">Browse TV shows</Link>
          <Link data-action="quiet" to="/new">Coming soon</Link>
        </nav>
      </div>
    </div>
  );
}

export default HomePage;
