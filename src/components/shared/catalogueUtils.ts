import { readUIPreview } from "../../store/cinema";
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

// On explicit play, carry the unsaved preview into the real theater.
export function withWatchPreview(path: string, fromSearch: string) {
  const style = readUIPreview(new URLSearchParams(fromSearch).get("uiPreview"));
  if (!style) return path;
  const [pathname, search] = path.split("?");
  const params = new URLSearchParams(search);
  params.set("uiPreview", style);
  return `${pathname}?${params}`;
}

// The player may have been opened from a search sheet, a second episode
// or a recommendation on top of the previous player. Keep only a safe
// in-app browse route, including the user's filters.
export function watchReturnPath(from: unknown): string {
  return typeof from === "string" && /^\/(?:movies|series|anime|new|my-list|continue|settings)?(?:\?[^#]*)?$/.test(from)
    ? from : "/";
}
