import type { MediaItem } from "../types/media";

export type Taste = { liked: MediaItem[]; hidden: MediaItem[] };
export const EMPTY_TASTE: Taste = { liked: [], hidden: [] };
const MAX_TITLES = 200;

export function sameTitle(a: MediaItem, b: MediaItem) {
  return a.id === b.id && a.mediaType === b.mediaType;
}

// Do not save the cast, episodes, images or nested recommendations from the details sheet.
function compact(item: MediaItem): MediaItem {
  const { id, mediaType, title, genreIds, voteAverage, releaseYear } = item;
  return {
    id, mediaType, title: title.slice(0, 300), overview: "", posterPath: null, backdropPath: null,
    genreIds: genreIds.filter(Number.isSafeInteger).slice(0, 20),
    voteAverage: Number.isFinite(voteAverage) ? voteAverage : 0,
    releaseYear: Number.isSafeInteger(releaseYear) ? releaseYear : null,
  };
}

export function readTaste(value: unknown): Taste {
  if (!value || typeof value !== "object") return EMPTY_TASTE;
  const { liked, hidden } = value as Taste;
  const seen = new Set<string>();
  const read = (rows: MediaItem[]) => {
    if (!Array.isArray(rows)) return [];
    return rows.slice(0, MAX_TITLES).filter((item) => {
      if (!item || !Number.isSafeInteger(item.id) || item.id <= 0 ||
        (item.mediaType !== "movie" && item.mediaType !== "tv") ||
        typeof item.title !== "string" || !item.title.trim() || !Array.isArray(item.genreIds)) return false;
      const key = item.mediaType + ":" + item.id;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(compact);
  };
  const blocked = read(hidden);
  return { liked: read(liked), hidden: blocked };
}

export function updateTaste(taste: Taste, item: MediaItem, vote: keyof Taste | null): Taste {
  const next = {
    liked: taste.liked.filter((row) => !sameTitle(row, item)),
    hidden: taste.hidden.filter((row) => !sameTitle(row, item)),
  };
  if (vote) next[vote] = [compact(item), ...next[vote]].slice(0, MAX_TITLES);
  return next;
}
