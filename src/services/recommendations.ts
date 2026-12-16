import type { ContinueWatchingEntry, EpisodeProgressEntry, MediaItem, MediaType, WatchlistEntry } from "../types/media";
import type { CatalogueItem, RecommendationDetails } from "./tmdb";
import { RESUME_MIN_SECONDS } from "./watchProgress";

type Title = Pick<MediaItem, "mediaType" | "id" | "title">;
const key = (item: Title) => item.mediaType + ":" + item.id;

export interface RecommendationOptions {
  liked?: MediaItem[];
  hidden?: MediaItem[];
  mediaType?: MediaType;
  limit?: number;
}

interface Seed extends Title {
  weight: number;
  signal: "like" | "watched" | "saved" | "detail";
  genreIds: number[];
}

export interface RecommendationFeed {
  label: string;
  items: CatalogueItem[];
}

export interface Recommendation {
  item: CatalogueItem;
  personalized: boolean;
  reason: string;
  source: "catalogue" | "similar" | "recommendations" | "director";
}

interface TasteProfile {
  seeds: Seed[];
  excluded: Set<string>;
  hidden: CatalogueItem[];
}

function validTitle(item: Title) {
  return (item.mediaType === "movie" || item.mediaType === "tv") &&
    Number.isSafeInteger(item.id) && item.id > 0 && !!item.title?.trim();
}

// A visit to the player is not a vote. A five-second bookmark belongs in
// Continue Watching but isn't enough evidence to recommend more of the same.
function watchStrength(entry: ContinueWatchingEntry | EpisodeProgressEntry) {
  if (entry.finished) return 0.87;
  const seconds = entry.positionSeconds ?? 0;
  if (seconds < 120) return 0;
  const fraction = entry.durationSeconds ? seconds / entry.durationSeconds : 0;
  if (fraction >= 0.6) return 0.8;
  if (fraction >= 0.25 || seconds >= 600) return 0.61;
  return 0;
}

export function tasteProfile(
  { liked = [], hidden = [], mediaType }: RecommendationOptions,
  watchlist: WatchlistEntry[],
  history: ContinueWatchingEntry[],
  episodes: Record<string, EpisodeProgressEntry>,
): TasteProfile {
  const blocked = new Set(hidden.map(key));
  const excluded = new Set(blocked);
  const signals = new Map<string, Seed>();
  const add = (title: Title, signal: Seed["signal"], strength: number, index: number, genreIds: number[] = []) => {
    const id = key(title);
    excluded.add(id);
    if (!strength || blocked.has(id) || !validTitle(title) || (mediaType && title.mediaType !== mediaType)) return;
    const weight = strength / (1 + 0.08 * index);
    if ((signals.get(id)?.weight ?? 0) >= weight) return;
    signals.set(id, { id: title.id, title: title.title, mediaType: title.mediaType, signal, weight, genreIds });
  };
  liked.forEach((item, i) => add(item, "like", 1, i, item.genreIds));
  // A series counts once regardless of episode count. Ignore orphaned
  // progress and don't revive a bookmark reset on the current episode.
  const latest = new Map(history.map((entry) => [key(entry), entry]));
  const prior = new Map<string, number>();
  for (const entry of Object.values(episodes)) {
    if (entry.mediaType !== "tv") continue;
    const id = key(entry);
    const parent = latest.get(id);
    if (!parent || (entry.season === parent.season && entry.episode === parent.episode)) continue;
    prior.set(id, Math.max(prior.get(id) ?? 0, watchStrength(entry)));
    if (entry.finished || entry.positionSeconds >= RESUME_MIN_SECONDS) excluded.add(id);
  }
  let watchedIndex = 0;
  history.forEach((entry) => {
    const strength = Math.max(watchStrength(entry), prior.get(key(entry)) ?? 0);
    if (strength) add(entry, "watched", strength, watchedIndex++);
    else if ((entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS) excluded.add(key(entry));
  });
  watchlist.forEach((item, i) => add(item, "saved", 0.54, i));
  const seeds = [...signals.values()].sort((a, b) => b.weight - a.weight);
  // Reserve room for more than one kind of signal. Bound the number of
  // TMDB lookups even for profiles with years of history.
  const firstOfKind = new Map<Seed["signal"], Seed>();
  for (const seed of seeds) if (!firstOfKind.has(seed.signal)) firstOfKind.set(seed.signal, seed);
  return { excluded, hidden, seeds: [...new Set([...firstOfKind.values(), ...seeds])].slice(0, 4) };
}

// Shrink small samples toward a neutral 6.5/10. One perfect vote should
// never outrank thousands of good votes just because of an average.
function quality(item: CatalogueItem) {
  const votes = Math.max(0, item.voteCount ?? 0);
  const rating = item.voteAverage;
  if (!Number.isFinite(votes) || !Number.isFinite(rating) || rating <= 0 || rating > 10) return -0.2;
  return (rating - 6.5) * votes / (votes + 120);
}

function overlap(a: number[], b: number[]) {
  if (!a.length || !b.length) return 0;
  const shared = a.filter((genre) => b.includes(genre)).length;
  return 2 * shared / (a.length + b.length);
}

// A simple prefix penalty spreads numbered or subtitled follow-ups apart.
// Never use this heuristic to remove a film (remakes can share a name).
function family(title: string) {
  return title.split(":")[0].replace(/\s+(?:part )?(?:[1-9]\d?|II|III|IV|V|VI|VII|VIII|IX|X)$/i, "").trim().toLowerCase();
}

interface Candidate {
  item: CatalogueItem;
  label: string;
  priority: number;
}
interface Scored extends Recommendation {
  score: number;
  anchor: string;
  family: string;
}

export function rankRecommendations(
  profile: TasteProfile,
  details: RecommendationDetails[],
  feeds: RecommendationFeed[],
  { mediaType, limit = 12 }: Pick<RecommendationOptions, "mediaType" | "limit"> = {},
  filmographies?: ReadonlyMap<number, CatalogueItem[]>,
): Recommendation[] {
  const today = new Date().toISOString().slice(0, 10);
  const candidates = new Map<string, Candidate>();
  function add(item: CatalogueItem, label: string, index: number) {
    if (!validTitle(item) || item.adult || (mediaType && item.mediaType !== mediaType) ||
        (item.releaseDate && item.releaseDate > today) || (item.releaseYear && item.releaseYear > Number(today.slice(0, 4)))) return;
    const id = key(item);
    const priority = 1 / Math.sqrt(index + 1);
    const old = candidates.get(id);
    if (!old || (label && (!old.label || old.priority < priority))) candidates.set(id, { item, label, priority });
  }
  for (const feed of feeds) feed.items.forEach((item, i) => add(item, feed.label, i));
  // Join by the full identity, never by array order. Delayed responses for
  // a previous profile must not leak seeds or recommendations into this one.
  const evidence = profile.seeds.map((seed) => {
    const detail = details.find((row) => key(row) === key(seed));
    const links = new Map<string, { source: "recommendations" | "similar"; affinity: number }>();
    for (const source of ["recommendations", "similar"] as const) {
      (detail?.[source] ?? []).forEach((item: CatalogueItem, index: number) => {
        if (item.mediaType !== seed.mediaType) return;
        add(item, "", index);
        if (links.has(key(item))) return;
        const affinity = (source === "recommendations" ? 0.87 : 0.42) / (1 + index * 0.035);
        links.set(key(item), { source, affinity });
      });
    }
    const director = seed.mediaType === "movie" ? detail?.director : undefined;
    const directed = new Set<string>();
    if (director) {
      for (const film of filmographies?.get(director.id) ?? []) {
        if (film.mediaType !== "movie" || !overlap(detail?.genreIds ?? [], film.genreIds)) continue;
        // Credits have no chart rank. Never turn API array order into a ranking signal.
        add(film, "", 0);
        directed.add(key(film));
      }
    }
    const metadata = detail ?? candidates.get(key(seed))?.item;
    return { seed, detail, links, director, directed, genres: metadata?.genreIds ?? seed.genreIds, language: metadata?.originalLanguage };
  });
  const sharedGenres = new Set<number>();
  for (const { genres } of evidence) {
    for (const genre of genres) {
      if (evidence.filter((e) => e.genres.includes(genre)).length >= 2) sharedGenres.add(genre);
    }
  }
  const scored: Scored[] = [];
  for (const [id, { item, label, priority }] of candidates) {
    if (profile.excluded.has(id)) continue;
    const matches = evidence.flatMap(({ seed, detail, links, director, directed, genres, language }) => {
      if (seed.mediaType !== item.mediaType) return [];
      const edge = links.get(id);
      const genre = overlap(genres, item.genreIds);
      const shared = detail?.genres?.find((g) => item.genreIds.includes(g.id));
      // Never describe a title as a match on language alone, nor on one
      // incidental genre in a broad list.
      const sameDirector = director && directed.has(id);
      const sharedCount = genres.filter((genreId) => item.genreIds.includes(genreId)).length;
      if (!edge && !sameDirector && (genre < 0.5 || sharedCount < 2)) return [];
      if (edge && !sameDirector && genres.length && item.genreIds.length && !genre) return [];
      const affinity = (edge?.affinity ?? 0) + (sameDirector ? (edge ? 0.32 : 0.62) : 0)
        + genre * 0.50 + (language && language === item.originalLanguage ? 0.07 : 0);
      const reason = sameDirector ? `From ${director.name}, director of ${seed.title}`
        : !edge ? (shared ? `Shares ${shared.name} with ${seed.title}` : "Genre match with " + seed.title)
        : seed.signal === "like" ? "Because you liked " + seed.title
        : seed.signal === "watched" ? "Because you watched " + seed.title
        : seed.signal === "saved" ? "Like " + seed.title + " on your list"
        : edge.source === "similar" ? "Similar on TMDB" : "Recommended on TMDB";
      return [{ anchor: key(seed), weight: seed.weight * affinity, reason, source: sameDirector ? "director" as const : edge?.source }];
    }).sort((a, b) => b.weight - a.weight);
    const strongest = matches[0];
    if (!strongest && !label) continue;
    // Independent matches add confidence without letting many weak matches
    // swamp one strong one. Hiding is a hard veto on that title, not its genre.
    const affinity = (strongest?.weight ?? 0) + 0.35 * (matches[1]?.weight ?? 0) + 0.15 * (matches[2]?.weight ?? 0);
    const consensus = strongest && item.genreIds.some((genre) => sharedGenres.has(genre)) ? 0.24 : 0;
    const negative = profile.hidden.slice(0, 12).reduce((max, other) =>
      other.mediaType === item.mediaType ? Math.max(max, overlap(other.genreIds, item.genreIds)) : max, 0);
    // Let a well-reviewed neighbour beat an incidental similarity, but
    // cap the rating boost so a popular unrelated title cannot win on
    // votes alone. Missing vote counts in older caches remain neutral.
    const confidence = Math.min(profile.seeds.length ? 1.45 : 2.5, quality(item));
    const sparse = item.voteCount != null ? 0.16 * 100 / (100 + Math.max(0, item.voteCount)) : 0;
    scored.push({
      item, family: family(item.title), personalized: !!strongest, reason: strongest?.reason ?? label,
      source: strongest?.source ?? "catalogue", anchor: strongest?.anchor ?? "",
      score: affinity + consensus + confidence * 0.30 + priority * 0.07 - negative * 0.22 - sparse,
    });
  }
  // Greedy re-ranking discourages long runs of the same genre, franchise or
  // anchor title. A sparse catalogue still returns every real option.
  const result: Scored[] = [];
  while (scored.length && result.length < Math.min(limit, 40)) {
    let winner = 0;
    let best = -Infinity;
    for (const [i, pick] of scored.entries()) {
      let score = pick.score;
      if (!profile.seeds.length && !mediaType) {
        const balance = result.reduce((n, prev) => n + (prev.item.mediaType === pick.item.mediaType ? 1 : -1), 0);
        if (balance > 0) score -= Math.min(balance, 3) * 0.16;
      }
      for (const previous of result.slice(-3)) {
        if (previous.item.mediaType !== pick.item.mediaType) continue;
        score -= 0.10 * overlap(pick.item.genreIds, previous.item.genreIds);
        if (pick.anchor && pick.anchor === previous.anchor) score -= 0.08;
      }
      for (const previous of result.slice(-5)) {
        if (pick.family && pick.family === previous.family && pick.item.mediaType === previous.item.mediaType) score -= 0.45;
      }
      if (score > best) { best = score; winner = i; }
    }
    result.push(scored.splice(winner, 1)[0]);
  }
  return result.map(({ item, reason, personalized, source }) => ({ item, reason, personalized, source }));
}

// The shorter shelf is intentional: generic filler is not a recommendation.
// Use labelled public picks only when there is no credible personal evidence.
export function homePicks(ranked: Recommendation[], limit = 12) {
  const credible = ranked.filter(({ item }) =>
    (item.voteCount ?? 0) >= 50 && item.voteAverage >= 6.5 && item.voteAverage <= 10 && item.releaseYear);
  const personal = credible.filter((pick) => pick.personalized);
  return (personal.length ? personal : credible).slice(0, limit);
}

export function relatedPicks(title: RecommendationDetails, hidden: MediaItem[]) {
  const seed: Seed = { ...title, signal: "detail", weight: 1 };
  const excluded = new Set([key(title), ...hidden.map(key)]);
  return homePicks(rankRecommendations({ seeds: [seed], excluded, hidden }, [title], [], { limit: 40 }));
}
