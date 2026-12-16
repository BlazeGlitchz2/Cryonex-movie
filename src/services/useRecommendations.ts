import { useQueries } from "@tanstack/react-query";
import { useAppStore } from "../store/useAppStore";
import { standardQueryOptions } from "../components/shared/catalogueUtils";
import { homePicks, rankRecommendations, tasteProfile, type RecommendationOptions } from "./recommendations";
import {
  fetchDirectedMovies, fetchMediaDetails, fetchPopularMovies, fetchPopularTv,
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
  const evidence = details.flatMap((query) => query.data ? [query.data] : []);
  // Wait for the anchor order to settle so slower details cannot trigger extra lookups.
  const directors = details.some((query) => query.isLoading) ? [] :
    [...new Set(evidence.flatMap((item) => item.director ? [item.director.id] : []))].slice(0, 2);
  const credits = useQueries({
    queries: directors.map((id) => ({
      queryKey: ["directed-movies", id],
      queryFn: ({ signal }: { signal: AbortSignal }) => fetchDirectedMovies(id, signal),
      ...standardQueryOptions, retry: false,
    })),
  });
  const ranked = rankRecommendations(
    profile,
    evidence,
    feeds.map((query, i) => ({ label: sources[i].label, items: query.data ?? [] })),
    { ...options, limit: 40 },
    new Map(directors.map((id, i) => [id, credits[i].data ?? []])),
  );
  const picks = homePicks(ranked, options.limit);
  const queries = [...details, ...feeds, ...credits];
  const failed = queries.filter((query) => query.isError);
  const isLoading = (!picks.length && queries.some((query) => query.isLoading)) ||
    (!picks[0]?.personalized && details.some((query) => query.isLoading));
  return {
    picks, isLoading, hasSignals: profile.seeds.length > 0,
    error: !picks.length && !isLoading ? failed[0]?.error?.message ?? null : null,
    retry: () => { for (const query of failed) void query.refetch(); },
  };
}
