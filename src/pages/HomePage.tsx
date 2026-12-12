import { queryErrorMessage, standardQueryOptions } from "../components/shared/catalogueUtils";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { SceneRail } from "../components/shared/SceneRail";
import { Top10Row } from "../components/home/Top10Row";
import { BentoHero } from "../components/home/BentoHero";
import { ContinueWatchingRow } from "../components/home/ContinueWatchingRow";
import { MediaRow } from "../components/shared/MediaRow";
import { preloadImages } from "../services/imageRetry";
import {
  fetchMediaDetails,
  fetchPopularMovies,
  fetchPopularTv,
  fetchTopRatedMovies,
  fetchTopRatedTv,
  fetchTrendingAll,
  tmdbImageUrl,
} from "../services/tmdb";
import { useAppStore } from "../store/useAppStore";

const HERO_TRENDING_COUNT = 5;

const LAUNCH_ROW_BASE = 0.08;
const LAUNCH_ROW_STEP = 0.05;

export function HomePage() {
  const trending = useQuery({
    queryKey: ["trending"],
    queryFn: fetchTrendingAll,
    ...standardQueryOptions,
  });
  const popularMovies = useQuery({
    queryKey: ["popular-movies"],
    queryFn: fetchPopularMovies,
    ...standardQueryOptions,
  });
  const popularSeries = useQuery({
    queryKey: ["popular-tv"],
    queryFn: fetchPopularTv,
    ...standardQueryOptions,
  });
  const topRatedMovies = useQuery({
    queryKey: ["top-rated-movies"],
    queryFn: fetchTopRatedMovies,
    ...standardQueryOptions,
  });
  const topRatedSeries = useQuery({
    queryKey: ["top-rated-tv"],
    queryFn: fetchTopRatedTv,
    ...standardQueryOptions,
  });
  const [category, setCategory] = useState<"movie" | "tv">("movie");
  const popular = category === "movie" ? popularMovies : popularSeries;
  const continueWatching = useAppStore((state) => state.continueWatching);
  const newestWatched = continueWatching[0];
  const becauseQuery = useQuery({
    queryKey: ["details", newestWatched?.mediaType, newestWatched?.id],
    queryFn: () => {
      if (!newestWatched) {
        return Promise.reject(
          new Error("No continue watching entry to base recommendations on."),
        );
      }
      return fetchMediaDetails(newestWatched.mediaType, newestWatched.id);
    },
    enabled: newestWatched !== undefined,
    ...standardQueryOptions,
  });

  useEffect(() => {
    const items = trending.data;
    if (!items) {
      return;
    }
    preloadImages([
      ...items
        .slice(0, HERO_TRENDING_COUNT)
        .map((item) =>
          item.backdropPath ? tmdbImageUrl(item.backdropPath, "w1280") : null,
        ),
    ]);
  }, [trending.data]);

  return (
    <div className="scope-screen">
      <h1 className="sr-only">Featured this week</h1>
      <BentoHero
        items={trending.data ?? []}
        loading={trending.isLoading}
        error={queryErrorMessage(trending.error)}
        onRetry={() => void trending.refetch()}
      />
      <div className="scope-shelves">
        <ContinueWatchingRow />
        <SceneRail
          title="Popular now"
          items={popular.data ?? []}
          loading={popular.isLoading}
          error={queryErrorMessage(popular.error)}
          onRetry={() => void popular.refetch()}
          actionTo={category === "movie" ? "/movies" : "/series"}
          ranked
        >
          <div role="group" aria-label="Popular now" className="scope-pick">
            <button type="button" aria-pressed={category === "movie"} onClick={() => setCategory("movie")}>Movies</button>
            <button type="button" aria-pressed={category === "tv"} onClick={() => setCategory("tv")}>TV shows</button>
          </div>
        </SceneRail>
        <Top10Row
          title="Top-rated movies"
          items={topRatedMovies.data ?? []}
          loading={topRatedMovies.isLoading}
          error={queryErrorMessage(topRatedMovies.error)}
          onRetry={() => void topRatedMovies.refetch()}
          actionTo="/movies?collection=top"
          entranceDelay={LAUNCH_ROW_BASE}
        />
        {newestWatched && (
          <MediaRow
            title={`Because you watched ${newestWatched.title}`}
            items={becauseQuery.data?.similar ?? []}
            loading={becauseQuery.isLoading}
            error={queryErrorMessage(becauseQuery.error)}
            onRetry={() => void becauseQuery.refetch()}
            hideWhenEmpty
            entranceDelay={LAUNCH_ROW_BASE + LAUNCH_ROW_STEP}
          />
        )}
        <SceneRail
          title="More from this week"
          items={(trending.data ?? []).slice(HERO_TRENDING_COUNT)}
          loading={trending.isLoading}
          error={queryErrorMessage(trending.error)}
          onRetry={() => void trending.refetch()}
          actionTo="/new"
        />
        <MediaRow
          title="Top-rated series"
          items={topRatedSeries.data ?? []}
          loading={topRatedSeries.isLoading}
          error={queryErrorMessage(topRatedSeries.error)}
          onRetry={() => void topRatedSeries.refetch()}
          actionTo="/series?collection=top"
        />
      </div>
    </div>
  );
}

export default HomePage;
