import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { BentoHero } from "../components/home/BentoHero";
import { ContinueWatchingRow } from "../components/home/ContinueWatchingRow";
import { Top10Row } from "../components/home/Top10Row";
import {
  MediaRow,
  queryErrorMessage,
  standardQueryOptions,
} from "../components/shared/MediaRow";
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
const TOP10_COUNT = 10;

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
        .slice(0, 3)
        .map((item) =>
          item.backdropPath ? tmdbImageUrl(item.backdropPath, "w1280") : null,
        ),
      ...items
        .slice(3, 5)
        .map((item) =>
          item.backdropPath ? tmdbImageUrl(item.backdropPath, "w780") : null,
        ),
      ...items
        .slice(0, HERO_TRENDING_COUNT + 7)
        .map((item) =>
          item.posterPath ? tmdbImageUrl(item.posterPath, "w500") : null,
        ),
    ]);
  }, [trending.data]);

  return (
    <div className="space-y-8 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <BentoHero
        items={trending.data ?? []}
        loading={trending.isLoading}
        error={queryErrorMessage(trending.error)}
      />
      <ContinueWatchingRow />
      <Top10Row
        title="Top 10 Movies Today"
        items={(trending.data ?? [])
          .filter((item) => item.mediaType === "movie")
          .slice(0, TOP10_COUNT)}
        loading={trending.isLoading}
        error={queryErrorMessage(trending.error)}
        entranceDelay={LAUNCH_ROW_BASE}
      />
      {newestWatched && (
        <MediaRow
          title={`Because you watched ${newestWatched.title}`}
          items={becauseQuery.data?.similar ?? []}
          loading={becauseQuery.isLoading}
          error={queryErrorMessage(becauseQuery.error)}
          hideWhenEmpty
          entranceDelay={LAUNCH_ROW_BASE + LAUNCH_ROW_STEP}
        />
      )}
      <MediaRow
        title="Trending Now"
        items={(trending.data ?? []).slice(HERO_TRENDING_COUNT)}
        loading={trending.isLoading}
        error={queryErrorMessage(trending.error)}
        entranceDelay={LAUNCH_ROW_BASE + LAUNCH_ROW_STEP * 2}
        actionTo="/new"
      />
      <MediaRow
        title="Popular Movies"
        items={popularMovies.data ?? []}
        loading={popularMovies.isLoading}
        error={queryErrorMessage(popularMovies.error)}
        actionTo="/movies"
      />
      <MediaRow
        title="Popular Series"
        items={popularSeries.data ?? []}
        loading={popularSeries.isLoading}
        error={queryErrorMessage(popularSeries.error)}
        actionTo="/series"
      />
      <MediaRow
        title="Top Rated Movies"
        items={topRatedMovies.data ?? []}
        loading={topRatedMovies.isLoading}
        error={queryErrorMessage(topRatedMovies.error)}
        actionTo="/movies"
      />
      <MediaRow
        title="Top Rated Series"
        items={topRatedSeries.data ?? []}
        loading={topRatedSeries.isLoading}
        error={queryErrorMessage(topRatedSeries.error)}
        actionTo="/series"
      />
    </div>
  );
}

export default HomePage;
