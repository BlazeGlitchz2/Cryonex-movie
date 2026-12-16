import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { ArrowUpRight, Check, ChevronDown, Star, X } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { useKeyboardShortcut } from "../../hooks/useKeyboardShortcut";
import { fetchHomeCataloguePage, fetchTrendingAll } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useSearchHistoryStore } from "../../store/useSearchHistoryStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { mergeCataloguePages, nextCataloguePage } from "../home/cataloguePages";
import { ThemeIcon } from "../shell/ThemeIcon";
import { ChoiceGroup } from "../shared/ChoiceGroup";
import TmdbImage from "../shared/TmdbImage";
import { standardQueryOptions } from "../shared/catalogueUtils";
import { containTab, useOverlayFocus, useSearchReturn, type SearchReturn } from "./overlays";
import { DeferredArt } from "./DeferredArt";
import "./finder.css";

const FILTER_OPTIONS = [
  { id: "all", label: "All" },
  { id: "movie", label: "Movies" },
  { id: "tv", label: "TV Shows" },
] as const;
const itemKey = (item: MediaItem) => `${item.mediaType}-${item.id}`;
const meta = (item: MediaItem) =>
  [item.mediaType === "tv" ? "TV Show" : "Movie", item.releaseYear].filter(Boolean).join(" · ");

function Recent({ pick }: { pick: (query: string) => void }) {
  const { recent, removeRecent, clearRecent } = useSearchHistoryStore();
  if (!recent.length) return null;
  return (
    <section className="find-recent" aria-label="Recent searches">
      <div>
        <h3>Recent searches</h3>
        <button type="button" aria-label="Clear recent searches" onClick={clearRecent}>Clear</button>
      </div>
      <div>
        {recent.map((term) => (
          <div key={term}>
            <button type="button" onClick={() => pick(term)}>{term}</button>
            <button type="button" aria-label={`Remove ${term} from recent searches`} onClick={() => removeRecent(term)}>
              <X size={13} aria-hidden />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

function Result({ item, active, onOpen, onMove }: {
  item: MediaItem;
  active: boolean;
  onOpen: () => void;
  onMove: () => void;
}) {
  const saved = useAppStore((s) => s.isInWatchlist(item.id, item.mediaType));
  return (
    <div role="option" id={`find-${itemKey(item)}`} aria-selected={active}
      onPointerMove={(e) => { if (!active && e.pointerType === "mouse") onMove(); }}
      onClick={onOpen}>
      <div className="find-poster">
        {item.posterPath && <DeferredArt path={item.posterPath} poster />}
      </div>
      <div className="find-title">
        <strong>{item.title}</strong>
        <span>{meta(item)}{saved && <><Check size={14} aria-hidden />My List</>}</span>
      </div>
      {item.voteAverage > 0 && <span className="find-rating">
        <Star size={13} fill="currentColor" aria-hidden /><span className="sr-only">TMDB </span>{item.voteAverage.toFixed(1)}
      </span>}
      <ArrowUpRight className="find-open" size={18} aria-hidden />
    </div>
  );
}

function Preview({ item, open }: { item: MediaItem; open: () => void }) {
  const art = item.backdropPath ?? item.posterPath;
  return (
    <aside className="find-preview" aria-label="Selected title">
      {art && <TmdbImage key={art} path={art} size="w780" alt="" width={780} height={439} className="find-art" />}
      <div>
        <span>{meta(item)}</span>
        <h2>{item.title}</h2>
        {item.overview && <p>{item.overview}</p>}
        <button type="button" data-action="primary" onClick={open}>View details <ArrowUpRight size={18} aria-hidden /></button>
      </div>
    </aside>
  );
}

function Finder({ previous, close }: { previous: SearchReturn | null; close: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const restoreY = useRef(previous?.scroll);
  const [raw, setRaw] = useState(previous?.raw ?? "");
  const [term, setTerm] = useState(raw.trim());
  const [type, setType] = useState<SearchReturn["type"]>(previous?.type ?? "all");
  const [year, setYear] = useState(previous?.year ?? "");
  const [selected, setSelected] = useState(previous?.selected ?? "");
  const profileId = useProfileStore((s) => s.activeProfileId);
  const text = raw.trim();
  const ready = text.length >= 2 && text === term;
  const trending = !text;

  useOverlayFocus(input);
  useEffect(() => {
    if (text === term) return;
    const timer = window.setTimeout(() => setTerm(text), 160);
    return () => window.clearTimeout(timer);
  }, [text, term]);

  const weekly = useQuery({
    queryKey: ["trending"], queryFn: fetchTrendingAll, enabled: trending,
    ...standardQueryOptions,
  });
  const search = useInfiniteQuery({
    // The new key aborts stale requests even during the debounce.
    queryKey: ["finder-pages", profileId, text],
    queryFn: ({ signal, pageParam }) => fetchHomeCataloguePage({ query: text, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: nextCataloguePage,
    enabled: ready,
    ...standardQueryOptions,
  });
  const folded = useMemo(() => mergeCataloguePages(search.data?.pages ?? []), [search.data]);
  const short = text.length === 1;
  const waiting = !short && (trending ? weekly.isPending : !ready || search.isPending);
  const query = trending ? weekly : search;
  const initialError = query.isError && !query.data;
  const all = !waiting && !short && !initialError ? (trending ? weekly.data ?? [] : folded.entries) : [];
  const more = useRef<HTMLDivElement>(null);
  const canLoad = !trending && ready && search.hasNextPage && !search.isFetching;
  const { fetchNextPage } = search;
  useEffect(() => {
    if (!canLoad || search.isFetchNextPageError || !folded.newOnLastPage || !more.current ||
        !list.current || typeof IntersectionObserver === "undefined") return;
    const obs = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void fetchNextPage({ cancelRefetch: false });
    }, { root: list.current, rootMargin: "0px 0px 145px" });
    obs.observe(more.current);
    return () => obs.disconnect();
  }, [canLoad, search.isFetchNextPageError, search.data?.pages.length, folded.newOnLastPage, fetchNextPage]);
  const years = [...new Set(all.flatMap((m) => m.releaseYear ? [m.releaseYear] : []))].sort((a,b) => b - a);
  // Preserve provider relevance across TV and film. Only filter real metadata.
  const matches = all.filter((m) => (type === "all" || type === m.mediaType) && (!year || String(m.releaseYear) === year));
  const index = Math.max(0, matches.findIndex((m) => itemKey(m) === selected));
  const current = matches[index];
  const resetList = () => {
    restoreY.current = undefined;
    setSelected("");
    if (list.current) list.current.scrollTop = 0;
  };
  const change = (value: string) => {
    setRaw(value);
    setYear("");
    resetList();
  };

  useLayoutEffect(() => {
    if (!current || !list.current || restoreY.current == null) return;
    list.current.scrollTop = restoreY.current;
    restoreY.current = undefined;
  }, [current]);

  function go(item: MediaItem) {
    if (text && !ready) return;
    if (ready) useSearchHistoryStore.getState().addRecent(text);
    useSearchReturn.setState({ ticket: {
      raw, type, year, profileId, selected: itemKey(item), scroll: list.current?.scrollTop ?? 0,
    } });
    useUIStore.getState().openDetail({ id: item.id, mediaType: item.mediaType });
  }
  function onKey(event: KeyboardEvent<HTMLInputElement>) {
    if (!current || event.nativeEvent.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      go(current);
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (event.key === "ArrowDown" && index === matches.length - 1 && canLoad) {
        void fetchNextPage({ cancelRefetch: false });
        return;
      }
      const next = (index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length;
      const key = itemKey(matches[next]);
      setSelected(key);
      document.getElementById("find-" + key)?.scrollIntoView({ block: "nearest" });
    }
  }

  const filter = type !== "all" || !!year;
  const heading = trending ? "Trending this week" : matches.length === 1 ? "1 result" : `${matches.length} results`;
  return (
    <div className="find-veil" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-label="Search movies and series"
        className={`scope-search material-modal find-room${current ? " has-match" : ""}`}
        onKeyDown={(e) => {
          if (e.key === "Escape" && !e.nativeEvent.isComposing && !e.defaultPrevented) { e.preventDefault(); close(); }
          containTab(e);
        }}>
        <div className="find-field">
          <ThemeIcon role="search" size={22} />
          <input id="command-search" ref={input} role="combobox" aria-autocomplete="list" aria-expanded={!!current}
            aria-label="Search movies and series" placeholder="Search movies and series"
            autoComplete="off" autoCapitalize="off" spellCheck={false}
            aria-controls="find-list" aria-activedescendant={current ? "find-" + itemKey(current) : undefined}
            value={raw} onChange={(e) => change(e.target.value)} onKeyDown={onKey} />
          {!!raw && <button type="button" aria-label="Clear search" onClick={() => { change(""); input.current?.focus(); }}>
            <X size={18} aria-hidden />
          </button>}
          <button type="button" aria-label="Close search" onClick={close}>Close</button>
        </div>
        <div className="find-filters">
          <ChoiceGroup label="Filter results by type" options={FILTER_OPTIONS} value={type}
            onChange={(value) => { setType(value); resetList(); }} />
          {(years.length > 1 || year) && <div className="find-year">
            <select aria-label="Release year" value={year} onChange={(e) => { setYear(e.target.value); resetList(); }}>
              <option value="">Year</option>
              {years.map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
            <ChevronDown size={14} aria-hidden />
          </div>}
        </div>
        <div ref={list} className="find-results">
          {trending && <Recent pick={(value) => { change(value); input.current?.focus(); }} />}
          {short ? <p className="find-message" role="status">Type at least 2 characters to search.</p>
            : waiting ? <div role="status" aria-busy="true" aria-label="Searching titles" className="find-message">
              {[0,1,2,3].map((i) => <div key={i} className="shimmer h-16 rounded-ctl" />)}
            </div>
            : initialError ? <div className="find-message" role="alert">
              <h3>{trending ? "Couldn’t load trending titles." : "Search failed."}</h3>
              <p>{query.error?.message}</p>
              <button type="button" data-action="secondary" onClick={() => void query.refetch()}>Try again</button>
            </div>
            : !current ? <div className="find-message" role="status">
              <h3>{trending ? "No trending titles found." : search.hasNextPage ? `No matches loaded for “${text}” yet.` : `No results for “${text}”.`}</h3>
              {filter ? <button type="button" data-action="secondary" onClick={() => {
                setType("all"); setYear(""); resetList(); input.current?.focus();
              }}>Show all types and years</button> : <p>Try another title or check the spelling.</p>}
            </div>
            : <h3 role="status">{heading}</h3>}
          <div id="find-list" role="listbox" aria-label="Titles">
            {matches.map((item) => <Result key={itemKey(item)} item={item} active={item === current}
              onOpen={() => go(item)} onMove={() => setSelected(itemKey(item))} />)}
          </div>
          {!trending && ready && search.hasNextPage && <div className="find-more" ref={more}>
            {search.isFetchNextPageError && <p role="alert">Couldn’t load more. The results above are still available.</p>}
            <button type="button" data-action="secondary" aria-disabled={!canLoad}
              onClick={() => { if (canLoad) void fetchNextPage({ cancelRefetch: false }); }}>
              {search.isFetchingNextPage ? "Loading…" : search.isFetchNextPageError ? "Retry more results" : "More results"}
            </button>
          </div>}
        </div>
        {current && <Preview item={current} open={() => go(current)} />}
        <footer aria-hidden><span><kbd>↑</kbd><kbd>↓</kbd> Navigate</span>
          <span><kbd>Enter</kbd> Open</span><span><kbd>Esc</kbd> Close</span>
        </footer>
      </div>
    </div>
  );
}

export default function CommandPalette() {
  const open = useUIStore((s) => s.commandOpen);
  const detail = useUIStore((s) => s.detail);
  const profile = useProfileStore((s) => s.activeProfileId);
  const previous = useSearchReturn((s) => s.ticket);
  useLayoutEffect(() => {
    if (previous && ((!detail && !open) || previous.profileId !== profile))
      useSearchReturn.setState({ ticket: null });
  }, [open, detail, previous, profile]);
  useEffect(() => () => { useSearchReturn.setState({ ticket: null }); }, []);
  useKeyboardShortcut("mod+k", () => {
    const ui = useUIStore.getState();
    if (!ui.sourcesOpen) useUIStore.setState({ commandOpen: !ui.commandOpen, detail: null });
  });
  return open && !detail
    ? <Finder key={profile} previous={previous?.profileId === profile ? previous : null}
        close={() => useUIStore.getState().setCommandOpen(false)} />
    : null;
}
