import { LibraryNav } from "../components/home/ContinueWatchingRow";
import { ChoiceGroup } from "../components/shared/ChoiceGroup";
import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { PickTitle } from "../components/shared/Catalogue";
import { MediaCard } from "../components/shared/MediaCard";
import { EXPO_OUT, SPRING_SNAPPY } from "../services/motion";
import { useAppStore } from "../store/useAppStore";
import type { MediaItem, WatchlistEntry } from "../types/media";

type SortMode = "recent" | "title" | "rating";
type TypeFilter = "all" | "movie" | "tv";

const SORT_OPTIONS: { id: SortMode; label: string }[] = [
  { id: "recent", label: "Recently added" },
  { id: "title", label: "Title A-Z" },
  { id: "rating", label: "Rating" },
];

const TYPE_OPTIONS: { id: TypeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "Series" },
];

const toMediaItem = (entry: WatchlistEntry): MediaItem => ({
  id: entry.id,
  mediaType: entry.mediaType,
  title: entry.title,
  overview: entry.overview,
  posterPath: entry.posterPath,
  backdropPath: entry.backdropPath,
  voteAverage: entry.voteAverage,
  releaseYear: entry.releaseYear,
  genreIds: [],
});

export function MyListPage() {
  const watchlist = useAppStore((state) => state.watchlist);
  const [searchParams, setSearchParams] = useSearchParams();
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const [filterText, setFilterText] = useState("");
  const search = filterText.trim().toLocaleLowerCase();
  const sortParam = searchParams.get("sort");
  const sortMode: SortMode =
    sortParam === "title" || sortParam === "rating" ? sortParam : "recent";

  const setSortMode = (next: SortMode) => {
    setSearchParams(
      (prev) => {
        const updated = new URLSearchParams(prev);
        if (next === "recent") {
          updated.delete("sort");
        } else {
          updated.set("sort", next);
        }
        return updated;
      },
      { replace: true },
    );
  };

  const filteredAndSorted = useMemo(() => {
    const list = watchlist.filter((entry) =>
      (typeFilter === "all" || entry.mediaType === typeFilter) &&
      entry.title.toLocaleLowerCase().includes(search),
    );
    if (sortMode === "title") {
      list.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === "rating") {
      list.sort((a, b) => b.voteAverage - a.voteAverage);
    } else {
      list.sort((a, b) => b.addedAt - a.addedAt);
    }
    return list;
  }, [watchlist, sortMode, typeFilter, search]);

  const countLabel =
    typeFilter === "all" && !search
      ? `${watchlist.length} title${watchlist.length === 1 ? "" : "s"}`
      : `${filteredAndSorted.length} of ${watchlist.length} title${
          watchlist.length === 1 ? "" : "s"
        }`;

  return (
    <div className="scope-catalogue queue-page">
      <LibraryNav />
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-baseline gap-3">
          <h1 className="catalogue-title">
            My List
          </h1>
          {watchlist.length > 0 && (
            <span role="status" className="text-sm text-ink-dim">{countLabel}</span>
          )}
        </div>
        {watchlist.length > 0 && (
          <PickTitle items={filteredAndSorted} />
        )}
      </div>
      {watchlist.length > 0 && (
          <div className="catalogue-bar">
            <input
              type="search"
              aria-label="Search My List"
              placeholder="Search My List"
              className="h-11 min-w-0 grow rounded-ctl border border-rim bg-surface px-3.5 text-base text-ink placeholder:text-ink-dim sm:text-sm"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
            />
            <ChoiceGroup
              label="Filter my list by type"
              options={TYPE_OPTIONS}
              value={typeFilter}
              onChange={setTypeFilter}
            />
            <ChoiceGroup
              label="Sort my list"
              options={SORT_OPTIONS}
              value={sortMode}
              onChange={setSortMode}
            />
          </div>
      )}

      {watchlist.length === 0 ? (
        <div className="mt-6 max-w-md">
          <p className="text-sm leading-relaxed text-ink-dim">
            Your list is empty. Save a movie or series with the plus button to find it here.
          </p>
          <Link
            data-action="primary"
            to="/movies"
            className="mt-5 inline-flex h-11 items-center rounded-lg bg-white/10 px-7 text-sm font-bold text-ink transition-colors duration-250 ease-in-out hover:bg-white/20"
          >
            Browse movies
          </Link>
          <Link data-action="quiet" to="/series">Browse TV shows</Link>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="mt-6 max-w-md">
          <p className="text-sm leading-relaxed text-ink-dim">
            {search ? "Nothing in My List matches this search." : "Nothing saved in this category yet."}
          </p>
          <button
            data-action="secondary"
            type="button"
            onClick={() => { setTypeFilter("all"); setFilterText(""); }}
            className="mt-5 inline-flex h-11 items-center rounded-lg bg-white/10 px-7 text-sm font-bold text-ink transition-colors duration-250 ease-in-out hover:bg-white/20"
          >
            Show all titles
          </button>
        </div>
      ) : (
        <div className="catalogue-grid mt-6">
          {filteredAndSorted.map((entry, index) => (
            <motion.div
              key={`${entry.mediaType}-${entry.id}`}
              className="min-w-0"
              layout
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                layout: SPRING_SNAPPY,
                delay: Math.min(index, 6) * 0.025,
                duration: 0.28,
                ease: EXPO_OUT,
              }}
            >
              <MediaCard item={toMediaItem(entry)} caption className="w-full" />
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MyListPage;
