import type {
  Episode,
  Genre,
  MediaDetails,
  MediaItem,
  MediaType,
  TitleLogo,
  Video,
} from "../types/media";

const BASE_URL = "https://api.themoviedb.org/3";

export class TmdbError extends Error {
  // 4xx answers are final, so retrying them only wastes the player's time
  readonly retryable: boolean;

  constructor(message: string, retryable = true) {
    super(message);
    this.name = "TmdbError";
    this.retryable = retryable;
  }
}

function getApiKey(): string {
  const apiKey = import.meta.env.VITE_TMDB_API_KEY as string | undefined;
  if (!apiKey) {
    throw new TmdbError(
      "TMDB API key is missing. Set VITE_TMDB_API_KEY in your .env file.",
      false,
    );
  }
  return apiKey;
}

async function tmdbFetch<T>(
  path: string,
  params?: Record<string, string | number>,
  signal?: AbortSignal,
): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  url.searchParams.set("api_key", getApiKey());
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, String(value));
    }
  }

  const controller = new AbortController();
  const cancel = () => controller.abort();
  signal?.throwIfAborted();
  signal?.addEventListener("abort", cancel, { once: true });
  // a stalled request must fail into the retry path, not hold a skeleton forever
  const timeout = window.setTimeout(() => controller.abort(), 15000);
  let response: Response;
  try {
    response = await fetch(url, { signal: controller.signal });
  } catch {
    signal?.throwIfAborted();
    throw new TmdbError("Could not reach TMDB. Check your internet connection.");
  } finally {
    signal?.removeEventListener("abort", cancel);
    window.clearTimeout(timeout);
  }

  if (!response.ok) {
    throw new TmdbError(
      `TMDB request to ${path} failed with HTTP ${response.status}.`,
      response.status >= 500 || response.status === 429,
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw new TmdbError("TMDB returned a response that is not valid JSON.");
  }
}

interface RawMedia {
  id: number;
  media_type?: string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  overview: string;
  poster_path: string | null;
  backdrop_path: string | null;
  vote_average: number;
  genre_ids?: number[];
  vote_count?: number;
  original_language?: string;
  adult?: boolean;
}

interface RawListResponse {
  results: RawMedia[];
  total_pages?: number;
}

interface RawLogo {
  file_path: string;
  iso_639_1: string | null;
  vote_average: number;
}

interface RawCastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string | null;
}

interface RawSeason {
  id: number;
  season_number: number;
  name: string;
  episode_count: number;
  poster_path: string | null;
  overview: string;
}

interface RawDetails extends RawMedia {
  tagline: string | null;
  status: string;
  genres: Genre[];
  runtime?: number | null;
  episode_run_time?: number[];
  images?: { logos?: RawLogo[] };
  videos?: { results?: Video[] };
  credits?: { cast?: RawCastMember[]; crew?: { id: number; job: string; name: string }[] };
  similar?: { results?: RawMedia[] };
  recommendations?: { results?: RawMedia[] };
  seasons?: RawSeason[];
  number_of_seasons?: number;
  number_of_episodes?: number;
}

interface RawEpisode {
  id: number;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string;
  still_path: string | null;
  runtime: number | null;
  air_date: string | null;
  vote_average: number;
}

function toYear(date: string | undefined): number | null {
  if (!date) {
    return null;
  }
  const year = Number(date.slice(0, 4));
  return Number.isFinite(year) ? year : null;
}

// Extra catalogue metadata is optional: saved titles from older profiles don't
// carry it. No need to change storage or the public MediaItem contract.
export interface CatalogueItem extends MediaItem {
  voteCount?: number;
  originalLanguage?: string;
  releaseDate?: string;
  adult?: boolean;
}

export type RecommendationDetails = MediaDetails & CatalogueItem & {
  recommendations?: CatalogueItem[];
  director?: { id: number; name: string };
};

function toMediaItem(raw: RawMedia, mediaType: MediaType): CatalogueItem {
  const title = mediaType === "movie" ? raw.title : raw.name;
  const releaseDate =
    mediaType === "movie" ? raw.release_date : raw.first_air_date;
  return {
    id: raw.id,
    mediaType,
    title: title ?? "",
    overview: raw.overview,
    posterPath: raw.poster_path,
    backdropPath: raw.backdrop_path,
    voteAverage: raw.vote_average,
    voteCount: raw.vote_count,
    originalLanguage: raw.original_language,
    adult: raw.adult,
    releaseDate,
    releaseYear: toYear(releaseDate),
    genreIds: raw.genre_ids ?? [],
  };
}

function isMovieOrTv(
  raw: RawMedia,
): raw is RawMedia & { media_type: MediaType } {
  return raw.media_type === "movie" || raw.media_type === "tv";
}

function toTitleLogos(logos: RawLogo[]): TitleLogo[] {
  return logos
    .filter((logo) => logo.iso_639_1 === "en" || logo.iso_639_1 === null)
    .sort((a, b) => {
      if (a.iso_639_1 !== b.iso_639_1) {
        return a.iso_639_1 === "en" ? -1 : 1;
      }
      return b.vote_average - a.vote_average;
    })
    .map((logo) => ({ filePath: logo.file_path }));
}

export function tmdbImageUrl(
  path: string,
  size: "w342" | "w500" | "w780" | "w1280" | "original",
): string {
  // TMDB paths arrive with a leading slash already, so strip it to avoid // in the CDN URL
  return `https://image.tmdb.org/t/p/${size}/${path.replace(/^\/+/, "")}`;
}

async function fetchMediaList(
  path: string,
  mediaType: MediaType,
): Promise<MediaItem[]> {
  const data = await tmdbFetch<RawListResponse>(path);
  return data.results.map((raw) => toMediaItem(raw, mediaType));
}

export async function fetchTrendingAll(): Promise<MediaItem[]> {
  const data = await tmdbFetch<RawListResponse>("/trending/all/week");
  return data.results
    .filter(isMovieOrTv)
    .map((raw) => toMediaItem(raw, raw.media_type));
}

// Blend rank, not raw popularity scores. A title showing up in both windows
// has stronger evidence than a single-day spike; either feed can stand alone.
async function currentChart(type: MediaType): Promise<CatalogueItem[]> {
  const today = new Date().toISOString().slice(0, 10);
  const sources = await Promise.allSettled(["week", "day"].map(async (window) => {
    const data = await tmdbFetch<RawListResponse>(`/trending/${type}/${window}`);
    if (!Array.isArray(data?.results)) throw new TmdbError("TMDB returned an invalid chart.");
    return relatedItems(data.results, type);
  }));
  const candidates = new Map<number, { item: CatalogueItem; score: number }>();
  for (const [index, source] of sources.entries()) {
    if (source.status !== "fulfilled") continue;
    const seen = new Set<number>();
    source.value.forEach((item, rank) => {
      if (!Number.isSafeInteger(item.id) || item.id < 1 || !item.title.trim() || seen.has(item.id) ||
          !item.releaseDate || item.releaseDate > today || !item.releaseYear ||
          !Number.isSafeInteger(item.voteCount) || (item.voteCount ?? 0) < 50 ||
          !Number.isFinite(item.voteAverage) || item.voteAverage < 6.5 || item.voteAverage > 10) return;
      seen.add(item.id);
      const score = (candidates.get(item.id)?.score ?? 0) + (index === 0 ? 0.6 : 0.4) / (10 + rank);
      candidates.set(item.id, { item, score });
    });
  }
  const failure = sources.find((r) => r.status === "rejected");
  if (!candidates.size && failure) throw failure.reason;
  return [...candidates.values()].sort((a, b) => b.score - a.score).map((entry) => entry.item);
}

export async function fetchPopularMovies(): Promise<MediaItem[]> {
  return currentChart("movie");
}

export async function fetchTopRatedMovies(): Promise<MediaItem[]> {
  return fetchMediaList("/movie/top_rated", "movie");
}

export async function fetchUpcomingMovies(): Promise<MediaItem[]> {
  return fetchMediaList("/movie/upcoming", "movie");
}

export async function fetchPopularTv(): Promise<MediaItem[]> {
  return currentChart("tv");
}

export async function fetchTopRatedTv(): Promise<MediaItem[]> {
  return fetchMediaList("/tv/top_rated", "tv");
}

export async function fetchAiringTodayTv(): Promise<MediaItem[]> {
  return fetchMediaList("/tv/airing_today", "tv");
}

export async function searchMulti(query: string, signal?: AbortSignal): Promise<MediaItem[]> {
  const data = await tmdbFetch<RawListResponse>("/search/multi", { query }, signal);
  return data.results
    .filter(isMovieOrTv)
    .map((raw) => toMediaItem(raw, raw.media_type));
}

function relatedItems(items: RawMedia[] | undefined, mediaType: MediaType) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && !item.adult && (!item.media_type || item.media_type === mediaType))
    .map((item) => toMediaItem(item, mediaType));
}

export async function fetchDirectedMovies(id: number, signal?: AbortSignal) {
  const credits = await tmdbFetch<{ crew?: (RawMedia & { job?: string })[] }>(
    `/person/${id}/movie_credits`, undefined, signal,
  );
  return relatedItems(credits.crew?.filter((credit) => credit.job === "Director"), "movie");
}

export async function fetchMediaDetails(
  mediaType: MediaType,
  id: number,
  signal?: AbortSignal,
): Promise<RecommendationDetails> {
  // TMDB expects the literal string "null" to include language-neutral logos.
  const raw = await tmdbFetch<RawDetails>(`/${mediaType}/${id}`, {
    append_to_response: "images,videos,credits,similar,recommendations",
    include_image_language: "en,null",
  }, signal);
  const runtime =
    mediaType === "movie"
      ? raw.runtime ?? null
      : raw.episode_run_time?.find((minutes) => minutes > 0) ?? null;
  const director = mediaType === "movie" ? raw.credits?.crew?.find((member) =>
    member.job === "Director" && member.name?.trim() && Number.isSafeInteger(member.id) && member.id > 0) : undefined;
  return {
    ...toMediaItem(raw, mediaType),
    director: director ? { id: director.id, name: director.name } : undefined,
    genreIds: raw.genres.map((genre) => genre.id),
    tagline: raw.tagline || null,
    runtime,
    genres: raw.genres,
    titleLogos: toTitleLogos(raw.images?.logos ?? []),
    videos: raw.videos?.results ?? [],
    cast: (raw.credits?.cast ?? []).slice(0, 15).map((member) => ({
      id: member.id,
      name: member.name,
      character: member.character,
      profilePath: member.profile_path,
    })),
    similar: relatedItems(raw.similar?.results, mediaType),
    recommendations: relatedItems(raw.recommendations?.results, mediaType),
    seasons: (raw.seasons ?? []).map((season) => ({
      id: season.id,
      seasonNumber: season.season_number,
      name: season.name,
      episodeCount: season.episode_count,
      posterPath: season.poster_path,
      overview: season.overview,
    })),
    numberOfSeasons: raw.number_of_seasons ?? 0,
    numberOfEpisodes: raw.number_of_episodes ?? 0,
    status: raw.status,
  };
}

export async function fetchSeasonEpisodes(
  tvId: number,
  seasonNumber: number,
): Promise<Episode[]> {
  const data = await tmdbFetch<{ episodes: RawEpisode[] }>(
    `/tv/${tvId}/season/${seasonNumber}`,
  );
  return data.episodes.map((episode) => ({
    id: episode.id,
    seasonNumber: episode.season_number,
    episodeNumber: episode.episode_number,
    name: episode.name,
    overview: episode.overview,
    stillPath: episode.still_path,
    runtime: episode.runtime,
    airDate: episode.air_date,
    voteAverage: episode.vote_average,
  }));
}

export async function fetchGenres(mediaType: MediaType): Promise<Genre[]> {
  const data = await tmdbFetch<{ genres: Genre[] }>(
    `/genre/${mediaType}/list`,
  );
  return data.genres;
}

export async function fetchByGenre(
  mediaType: MediaType,
  genreId: number,
): Promise<MediaItem[]> {
  return tmdbFetch<RawListResponse>(`/discover/${mediaType}`, {
    with_genres: genreId,
    sort_by: "popularity.desc",
    "vote_count.gte": 50,
  }).then((data) => data.results.map((raw) => toMediaItem(raw, mediaType)));
}

interface AnimeRequest {
  mediaType: MediaType;
  page: number;
  query?: string;
  sort?: "popular" | "top" | "new";
  genre?: number;
}

// TMDB has no single "anime" type. Use the intersection of animation and
// original Japanese audio. Search doesn't accept Discover filters, so enforce
// the same rule locally and keep its upstream page numbers even on empty pages.
export async function fetchAnime(
  { mediaType, page, query = "", sort = "popular", genre }: AnimeRequest,
  signal?: AbortSignal,
): Promise<{ items: MediaItem[]; page: number; totalPages: number }> {
  if (!Number.isInteger(page) || page < 1 || page > 500) {
    throw new TmdbError("Select an anime page between 1 and 500.", false);
  }
  const today = new Date().toISOString().slice(0, 10);
  const dateField = mediaType === "movie" ? "primary_release_date" : "first_air_date";
  const params: Record<string, string | number> = { page, include_adult: "false" };
  const term = query.trim();
  if (term) {
    params.query = term;
  } else {
    params.with_genres = genre && genre !== 16 ? `16,${genre}` : 16;
    params.with_original_language = "ja";
    params[dateField + ".lte"] = today;
    params.sort_by = sort === "new" ? dateField + ".desc"
      : sort === "top" ? "vote_average.desc" : "popularity.desc";
    if (sort === "top") params["vote_count.gte"] = 50;
  }
  const data = await tmdbFetch<RawListResponse>(
    `/${term ? "search" : "discover"}/${mediaType}`, params, signal,
  );
  if (!Array.isArray(data?.results)) throw new TmdbError("TMDB returned an invalid anime catalogue.");
  const seen = new Set<number>();
  const items = relatedItems(data.results, mediaType).filter((item) => {
    if (!item.title.trim() || !Number.isSafeInteger(item.id) || item.id < 1 || seen.has(item.id) ||
        item.originalLanguage !== "ja" || !item.genreIds.includes(16) ||
        (genre && !item.genreIds.includes(genre)) || (item.releaseDate && item.releaseDate > today)) return false;
    seen.add(item.id);
    return true;
  });
  return { items, page, totalPages: Math.max(page, Math.min(500, data.total_pages ?? page)) };
}

export async function fetchHomeCataloguePage(
  { mediaType, page, query = "", genre }: { mediaType?: MediaType; page: number; query?: string; genre?: number },
  signal?: AbortSignal,
): Promise<{ items: MediaItem[]; page: number; totalPages: number }> {
  if (!Number.isInteger(page) || page < 1 || page > 500 || (!mediaType && !query.trim())) {
    throw new TmdbError("Choose a catalogue or enter a search term.", false);
  }
  const term = query.trim();
  const params: Record<string, string | number> = { page, include_adult: "false" };
  if (term) params.query = term;
  else {
    params.sort_by = "popularity.desc";
    if (genre && Number.isSafeInteger(genre) && genre > 0) params.with_genres = genre;
    params[mediaType === "movie" ? "primary_release_date.lte" : "first_air_date.lte"] = new Date().toISOString().slice(0, 10);
    params["vote_count.gte"] = 10;
  }
  const data = await tmdbFetch<RawListResponse>(
    `/${term ? "search" : "discover"}/${mediaType ?? "multi"}`, params, signal,
  );
  if (!Array.isArray(data?.results)) throw new TmdbError("TMDB returned an invalid catalogue.");
  const valid = data.results.filter((item) => item && !item.adult && Number.isSafeInteger(item.id) && item.id > 0);
  const items = (
    mediaType ? relatedItems(valid, mediaType) :
      valid.filter(isMovieOrTv).map((item) => toMediaItem(item, item.media_type))
  ).filter((item) => item.title.trim());
  const last = Number.isSafeInteger(data.total_pages) ? data.total_pages! : page;
  return { items, page, totalPages: Math.max(page, Math.min(500, last)) };
}
