import { useInfiniteQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fetchAnime, fetchHomeCataloguePage } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import type { MediaItem, MediaType } from "../../types/media";
import { queryErrorMessage, standardQueryOptions } from "../shared/catalogueUtils";
import type { HomeSection } from "./HomeCatalogueTypes";
import "./home-catalogue.css";
import { CatalogueEnd } from "./CatalogueEnd";

export const homeSections = [
  ["home", "Home"], ["movies", "Movies"], ["series", "Series"], ["anime", "Anime"],
  ["search", "Search"], ["list", "My List"],
] as const satisfies ReadonlyArray<readonly [HomeSection, string]>;

type SearchFormat = "all" | "movie" | "tv" | "anime";

export function useHomeCatalogue(section: HomeSection, autoPage = true) {
  const [query, setQuery] = useState("");
  const [settled, setSettled] = useState("");
  const [format, setFormat] = useState<SearchFormat>("all");
  const [animeType, setAnimeType] = useState<MediaType>("tv");
  const watchlist = useAppStore((s) => s.watchlist);
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(query.trim()), 230);
    return () => window.clearTimeout(timer);
  }, [query]);

  const isSearch = section === "search";
  const term = isSearch ? settled : "";
  const anime = section === "anime" || (isSearch && format === "anime");
  const mediaType = section === "movies" ? "movie" : section === "series" ? "tv" :
    anime ? animeType : isSearch && (format === "movie" || format === "tv") ? format : undefined;
  const waiting = isSearch && query.trim() !== settled;
  const state = useInfiniteQuery({
    ...standardQueryOptions,
    queryKey: ["home-catalogue", anime ? "anime" : "catalogue", mediaType ?? "all", term],
    enabled: !waiting && (section === "movies" || section === "series" || section === "anime" || (isSearch && !!term)),
    initialPageParam: 1,
    queryFn: ({ pageParam: page, signal }) => anime ?
      fetchAnime({ mediaType: mediaType ?? "tv", page, query: term }, signal) :
      fetchHomeCataloguePage({ mediaType, page, query: term }, signal),
    getNextPageParam: (last) => last.page < last.totalPages ? last.page + 1 : undefined,
  });
  const entries = useMemo<MediaItem[]>(() => {
    if (section === "list") return watchlist.map((entry) => ({ ...entry, genreIds: [] }));
    if (section === "home" || (isSearch && (!term || waiting))) return [];
    const seen = new Set<string>();
    return (state.data?.pages ?? []).flatMap((page) => page.items).filter((item) => {
      const key = `${item.mediaType}:${item.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [section, isSearch, term, waiting, state.data, watchlist]);

  const search = isSearch || anime ? (
    <div className="cx-catalogue-search">
      {isSearch && <>
        <label className="cx-catalogue-field">
          <Search size={18} aria-hidden="true" />
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)}
            placeholder="Search movies, series and anime" aria-label="Search movies, series and anime" maxLength={120} />
        </label>
        <select aria-label="Search format" value={format} onChange={(event) => setFormat(event.target.value as SearchFormat)}>
          <option value="all">All titles</option><option value="movie">Movies</option>
          <option value="tv">Series</option><option value="anime">Anime</option>
        </select>
      </>}
      {anime && <select aria-label="Anime format" value={animeType} onChange={(event) => setAnimeType(event.target.value as MediaType)}>
        <option value="tv">Anime series</option><option value="movie">Anime films</option>
      </select>}
    </div>
  ) : undefined;

  const load = () => { if (state.hasNextPage && !state.isFetching) void state.fetchNextPage({ cancelRefetch: false }); };
  const queryStatus = (() => {
    if (section === "home") return null;
    if (section === "list") return entries.length ? null : <p>No saved titles yet. Add a title from its details.</p>;
    if (isSearch && !query.trim()) return <p>Enter a title to search the catalogue.</p>;
    if (waiting || state.isPending) return <p role="status">Looking up titles…</p>;
    if (state.isError && !state.data) return (
      <div className="cx-catalogue-end" role="alert"><p>{queryErrorMessage(state.error) ?? "Could not load the catalogue."}</p>
        <button type="button" onClick={() => void state.refetch()}>Try again</button></div>
    );
    if (!entries.length) return <p>{state.hasNextPage ? "No matching titles on this page. Try loading more." : "No titles found. Try a different search or category."}</p>;
    return null;
  })();
  const pagination = (
    <div className="cx-catalogue-status">
      {queryStatus}
      {section !== "home" && section !== "list" && !waiting && state.data && !(isSearch && !term) && (entries.length > 0 || state.hasNextPage) && (
        <CatalogueEnd key={`${section}:${mediaType}:${term}`} hasNext={state.hasNextPage} fetching={state.isFetchingNextPage}
          error={state.isFetchNextPageError ? queryErrorMessage(state.error) ?? "Could not load more titles." : null}
          automatic={entries.length > 0 && autoPage} load={load} />
      )}
    </div>
  );
  return { entries, search, pagination };
}
