import { standardQueryOptions } from "../shared/catalogueUtils";
import { useQuery } from "@tanstack/react-query";
import { Command } from "cmdk";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { useKeyboardShortcut } from "../../hooks/useKeyboardShortcut";
import { BACKDROP_FADE, dialogVariants } from "../../services/motion";
import {
  fetchTrendingAll,
  searchMulti,
} from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import { useSearchHistoryStore } from "../../store/useSearchHistoryStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";

import TmdbImage from "../shared/TmdbImage";

// AppShell owns the same query; matching it keeps one nav/chrome breakpoint contract
const DESKTOP_QUERY = window.matchMedia("(min-width: 1024px)");

function subscribeDesktop(onChange: () => void) {
  DESKTOP_QUERY.addEventListener("change", onChange);
  return () => DESKTOP_QUERY.removeEventListener("change", onChange);
}

type TypeFilter = "all" | "movie" | "tv";

const FILTER_OPTIONS: { id: TypeFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
];

// results land while the owner still types; 300ms felt like a wait
const DEBOUNCE_MS = 160;

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-ctl border border-hairline bg-surface px-1.5 py-0.5 text-[10px] leading-none text-ink">
      {children}
    </kbd>
  );
}

function PosterThumb({ item }: { item: MediaItem }) {
  const letter = item.title.charAt(0).toUpperCase();
  if (!item.posterPath) {
    return (
      <div
        aria-hidden="true"
        className="flex h-14 w-9 shrink-0 items-center justify-center rounded-ctl border border-hairline bg-surface-2 font-display text-lg text-ink-dim"
      >
        {letter}
      </div>
    );
  }
  return (
    <TmdbImage
      path={item.posterPath}
      size="w342"
      alt=""
      width={36}
      height={56}
      className="h-[66px] w-11 shrink-0 rounded-lg border border-hairline object-cover"
    />
  );
}

function ResultRow({
  item,
  onSelect,
}: {
  item: MediaItem;
  onSelect: (item: MediaItem) => void;
}) {
  const saved = useAppStore((s) => s.isInWatchlist(item.id, item.mediaType));
  const typeLabel = item.mediaType === "movie" ? "Movie" : "TV Show";
  const subParts = [
    item.releaseYear !== null ? String(item.releaseYear) : null,
    typeLabel,
    saved ? "In My List" : null,
  ].filter((part): part is string => part !== null);

  return (
    <Command.Item
      value={`${item.mediaType}-${item.id}`}
      onSelect={() => onSelect(item)}
      className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-2 text-left outline-none transition-colors duration-150 ease-smooth data-[selected=true]:bg-white/[0.08] data-[selected=true]:ring-1 data-[selected=true]:ring-inset data-[selected=true]:ring-white/55 [@media(pointer:coarse)]:min-h-[60px]"
    >
      <PosterThumb item={item} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-display text-sm font-semibold text-ink">
          {item.title}
        </span>
        {subParts.length > 0 && (
          <span className="mt-0.5 block text-xs text-ink-dim">
            {subParts.join(" · ")}
          </span>
        )}
      </span>
      {item.voteAverage > 0 && (
        <span className="shrink-0 text-xs font-semibold text-emerald">
          {item.voteAverage.toFixed(1)}
        </span>
      )}
    </Command.Item>
  );
}

function RecentSection({
  recent,
  onPick,
  onRemove,
  onClear,
}: {
  recent: string[];
  onPick: (query: string) => void;
  onRemove: (query: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="py-3">
      <div className="flex items-center justify-between px-4">
        <span className="text-xs font-medium text-ink-dim">
          Recent searches
        </span>
        {recent.length > 1 && (
          <button
            type="button"
            onClick={onClear}
            className="flex min-h-9 items-center px-1 text-xs text-ink-dim transition-colors duration-[250ms] ease-smooth hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
          >
            Clear
          </button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2 px-4">
        {recent.map((query) => (
          <span
            key={query}
            className="flex items-center overflow-hidden rounded-full bg-white/[0.07] transition-colors duration-[250ms] ease-smooth hover:bg-white/[0.15]"
          >
            <button
              type="button"
              onClick={() => onPick(query)}
              className="max-w-40 truncate px-2.5 py-1 text-left text-xs text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
            >
              {query}
            </button>
            <button
              type="button"
              aria-label={`Remove ${query} from recent searches`}
              onClick={() => onRemove(query)}
              className="border-l border-hairline px-1.5 py-1 text-ink-dim transition-colors duration-[250ms] ease-smooth hover:text-ink max-lg:min-h-11 max-lg:min-w-11 max-lg:px-2 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11 [@media(pointer:coarse)]:px-2"
            >
              <X size={11} aria-hidden="true" />
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}

function TrendingSection({
  typeFilter,
  onSelect,
}: {
  typeFilter: TypeFilter;
  onSelect: (item: MediaItem) => void;
}) {
  const trending = useQuery({
    queryKey: ["trending"],
    queryFn: fetchTrendingAll,
    ...standardQueryOptions,
  });

  if (trending.isLoading) {
    return (
      <div className="space-y-2 px-4 py-3" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 py-1">
            <div className="shimmer h-14 w-9 rounded-ctl" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-4 w-2/5 rounded" />
              <div className="shimmer h-3 w-1/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (trending.isError) {
    return (
      <div className="px-4 py-4">
        <p className="text-sm text-ink">Could not load trending titles.</p>
        <p className="mt-1 text-xs text-ink-dim">
          {trending.error instanceof Error
            ? trending.error.message
            : "Check your TMDB connection and try again."}
        </p>
        <button className="mt-2 min-h-11 text-sm font-semibold text-ink underline" type="button" onClick={() => void trending.refetch()}>Try again</button>
      </div>
    );
  }

  const items = (trending.data ?? [])
    .filter((item) => typeFilter === "all" || item.mediaType === typeFilter)
    .slice(0, 6);

  if (items.length === 0) {
    return <p className="p-4 text-sm text-ink-dim">No trending titles in this category. Try searching by name.</p>;
  }

  return (
    <Command.Group
      heading={
        <span className="block px-4 pb-1 pt-2 text-xs font-medium text-ink-dim">
          Trending this week
        </span>
      }
    >
      {items.map((item) => (
        <ResultRow
          key={`trending-${item.mediaType}-${item.id}`}
          item={item}
          onSelect={onSelect}
        />
      ))}
    </Command.Group>
  );
}

interface ResultGroup {
  label: string;
  items: MediaItem[];
}

function groupResults(items: MediaItem[]): ResultGroup[] {
  const groups: ResultGroup[] = [];
  for (const type of ["movie", "tv"] as const) {
    const grouped = items.filter((item) => item.mediaType === type);
    if (grouped.length > 0) {
      groups.push({
        label: type === "movie" ? "Movies" : "TV Shows",
        items: grouped,
      });
    }
  }
  return groups;
}

function PalettePanel({ onClose }: { onClose: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    () => DESKTOP_QUERY.matches,
  );

  const [raw, setRaw] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");

  const openDetail = useUIStore((state) => state.openDetail);
  const recent = useSearchHistoryStore((state) => state.recent);
  const addRecent = useSearchHistoryStore((state) => state.addRecent);
  const removeRecent = useSearchHistoryStore((state) => state.removeRecent);
  const clearRecent = useSearchHistoryStore((state) => state.clearRecent);

  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(raw);
    }, DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [raw]);

  const trimmed = query.trim();
  const inputEmpty = raw.trim().length === 0;
  const { data: results, isLoading, error, refetch } = useQuery({
    queryKey: ["search", query],
    queryFn: () => searchMulti(query),
    enabled: trimmed.length > 1,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const go = useCallback(
    (item: MediaItem) => {
      if (trimmed.length > 1 && raw.trim() === trimmed) addRecent(trimmed);
      openDetail({ id: item.id, mediaType: item.mediaType });
    },
    [openDetail, raw, trimmed, addRecent],
  );

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    // the shell owns scrolling, so lock the canvas scroller, not the body
    const canvas = document.getElementById("canvas-scroll");
    const previousOverflow = canvas?.style.overflow ?? "";
    if (canvas) {
      canvas.style.overflow = "hidden";
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (canvas) {
        canvas.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus();
    };
  }, [onClose]);

  const filteredResults = useMemo(() => {
    const list = results ?? [];
    if (typeFilter === "all") {
      return list;
    }
    return list.filter((item) => item.mediaType === typeFilter);
  }, [results, typeFilter]);

  const groups = useMemo(
    () => groupResults(filteredResults),
    [filteredResults],
  );

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") {
      return;
    }
    event.preventDefault();
    const focusables = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        "button, input, select, [href]",
      ) ?? [],
    ).filter((el) => !el.hasAttribute("disabled"));
    if (focusables.length === 0) {
      return;
    }
    const current = focusables.indexOf(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : focusables[0],
    );
    const next = event.shiftKey
      ? current <= 0
        ? focusables.length - 1
        : current - 1
      : current === -1 || current === focusables.length - 1
        ? 0
        : current + 1;
    focusables[next]?.focus();
  };

  let resultsContent: ReactNode;
  if (inputEmpty) {
    resultsContent = (
      <div>
        {recent.length > 0 && (
          <RecentSection
            recent={recent}
            onPick={(picked) => {
              setRaw(picked);
              inputRef.current?.focus();
            }}
            onRemove={removeRecent}
            onClear={clearRecent}
          />
        )}
        <TrendingSection typeFilter={typeFilter} onSelect={go} />
      </div>
    );
  } else if (raw.trim().length < 2) {
    resultsContent = (
      <div className="flex items-center gap-3 px-4 py-6 text-sm text-ink-dim">
        <Search size={16} aria-hidden="true" />
        Type at least 2 characters to search movies and series
      </div>
    );
  } else if (isLoading || raw.trim() !== trimmed) {
    resultsContent = (
      <div className="space-y-1 py-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="flex items-center gap-3 px-4 py-2">
            <div className="shimmer h-14 w-9 rounded-ctl" />
            <div className="flex-1 space-y-2">
              <div className="shimmer h-4 w-2/5 rounded" />
              <div className="shimmer h-3 w-1/5 rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  } else if (error) {
    resultsContent = (
      <div className="px-4 py-6">
        <p className="text-sm font-medium text-ink">Search failed.</p>
        <p className="mt-1 text-sm text-ink-dim">
          {error instanceof Error
            ? error.message
            : "Something went wrong while searching TMDB."}
        </p>
        <button
          type="button"
          onClick={() => refetch()}
          className="mt-3 rounded-ctl bg-accent px-3.5 py-1.5 text-xs font-semibold text-canvas transition-colors duration-[250ms] ease-smooth hover:bg-white/80 max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
        >
          Try again
        </button>
      </div>
    );
  } else if (filteredResults.length === 0) {
    const typeText =
      typeFilter === "movie"
        ? "movies"
        : typeFilter === "tv"
          ? "TV shows"
          : "results";
    resultsContent = (
      <div className="px-4 py-6 text-sm text-ink-dim">
        <p className="text-ink">
          No {typeText} found for &ldquo;{trimmed}&rdquo;.
        </p>
        <p className="mt-1">
          {typeFilter !== "all"
            ? "Try switching the filter to All or search another title."
            : "Try another title."}
        </p>
      </div>
    );
  } else {
    resultsContent = (
      <>
        {groups.map((group) => (
          <Command.Group
            key={group.label}
            heading={
              <span className="block px-4 pb-1 pt-3 text-xs font-medium text-ink-dim">
                {group.label} · {group.items.length}
              </span>
            }
          >
            {group.items.map((item) => (
              <ResultRow
                key={`${item.mediaType}-${item.id}`}
                item={item}
                onSelect={go}
              />
            ))}
          </Command.Group>
        ))}
      </>
    );
  }

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md lg:items-start lg:pt-[10vh]"
      variants={BACKDROP_FADE}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Search movies and series"
        className="scope-search material-modal w-full max-h-[92dvh] overflow-y-auto rounded-t-[24px] pb-[env(safe-area-inset-bottom,0px)] lg:w-[810px] lg:max-w-[calc(100vw-3rem)] lg:rounded-[24px] lg:pb-0"
        variants={dialogVariants(isDesktop)}
        initial="initial"
        animate="animate"
        exit="exit"
        onKeyDown={onPanelKeyDown}
      >
        <Command
          shouldFilter={false}
          loop
          label="Search movies and series"
          className="flex flex-col overflow-hidden"
        >
          <div className="flex items-center gap-2 border-b border-hairline pl-4 pr-2.5 focus-within:ring-2 focus-within:ring-inset focus-within:ring-white/60">
            <Search size={16} aria-hidden="true" className="shrink-0 text-ink-dim" />
            <label htmlFor="command-search" className="sr-only">
              Search movies and series
            </label>
            <Command.Input
              id="command-search"
              ref={inputRef}
              autoFocus
              value={raw}
              onValueChange={setRaw}
              placeholder="Search movies and series"
              // iOS zooms any focused input under 16px, so touch keeps 16px text in a 44px field
              className="w-full min-w-0 bg-transparent py-4 text-base text-ink placeholder:text-ink-dim focus:outline-none max-lg:min-h-11 max-lg:text-base [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base"
            />
            {raw.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setRaw("");
                  inputRef.current?.focus();
                }}
                aria-label="Clear search"
                className="grid size-7 shrink-0 place-items-center rounded-full text-ink-dim transition-colors duration-[250ms] ease-smooth hover:bg-white/[0.08] hover:text-ink max-lg:size-11 [@media(pointer:coarse)]:size-11"
              >
                <X size={14} aria-hidden="true" />
              </button>
            )}
            <button type="button" onClick={onClose} aria-label="Close search"
              className="min-h-11 shrink-0 rounded-ctl px-2 text-sm font-semibold text-ink-dim transition-colors hover:text-white">
              Close
            </button>
          </div>

          <div
            role="radiogroup"
            aria-label="Filter results by type"
            className="flex items-center gap-1.5 border-b border-hairline px-4 py-2"
          >
            {FILTER_OPTIONS.map((option) => {
              const selected = typeFilter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => {
                    setTypeFilter(option.id);
                    inputRef.current?.focus();
                  }}
                  className={`rounded-ctl border px-3 py-1 text-xs font-medium transition-colors duration-[250ms] ease-smooth max-lg:min-h-11 max-lg:px-4 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 ${
                    selected
                      ? "border-white/25 bg-white/[0.14] text-ink"
                      : "border-hairline bg-white/[0.03] text-ink-dim hover:border-white/15 hover:bg-white/[0.08] hover:text-ink"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <Command.List className="max-h-[50vh] overflow-y-auto overscroll-contain [@media(pointer:coarse)]:max-h-[60dvh]">
            {resultsContent}
          </Command.List>
        </Command>

        {/* key caps are a desktop legend; touch has no keyboard to advertise */}
        <div className="hidden items-center justify-end gap-4 border-t border-hairline px-4 py-2.5 text-xs text-ink-dim lg:flex">
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd> to navigate
          </span>
          <span className="flex items-center gap-1">
            <Kbd>Enter</Kbd> to open
          </span>
          <span className="flex items-center gap-1">
            <Kbd>Esc</Kbd> to close
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function CommandPalette() {
  const commandOpen = useUIStore((state) => state.commandOpen);
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);

  const close = useCallback(() => setCommandOpen(false), [setCommandOpen]);

  useKeyboardShortcut("mod+k", () => setCommandOpen(!commandOpen));

  return (
    <AnimatePresence>
      {commandOpen && <PalettePanel key="command-palette" onClose={close} />}
    </AnimatePresence>
  );
}
