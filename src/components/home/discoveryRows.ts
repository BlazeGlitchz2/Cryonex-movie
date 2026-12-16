import type { MediaItem, MediaType } from "../../types/media";
import type { MediaPage } from "./cataloguePages";

// Each label describes an actual Discover filter. These are genre shelves, not
// implied personalised rankings, availability, fabricated channels or schedules.
type Source = { title: string; mediaType: MediaType; genre?: number; anime?: boolean };
export const sources: readonly Source[] = [
  { title: "Science fiction", mediaType: "movie", genre: 878 },
  { title: "Crime series", mediaType: "tv", genre: 80 },
  { title: "Anime films", mediaType: "movie", anime: true },
  { title: "Action movies", mediaType: "movie", genre: 28 },
  { title: "Comedy series", mediaType: "tv", genre: 35 },
  { title: "Horror movies", mediaType: "movie", genre: 27 },
  { title: "Drama series", mediaType: "tv", genre: 18 },
  { title: "Romance movies", mediaType: "movie", genre: 10749 },
  { title: "Anime series", mediaType: "tv", anime: true },
  { title: "Documentary films", mediaType: "movie", genre: 99 },
  { title: "Mystery series", mediaType: "tv", genre: 9648 },
  { title: "Fantasy movies", mediaType: "movie", genre: 14 },
  { title: "Thrillers", mediaType: "movie", genre: 53 },
  { title: "Adventure movies", mediaType: "movie", genre: 12 },
  { title: "Family movies", mediaType: "movie", genre: 10751 },
  { title: "Movie mix", mediaType: "movie" },
  { title: "Series mix", mediaType: "tv" },
];

export const startQueue = sources.map((source) => ({ source, page: 1 }));
export type DiscoveryPage = MediaPage & { source: Source };

// One request at a time. A source with more pages goes to the back, so browsing
// keeps changing genre rather than downloading hundreds of pages of one filter.
export function nextQueue(last: DiscoveryPage, queue: typeof startQueue) {
  const pending = queue.slice(1);
  if (last.page < last.totalPages) pending.push({ source: last.source, page: last.page + 1 });
  return pending.length ? pending : undefined;
}

type Identity = Pick<MediaItem, "mediaType" | "id">;
export const titleKey = (item: Identity) => item.mediaType + ":" + item.id;

export function discoveryRows(pages: DiscoveryPage[], exclude: Identity[]) {
  const seen = new Set(exclude.map(titleKey));
  const rows: DiscoveryPage[] = [];
  let empty = 0;
  for (const page of pages) {
    const items = page.items.filter((item) => {
      const key = titleKey(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    if (items.length) {
      rows.push({ ...page, items });
      empty = 0;
    } else empty++;
  }
  // A run of completely overlapping/hidden pages should not drain the API.
  return { rows, automatic: empty < 2 };
}
