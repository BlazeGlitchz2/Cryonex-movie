import { motion } from "framer-motion";
import { useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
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

function SegmentedControl<T extends string>({
  label,
  layoutId,
  options,
  value,
  onChange,
}: {
  label: string;
  layoutId: string;
  options: { id: T; label: string }[];
  value: T;
  onChange: (mode: T) => void;
}) {
  const buttonsRef = useRef(new Map<T, HTMLButtonElement>());

  const move = (direction: 1 | -1) => {
    const index = options.findIndex((option) => option.id === value);
    const next = options[(index + direction + options.length) % options.length];
    onChange(next.id);
    buttonsRef.current.get(next.id)?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className="material-card flex max-w-full rounded-ctl p-0.5 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden"
    >
      {options.map((option) => {
        const active = option.id === value;
        return (
          <motion.button
            key={option.id}
            ref={(el) => {
              if (el) {
                buttonsRef.current.set(option.id, el);
              } else {
                buttonsRef.current.delete(option.id);
              }
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() => onChange(option.id)}
            className="relative rounded-ctl px-3 py-1.5 text-xs transition-colors duration-250 ease-in-out max-lg:min-h-11 max-lg:px-4 max-lg:text-sm [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 [@media(pointer:coarse)]:text-sm max-sm:shrink-0"
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                aria-hidden="true"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-ctl border border-white/10 bg-surface-2"
              />
            )}
            <span
              className={`relative font-medium ${active ? "text-ink" : "text-ink-dim"}`}
            >
              {option.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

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
    <div className="scope-catalogue">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <div className="flex items-baseline gap-3">
          <h1 className="catalogue-title">
            My List
          </h1>
          {watchlist.length > 0 && (
            <span className="text-sm text-ink-dim">{countLabel}</span>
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
            <SegmentedControl
              label="Filter my list by type"
              layoutId="mylist-filter-active"
              options={TYPE_OPTIONS}
              value={typeFilter}
              onChange={setTypeFilter}
            />
            <SegmentedControl
              label="Sort my list"
              layoutId="mylist-sort-active"
              options={SORT_OPTIONS}
              value={sortMode}
              onChange={setSortMode}
            />
          </div>
      )}

      {watchlist.length === 0 ? (
        <div className="mt-6 max-w-md">
          <p className="text-sm leading-relaxed text-ink-dim">
            Nothing saved yet. Titles you add with the plus button collect
            here for later.
          </p>
          <Link
            to="/movies"
            className="mt-5 inline-flex h-11 items-center rounded-lg bg-white/10 px-7 text-sm font-bold text-ink transition-colors duration-250 ease-in-out hover:bg-white/20"
          >
            Browse movies
          </Link>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="mt-6 max-w-md">
          <p className="text-sm leading-relaxed text-ink-dim">
            {search ? "Nothing in My List matches this search." : "Nothing saved in this category yet."}
          </p>
          <button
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
