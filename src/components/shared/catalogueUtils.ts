import type { MediaType } from "../../types/media";

export const standardQueryOptions = {
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: false,
} as const;

export const queryErrorMessage = (error: unknown): string | null =>
  error instanceof Error ? error.message : null;

export function buildWatchPath(
  mediaType: MediaType,
  id: number,
  season?: number | null,
  episode?: number | null,
): string {
  if (mediaType === "movie") {
    return `/watch/movie/${id}`;
  }
  return `/watch/tv/${id}?season=${season ?? 1}&episode=${episode ?? 1}`;
}
