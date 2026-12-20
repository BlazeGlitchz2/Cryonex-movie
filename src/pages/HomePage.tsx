import { useQuery } from "@tanstack/react-query";
import { useInView } from "framer-motion";
import { useRef, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CinemaLounge } from "../components/home/CinemaLounge";
import { HomeMovieFeed } from "../components/home/HomeMovieFeed";
import { RepertoryHome } from "../components/home/RepertoryHome";
import { RedlineHome } from "../components/home/RedlineHome";
import { DoubleFeatureHome } from "../components/home/DoubleFeatureHome";
import { CommunityHome } from "../components/home/CommunityHome";
import { CrossbarHome } from "../components/home/CrossbarHome";
import { homeSections, useHomeCatalogue } from "../components/home/useHomeCatalogue";
import type { HomeSection, HomeStyleProps } from "../components/home/HomeCatalogueTypes";
import { isCommunityStyle, isRepertoryStyle } from "../store/cinema";
import { BentoHero } from "../components/home/BentoHero";
import { ContinueWatchingRow } from "../components/home/ContinueWatchingRow";
import { ForYou } from "../components/home/ForYou";
import { Top10Row } from "../components/home/Top10Row";
import { MediaCard } from "../components/shared/MediaCard";
import { MediaRow } from "../components/shared/MediaRow";
import { SceneRail } from "../components/shared/SceneRail";
import { queryErrorMessage, standardQueryOptions } from "../components/shared/catalogueUtils";
import {
  fetchPopularMovies, fetchPopularTv, fetchTopRatedMovies,
  fetchTopRatedTv, fetchTrendingAll,
} from "../services/tmdb";
import { useSiteStyle } from "../components/shell/siteStyleContext";
import { useProfileStore } from "../store/useProfileStore";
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

function RatedSeries() {
  const shows = useQuery({
    queryKey: ["top-rated-tv"], queryFn: fetchTopRatedTv, ...standardQueryOptions,
  });
  return <MediaRow title="Top-rated series" items={shows.data ?? []} loading={shows.isLoading}
    error={queryErrorMessage(shows.error)} onRetry={() => void shows.refetch()} actionTo="/series?collection=top" />;
}

function OriginalHome({ browse }: { browse: ReactNode }) {
  const weekly = useQuery({ queryKey: ["trending"], queryFn: fetchTrendingAll, ...standardQueryOptions });
  const movies = useQuery({ queryKey: ["popular-movies"], queryFn: fetchPopularMovies, ...standardQueryOptions });
  const series = useQuery({ queryKey: ["popular-tv"], queryFn: fetchPopularTv, ...standardQueryOptions });
  const films = useQuery({ queryKey: ["top-rated-movies"], queryFn: fetchTopRatedMovies, ...standardQueryOptions });
  const [category, setCategory] = useState<MediaType>("movie");
  const popular = category === "movie" ? movies : series;
  const saved = useAppStore((s) => s.watchlist);
  const libraryFirst = useAppStore((s) => s.cinema.home === "library");
  const hidden = useAppStore((s) => s.taste.hidden);
  const popularTitles = popular.data?.filter((item) => !hidden.some((v) => v.id === item.id && v.mediaType === item.mediaType)) ?? [];
  const profile = useProfileStore((s) => s.activeProfileId);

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
        {browse}
        {!libraryFirst && <ContinueWatchingRow />}
        <ForYou key={profile} />
        <Shelf>
          <SceneRail title="Popular now" items={popularTitles} loading={popular.isLoading}
            intro={<p className="mb-4 text-sm text-ink-dim">TMDB daily / weekly trends · 6.5+ from 50+ votes · Streaming availability varies</p>}
            error={queryErrorMessage(popular.error)} onRetry={() => void popular.refetch()}
            actionTo={category === "movie" ? "/movies" : "/series"} ranked>
            <div role="group" aria-label="Popular now" className="film-feeds">
              <button type="button" aria-pressed={category === "movie"} onClick={() => setCategory("movie")}>Movies</button>
              <button type="button" aria-pressed={category === "tv"} onClick={() => setCategory("tv")}>TV shows</button>
            </div>
          </SceneRail>
        </Shelf>
        <Shelf>
          <Top10Row title="Top-rated movies" items={films.data ?? []} loading={films.isLoading}
            error={queryErrorMessage(films.error)} onRetry={() => void films.refetch()}
            actionTo="/movies?collection=top" />
        </Shelf>
        <Shelf><RatedSeries /></Shelf>
        <HomeMovieFeed featured={[...(weekly.data ?? []), ...popularTitles, ...(films.data ?? []).slice(0, 10)]} />
      </div>
    </div>
  );
}

function LoungeShelves() {
  const popular = useQuery({ queryKey: ["popular-movies"], queryFn: fetchPopularMovies, ...standardQueryOptions });
  const hidden = useAppStore((s) => s.taste.hidden);
  const titles = (popular.data ?? []).filter((item) => !hidden.some((row) => row.id === item.id && row.mediaType === item.mediaType));
  return <div className="scope-shelves">
    <MediaRow title="New & Popular" items={titles} loading={popular.isLoading} error={queryErrorMessage(popular.error)}
      onRetry={() => void popular.refetch()} actionTo="/new" />
    <ForYou />
  </div>;
}

function HomeExperience() {
  const style = useSiteStyle();
  const [params, setParams] = useSearchParams();
  const current = params.get("browse");
  const section = homeSections.find(([key]) => key === current)?.[0] ?? "home";
  const useLounge = style === "cinema-lounge";
  const useCrossbar = style === "crossbar";
  const repertory = isRepertoryStyle(style) ? style : null;
  const community = isCommunityStyle(style) ? style : null;
  const doubleFeature = style === "softform" || style === "redline" ? style : null;
  const customHome = doubleFeature !== null || useCrossbar || useLounge || repertory !== null || community !== null;
  const onSectionChange = (value: HomeSection) => {
    if (section === value) return;
    const next = new URLSearchParams(params);
    if (value === "home") next.delete("browse");
    else next.set("browse", value);
    setParams(next);
    document.getElementById("canvas-scroll")?.scrollTo({ top: 0 });
  };
  const { entries, search, pagination } = useHomeCatalogue(section);
  const featured = useQuery({
    queryKey: ["trending"], queryFn: fetchTrendingAll, enabled: customHome, ...standardQueryOptions,
  });
  const hidden = useAppStore((s) => s.taste.hidden);
  const browseNav = (
    <nav className="cx-catalogue-tabs" aria-label="Browse Cryonex">
      {homeSections.map(([key, title]) => <button key={key} type="button"
        aria-pressed={key === section} onClick={() => onSectionChange(key)}>{title}</button>)}
    </nav>
  );
  const grid = (
    <>
      {entries.length > 0 && <div className="cx-catalogue-grid">
        {entries.map((entry) => <MediaCard key={`${entry.mediaType}:${entry.id}`} item={entry} caption />)}
      </div>}
      {pagination}
    </>
  );
  if (customHome) {
    const featuredTitles = (featured.data ?? []).filter((item) => !hidden.some((v) => v.id === item.id && v.mediaType === item.mediaType));
    const styleProps: HomeStyleProps = {
      section, onSectionChange, featured: featuredTitles, entries, search, pagination,
      children: section === "home" ? <>
        {useLounge && <LoungeShelves />}
        {featured.isPending && <p role="status" className="cx-catalogue-status">Loading featured titles…</p>}
        {featured.isSuccess && featuredTitles.length === 0 && <p className="cx-catalogue-status">No featured titles right now. Choose Movies, Series or Anime to browse.</p>}
        {featured.isError && <div className="cx-catalogue-end" role="alert">
          <p>{queryErrorMessage(featured.error) ?? "Could not load featured titles."}</p>
          <button type="button" onClick={() => void featured.refetch()}>Retry featured titles</button>
        </div>}
        {!useCrossbar && <HomeMovieFeed featured={featuredTitles} />}
      </> : grid,
    };
    if (doubleFeature === "redline" && section === "home") return <RedlineHome titles={featuredTitles}>{styleProps.children}</RedlineHome>;
    if (doubleFeature) return <DoubleFeatureHome {...styleProps} variant={doubleFeature} />;
    if (community) return <CommunityHome {...styleProps} variant={community} />;
    if (repertory) return <RepertoryHome {...styleProps} variant={repertory} />;
    return useCrossbar ? <CrossbarHome {...styleProps} /> : <CinemaLounge {...styleProps} />;
  }
  if (section === "home") return <OriginalHome browse={browseNav} />;
  return (
    <div className="scope-screen film-home">
      <section className="scope-shelves cx-catalogue-section" style={{ paddingTop: "clamp(1.25rem, 5vw, 4rem)" }}>
        {browseNav}
        <header>
          <h1>{homeSections.find(([key]) => key === section)?.[1]}</h1>
          {section !== "list" && <p>Explore the TMDB catalogue. Streaming availability varies.</p>}
        </header>
        {search}
        {grid}
      </section>
    </div>
  );
}

export function HomePage() {
  const profile = useProfileStore((s) => s.activeProfileId);
  return <HomeExperience key={profile} />;
}

export default HomePage;
