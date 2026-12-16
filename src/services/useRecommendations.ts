import { useQueries } from "@tanstack/react-query";
import { useAppStore } from "../store/useAppStore";
import { standardQueryOptions } from "../components/shared/catalogueUtils";
import { rankRecommendations, tasteProfile, type RecommendationOptions } from "./recommendations";
import {
  fetchMediaDetails, fetchPopularMovies, fetchPopularTv,
  fetchTopRatedMovies, fetchTopRatedTv, fetchTrendingAll,
} from "./tmdb";

const catalogues = [
  { key: "trending", label: "Trending this week", fetch: fetchTrendingAll },
  { key: "top-rated-movies", label: "Top-rated movie", fetch: fetchTopRatedMovies, type: "movie" },
  { key: "top-rated-tv", label: "Top-rated series", fetch: fetchTopRatedTv, type: "tv" },
  { key: "popular-movies", label: "Popular movie", fetch: fetchPopularMovies, type: "movie" },
  { key: "popular-tv", label: "Popular series", fetch: fetchPopularTv, type: "tv" },
];

// Only public TMDB metadata uses the shared cache. Preferences, history,
// final ordering and reasons are joined locally for the current viewer.
export function useRecommendations(options: RecommendationOptions = {}) {
  const watchlist = useAppStore((state) => state.watchlist);
  const history = useAppStore((state) => state.continueWatching);
  const episodes = useAppStore((state) => state.episodeProgress);
  const profile = tasteProfile(options, watchlist, history, episodes);
  const sources = catalogues.filter((feed) => !options.mediaType || !feed.type || feed.type === options.mediaType);
  const feeds = useQueries({
    queries: sources.map((feed) => ({
      queryKey: [feed.key], queryFn: feed.fetch, ...standardQueryOptions,
    })),
  });
  const details = useQueries({
    queries: profile.seeds.map(({ mediaType, id }) => ({
      queryKey: ["details", mediaType, id],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchMediaDetails(mediaType, id, signal),
      ...standardQueryOptions,
    })),
  });
  const picks = rankRecommendations(
    profile,
    details.flatMap((query) => query.data ? [query.data] : []),
    feeds.map((query, i) => ({ label: sources[i].label, items: query.data ?? [] })),
    options,
  );
  const queries = [...details, ...feeds];
  const failed = queries.filter((query) => query.isError);
  const isLoading = !picks.length && queries.some((query) => query.isLoading);
  return {
    picks, isLoading,
    error: !picks.length && !isLoading ? failed[0]?.error?.message ?? null : null,
    retry: () => { for (const query of failed) void query.refetch(); },
  };
}
