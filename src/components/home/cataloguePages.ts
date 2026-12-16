import type { MediaItem } from "../../types/media";

export type MediaPage = { items: MediaItem[]; page: number; totalPages: number };

export function movieBrowseKey(genre?: number) {
  return ["home-catalogue", "catalogue", "movie", "", genre ?? null] as const;
}

export function nextCataloguePage(last: MediaPage) {
  return last.page < last.totalPages ? last.page + 1 : undefined;
}

export function mergeCataloguePages(pages: ReadonlyArray<MediaPage>) {
  const seen = new Set<string>();
  const entries: MediaItem[] = [];
  let newOnLastPage = 0;
  for (const { items } of pages) {
    newOnLastPage = 0;
    for (const item of items) {
      const key = `${item.mediaType}:${item.id}`;
      if (seen.has(key)) continue;
      seen.add(key);
      entries.push(item);
      newOnLastPage++;
    }
  }
  return { entries, newOnLastPage };
}
