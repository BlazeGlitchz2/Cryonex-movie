import type { MediaItem } from "../../types/media";
import type { CatalogueItem } from "../../services/tmdb";

export const titleKey = (item: Pick<MediaItem, "mediaType" | "id">) => item.mediaType + ":" + item.id;

export function lineup(weekly: MediaItem[], series: MediaItem[], films: MediaItem[]) {
  const seen = new Set<string>();
  const today = new Date().toISOString().slice(0, 10);
  const picks: { item: MediaItem; reason: string }[] = [];
  const feeds = [
    { items: weekly, label: "Trending this week" },
    { items: series, label: "Popular series" },
    { items: films, label: "Top-rated movies" },
  ];
  for (let rank = 0; rank < Math.max(...feeds.map((feed) => feed.items.length)); rank++) {
    for (const { items, label } of feeds) {
      const item: CatalogueItem = items[rank];
      if (!item?.title?.trim() || seen.has(titleKey(item)) || item.adult ||
          (item.releaseDate && item.releaseDate > today) || (item.voteCount != null && item.voteCount < 50) ||
          (item.voteAverage != null && item.voteAverage < 6.5)) continue;
      seen.add(titleKey(item));
      picks.push({ item, reason: label + " · #" + (rank + 1) });
    }
  }
  return picks;
}

export function formatRuntime(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && hours + "h", minutes % 60 && minutes % 60 + "m"].filter(Boolean).join(" ");
}
