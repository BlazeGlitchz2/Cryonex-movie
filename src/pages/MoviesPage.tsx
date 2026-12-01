import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import {
  MediaRow,
  queryErrorMessage,
  standardQueryOptions,
} from "../components/shared/MediaRow";
import {
  fetchByGenre,
  fetchGenres,
  fetchPopularMovies,
  fetchTopRatedMovies,
  fetchUpcomingMovies,
} from "../services/tmdb";
import type { Genre } from "../types/media";

const chipClass = (active: boolean) =>
  `shrink-0 rounded-ctl border px-3.5 py-1.5 text-sm transition-[color,background-color,border-color,transform] duration-250 ease-in-out active:scale-[0.96] max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11 ${
    active
      ? "border-transparent bg-accent font-medium text-canvas"
      : "border-hairline bg-surface text-ink-dim hover:border-white/15 hover:text-ink"
  }`;

function useScrollEdges(ref: RefObject<HTMLDivElement | null>) {
  const [edges, setEdges] = useState({ canLeft: false, canRight: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      setEdges({
        canLeft: el.scrollLeft > 4,
        canRight: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
      });
    };
    const scheduleUpdate = () => {
      if (raf === 0) {
        raf = requestAnimationFrame(update);
      }
    };
    update();
    el.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [ref]);

  return edges;
}

function GenreChips({
  genres,
  activeId,
  onSelect,
}: {
  genres: Genre[];
  activeId: number | null;
  onSelect: (id: number | null) => void;
}) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const { canLeft, canRight } = useScrollEdges(scrollerRef);

  const scrollChips = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * 260, behavior: "smooth" });
  };

  return (
    <div className="relative mt-4">
      <div
        ref={scrollerRef}
        role="group"
        aria-label="Browse movies by genre"
        className="flex gap-2 overflow-x-auto overflow-y-hidden overscroll-x-contain max-sm:-mx-4 max-sm:px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          onClick={() => onSelect(null)}
          aria-pressed={activeId === null}
          className={chipClass(activeId === null)}
        >
          All
        </button>
        {genres.map((genre) => (
          <button
            key={genre.id}
            type="button"
            onClick={() => onSelect(genre.id)}
            aria-pressed={activeId === genre.id}
            className={chipClass(activeId === genre.id)}
          >
            {genre.name}
          </button>
        ))}
      </div>
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 left-0 w-12 bg-gradient-to-r from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
          canLeft ? "opacity-100" : "opacity-0"
        }`}
      />
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
          canRight ? "opacity-100" : "opacity-0"
        }`}
      />
      {canLeft && (
        <button
          type="button"
          onClick={() => scrollChips(-1)}
          aria-label="Scroll genres backward"
          className="touch-hide material-dock absolute -left-2 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink transition-colors duration-250 hover:bg-white/15 [@media(pointer:coarse)]:size-11"
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
      )}
      {canRight && (
        <button
          type="button"
          onClick={() => scrollChips(1)}
          aria-label="Scroll genres forward"
          className="touch-hide material-dock absolute -right-2 top-1/2 z-10 grid size-8 -translate-y-1/2 place-items-center rounded-full text-ink transition-colors duration-250 hover:bg-white/15 [@media(pointer:coarse)]:size-11"
        >
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function MoviesPage() {
  const [genreId, setGenreId] = useState<number | null>(null);
  const genres = useQuery({
    queryKey: ["genres", "movie"],
    queryFn: () => fetchGenres("movie"),
    ...standardQueryOptions,
  });
  const byGenre = useQuery({
    queryKey: ["by-genre", "movie", genreId],
    queryFn: () => fetchByGenre("movie", genreId as number),
    enabled: genreId !== null,
    ...standardQueryOptions,
  });
  const popular = useQuery({
    queryKey: ["popular-movies"],
    queryFn: fetchPopularMovies,
    ...standardQueryOptions,
  });
  const upcoming = useQuery({
    queryKey: ["upcoming-movies"],
    queryFn: fetchUpcomingMovies,
    ...standardQueryOptions,
  });
  const topRated = useQuery({
    queryKey: ["top-rated-movies"],
    queryFn: fetchTopRatedMovies,
    ...standardQueryOptions,
  });
  const activeGenreName =
    genres.data?.find((genre) => genre.id === genreId)?.name ?? "";

  return (
    <div className="px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-extrabold text-ink">
          Movies
        </h1>
        {genreId !== null && (
          <div className="flex items-center gap-3">
            {byGenre.data && (
              <span className="text-sm text-ink-dim">
                {byGenre.data.length} {activeGenreName} title
                {byGenre.data.length === 1 ? "" : "s"}
              </span>
            )}
            <button
              type="button"
              onClick={() => setGenreId(null)}
              className="inline-flex items-center gap-1.5 rounded-ctl border border-hairline bg-surface px-3 py-1.5 text-xs font-medium text-ink-dim transition-colors duration-250 hover:border-white/20 hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
            >
              <X size={13} aria-hidden="true" />
              Clear
            </button>
          </div>
        )}
      </div>
      {genres.isPending && (
        <div className="mt-4 flex gap-2 overflow-hidden pb-1" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="shimmer h-9 w-20 shrink-0 rounded-ctl max-lg:h-11 [@media(pointer:coarse)]:h-11" />
          ))}
        </div>
      )}
      {genres.isError && (
        <p className="mt-4 text-sm text-ink-dim">
          Genres could not load. {queryErrorMessage(genres.error)} The rows
          below still work.
        </p>
      )}
      {genres.data && (
        <GenreChips
          genres={genres.data}
          activeId={genreId}
          onSelect={setGenreId}
        />
      )}
      <div className="mt-8 space-y-8">
        {genreId !== null && (
          <MediaRow
            title={activeGenreName}
            items={byGenre.data ?? []}
            loading={byGenre.isLoading}
            error={queryErrorMessage(byGenre.error)}
            hideWhenEmpty={false}
          />
        )}
        <MediaRow
          title="Popular Movies"
          items={popular.data ?? []}
          loading={popular.isLoading}
          error={queryErrorMessage(popular.error)}
        />
        <MediaRow
          title="Upcoming Movies"
          items={upcoming.data ?? []}
          loading={upcoming.isLoading}
          error={queryErrorMessage(upcoming.error)}
        />
        <MediaRow
          title="Top Rated Movies"
          items={topRated.data ?? []}
          loading={topRated.isLoading}
          error={queryErrorMessage(topRated.error)}
        />
      </div>
    </div>
  );
}

export default MoviesPage;
