import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    return next(id.startsWith(".") && !/\.\w+$/.test(id) ? id + ".ts" : id, context);
  },
});

const { tasteProfile, rankRecommendations, relatedPicks } = await import("../src/services/recommendations.ts");
const movie = (id, attrs = {}) => ({
  id, title: "Film " + id, mediaType: "movie", originalLanguage: "en", voteAverage: 7.5,
  voteCount: 800, genreIds: [878, 53], releaseYear: 2020, ...attrs,
});
const tv = (id, attrs = {}) => movie(id, { mediaType: "tv", title: "Show " + id, ...attrs });
const profile = (options = {}, saved = [], watched = [], episodes = {}) => tasteProfile(options, saved, watched, episodes);
const feed = (...items) => [{ label: "Trending this week", items }];
const ids = (picks) => picks.map(({ item }) => item.mediaType + item.id);

test("new viewer: votes temper perfect one-vote scores, no fabricated personalized claims", () => {
  const items = [movie(1, { voteAverage: 10, voteCount: 1 }), movie(2, { voteAverage: 8.3, voteCount: 5000 })];
  const picks = rankRecommendations(profile(), [], feed(...items));
  assert.deepEqual(ids(picks), ["movie2", "movie1"]);
  assert.ok(picks.every(({ personalized, reason }) => !personalized && reason === "Trending this week"));
  assert.deepEqual(rankRecommendations(profile(), [], []), []);
});

test("films and series with equal IDs remain distinct, deduped, and limited to valid released rows", () => {
  const rows = [movie(1), tv(1), movie(2, { adult: true }), movie(3, { releaseDate: "2999-01-01" }),
    movie(4, { releaseYear: 2999 }), movie(5, { title: " " }), movie(-1), movie(1), tv(1)];
  const picks = rankRecommendations(profile(), [], feed(...rows));
  assert.deepEqual(ids(picks), ["movie1", "tv1"]);
  assert.deepEqual(ids(rankRecommendations(profile(), [], feed(...rows), { mediaType: "tv" })), ["tv1"]);
  assert.deepEqual(ids(rankRecommendations(profile(), [], feed(...rows), { limit: 1 })), ["movie1"]);
});

test("hide wins over prior signals, list and playback are excluded, a click is not a positive vote", () => {
  const options = { hidden: [movie(1)], liked: [movie(1), movie(2)] };
  const taste = profile(options, [movie(1), movie(3)], [
    movie(4, { positionSeconds: 14 }), movie(5, { positionSeconds: 0 }), movie(6, { finished: true }),
  ]);
  assert.deepEqual(taste.seeds.map(s => [s.id, s.signal]), [[2, "like"], [6, "watched"], [3, "saved"]]);
  assert.deepEqual(ids(rankRecommendations(taste, [], feed(...[1,2,3,4,5,6].map(id => movie(id)), tv(1)))).sort(),
    ["movie5", "tv1"]);
});

test("older completed TV episodes count once but a reset or deleted series cannot be resurrected", () => {
  const episodes = {
    a: tv(1, { season: 1, episode: 1, finished: true }),
    b: tv(1, { season: 1, episode: 2, finished: true }),
    reset: tv(2, { season: 2, episode: 3, finished: true }),
    deleted: tv(3, { season: 2, episode: 1, finished: true }),
  };
  const taste = profile({}, [], [
    tv(1, { season: 1, episode: 3, positionSeconds: 20 }),
    tv(2, { season: 2, episode: 3, positionSeconds: 0 }),
  ], episodes);
  assert.deepEqual(taste.seeds.map(s => [s.id, s.signal]), [[1, "watched"]]);
  assert.equal(taste.excluded.has("tv:2"), false);
  assert.equal(taste.excluded.has("tv:3"), false);
});

test("bounded mixed signals: many likes do not crowd out meaningful watches or the list", () => {
  const liked = Array.from({ length: 75 }, (_, i) => movie(i + 1));
  const watched = [movie(101, { positionSeconds: 800 }), movie(102, { positionSeconds: 130, durationSeconds: 350 })];
  const taste = profile({ liked }, [movie(99)], watched);
  assert.equal(taste.seeds.length, 4);
  assert.deepEqual(taste.seeds.map(s => s.id), [1, 101, 99, 2]);
  assert.deepEqual(profile({ mediaType: "tv", liked }, [tv(99)], watched).seeds.map(s => s.id), [99]);
});

test("a strong recommendation beats unrelated popularity and consensus across titles boosts a match", () => {
  const a = movie(1, { recommendations: [movie(10), movie(11)] });
  const b = movie(2, { recommendations: [movie(11)] });
  const popular = movie(12, { genreIds: [18], voteAverage: 9.3, voteCount: 100000 });
  const taste = profile({ liked: [a] }, [], [movie(2, { finished: true })]);
  const picks = rankRecommendations(taste, [b, a], feed(popular, movie(10)));
  assert.equal(picks[0].item.id, 11);
  assert.equal(picks[0].reason, "Because you liked Film 1");
  assert.equal(picks[0].source, "recommendations");
  assert.equal(picks[2].reason, "Trending this week");
  assert.equal(picks[2].personalized, false);
  assert.deepEqual(ids(picks), ["movie11", "movie10", "movie12"]);
});

test("detail failures degrade to factual genre overlap if known or to non-personalized feeds", () => {
  const genre = { id: 878, name: "Science Fiction" };
  const item = movie(1);
  const options = { liked: [item] };
  const results = feed(movie(20), movie(21, { genreIds: [18, 12, 878, 28] }));
  const liked = rankRecommendations(profile(options), [], results);
  assert.equal(liked[0].reason, "Genre match with Film 1");
  assert.equal(liked[1].personalized, false);
  const saved = profile({}, [{ id: 1, mediaType: "movie", title: "Saved" }]);
  assert.equal(rankRecommendations(saved, [], results)[0].personalized, false);
  const metadata = { ...item, genres: [genre], similar: [movie(22)] };
  const enrich = rankRecommendations(saved, [metadata], results);
  assert.equal(enrich.find(p => p.item.id === 20).reason, "Shares Science Fiction with Saved");
  assert.equal(enrich.find(p => p.item.id === 22).reason, "Like Saved on your list");
});

test("partial or stale query results cannot mix profile signals or cross media type", () => {
  const taste = profile({}, [], [movie(8, { finished: true })]);
  const details = [
    { ...movie(7), recommendations: [movie(22)] },
    { ...tv(8), recommendations: [tv(23)] },
    { ...movie(8), similar: [movie(24), tv(25)] },
  ];
  const picks = rankRecommendations(taste, details, []);
  assert.deepEqual(ids(picks), ["movie24"]);
  assert.equal(picks[0].reason, "Because you watched Film 8");
  assert.deepEqual(rankRecommendations(profile(), details, []), []);
});

test("repetitive genres are spread out and negative feedback does not veto an entire genre", () => {
  const a = movie(1), b = movie(2), c = movie(3, { genreIds: [18] });
  const list = feed(a, b, c);
  assert.deepEqual(ids(rankRecommendations(profile(), [], list)), ["movie1", "movie3", "movie2"]);
  assert.deepEqual(ids(rankRecommendations(profile({ hidden: [a] }), [], list)), ["movie3", "movie2"]);
  assert.deepEqual(list[0].items, [a, b, c]);
});

test("more-like-this merges recommendations and similar, with real provenance and exclusions", () => {
  const title = movie(5, { similar: [movie(2), movie(5), movie(1)], recommendations: [movie(1), movie(3)] });
  const picks = relatedPicks(title, [movie(3)]);
  assert.deepEqual(ids(picks), ["movie1", "movie2"]);
  assert.deepEqual(picks.map(p => p.reason), ["Recommended on TMDB", "Similar on TMDB"]);
  assert.deepEqual(relatedPicks(movie(5, { similar: [] }), []), []);
});

test("proven close picks outrank weak matches, sequels rotate behind strong alternatives without disappearing", () => {
  const title = movie(1, { title: "Tide", recommendations: [
    movie(9, { title: "Low Tide", voteAverage: 5.8, voteCount: 2000 }),
    movie(2, { title: "Tide 2", voteAverage: 8.3, voteCount: 8000 }),
    movie(3, { title: "Tide III" }), movie(4, { title: "Tide: A New Start" }),
    movie(5, { title: "Lagoon" }), movie(6, { title: "Pearl" }), movie(7, { title: "Lost at Sea" }), movie(8, { title: "Blue" }),
  ] });
  const picks = rankRecommendations(profile({ liked: [title] }), [title], feed(
    movie(10, { genreIds: [12], title: "Viral", voteAverage: 9.8, voteCount: 90000 }),
  ));
  assert.equal(picks[0].item.id, 2);
  assert.equal(picks.slice(0, 5).filter(p => p.item.title.startsWith("Tide")).length, 1);
  assert.ok(picks.slice(0, 5).every(p => p.source === "recommendations"));
  assert.equal(picks.length, 9);
});

test("home picks require substantial ratings, don't use unrelated filler, and match director plus genre", async () => {
  const { homePicks } = await import("../src/services/recommendations.ts");
  const title = movie(1, { director: { name: "Test Director", id: 45 }, recommendations: [
    movie(2, { voteCount: 49 }), movie(3, { voteAverage: 5.8 }), movie(4, { genreIds: [18] }),
  ] });
  const taste = profile({ liked: [title] });
  const unrelated = movie(6, { genreIds: [18] });
  const credits = new Map([[45, [movie(5), unrelated, movie(1), tv(3)]], [46, [movie(10)]]]);
  const shelf = homePicks(rankRecommendations(taste, [title], feed(unrelated), {}, credits));
  assert.deepEqual(ids(shelf), ["movie5"]);
  assert.equal(shelf[0].reason, "From Test Director, director of Film 1");
  assert.equal(shelf[0].source, "director");
  const fallback = homePicks(rankRecommendations(taste, [title], feed(unrelated)));
  assert.deepEqual(ids(fallback), ["movie6"]);
  assert.equal(fallback[0].personalized, false);
});

test("one shared generic genre alone is not enough for a personal recommendation", () => {
  const drama = movie(1, { genreIds: [18] });
  const other = movie(2, { genreIds: [18] });
  const result = rankRecommendations(profile({ liked: [drama] }), [drama], feed(other));
  assert.equal(result[0].personalized, false);
});
