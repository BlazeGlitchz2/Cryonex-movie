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

// The player may have been opened from a search sheet, a second episode
// or a recommendation on top of the previous player. Keep only a safe
// in-app browse route, including the user's filters.
export function watchReturnPath(from: unknown): string {
  return typeof from === "string" && /^\/(?:movies|series|anime|new|my-list|continue|settings)?(?:\?[^#]*)?$/.test(from)
    ? from : "/";
}
