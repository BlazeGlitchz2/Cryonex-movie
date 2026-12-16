// Node 24+, no key or network needed. Substitute only Vite's build-time token.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks, stripTypeScriptTypes } from "node:module";
import { test } from "node:test";

registerHooks({
  load(url, context, next) {
    if (url !== new URL("../src/services/tmdb.ts", import.meta.url).href) return next(url, context);
    const source = readFileSync(new URL(url), "utf8").replace("import.meta.env.VITE_TMDB_API_KEY", '"fixture"');
    return { format: "module", shortCircuit: true, source: stripTypeScriptTypes(source) };
  },
});
const { fetchAnime, fetchMediaDetails, TmdbError } = await import("../src/services/tmdb.ts");
globalThis.window = globalThis;
function fixture(data, status = 200) {
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(url);
    return Response.json(data, { status });
  };
  return urls;
}

const film = {
  id: 1, title: "Film", adult: false, original_language: "ja", genre_ids: [16, 14],
  vote_average: 7, vote_count: 1200, release_date: "1988-04-16",
};
const series = {
  ...film, title: undefined, name: "Series", genre_ids: [16, 10765], first_air_date: "1998-04-03",
};

test("discover handles older films and series, extra genres, media-specific dates and pagination", async () => {
  for (const [mediaType, raw, date, genre] of [
    ["movie", film, "primary_release_date", 14], ["tv", series, "first_air_date", 10765],
  ]) {
    const urls = fixture({ results: [raw, raw], total_pages: 761 });
    const result = await fetchAnime({ mediaType, page: 3, genre, sort: "new" });
    assert.equal(urls[0].pathname, "/3/discover/" + mediaType);
    const params = urls[0].searchParams;
    assert.equal(params.get("include_adult"), "false");
    assert.equal(params.get("with_genres"), "16," + genre);
    assert.equal(params.get("with_original_language"), "ja");
    assert.equal(params.get("page"), "3");
    assert.equal(params.get("sort_by"), date + ".desc");
    assert.ok(params.get(date + ".lte"));
    assert.equal(params.get("vote_count.gte"), null);
    assert.equal(result.page, 3);
    assert.equal(result.totalPages, 500);
    assert.equal(result.items.length, 1);
    assert.equal(result.items[0].mediaType, mediaType);
    assert.equal(result.items[0].title, raw.title ?? raw.name);
  }
});

test("both search endpoints exclude live action, non-Japanese, adult, unreleased and mismatched titles", async () => {
  for (const [mediaType, raw, genre] of [["movie", film, 14], ["tv", series, 10765]]) {
    const urls = fixture({ results: [
      { ...raw, id: 2, genre_ids: [genre] }, { ...raw, id: 3, original_language: "en" },
      { ...raw, id: 4, adult: true }, { ...raw, id: 5, genre_ids: [16] },
      { ...raw, id: 6, first_air_date: "2999-04-03", release_date: "2999-04-03" },
      { ...raw, id: 7, media_type: "person" }, raw,
    ], total_pages: 8 });
    const page = await fetchAnime({ mediaType, genre, page: 2, query: "  Blue & Red  ", sort: "top" });
    assert.equal(urls[0].pathname, "/3/search/" + mediaType);
    assert.equal(urls[0].searchParams.get("query"), "Blue & Red");
    assert.equal(urls[0].searchParams.get("include_adult"), "false");
    assert.equal(urls[0].searchParams.has("sort_by"), false);
    assert.deepEqual(page.items.map(item => item.id), [1]);
    const empty = await fetchAnime({ mediaType, genre: 999, page: 2, query: "Blue" });
    assert.deepEqual(empty, { items: [], page: 2, totalPages: 8 });
  }
});

test("anime uses a vote threshold only for top-rated browse, no requests outside TMDB page bounds, typed errors", async () => {
  const urls = fixture({ results: [film], total_pages: 6 });
  for (const page of [0, 501, 1.5, NaN]) {
    await assert.rejects(fetchAnime({ mediaType: "movie", page }), TmdbError);
  }
  assert.equal(urls.length, 0);
  await fetchAnime({ mediaType: "movie", page: 1, sort: "top" });
  assert.equal(urls[0].searchParams.get("sort_by"), "vote_average.desc");
  assert.equal(urls[0].searchParams.get("vote_count.gte"), "50");
  fixture({}, 429);
  await assert.rejects(fetchAnime({ mediaType: "movie", page: 1 }), { name: "TmdbError", retryable: true });
});

test("title metadata bundles recommendations and similar in one request, tolerating missing appendices", async () => {
  const urls = fixture({
    ...series, genres: [{ id: 16, name: "Animation" }], recommendations: { results: [
      { ...series, id: 2 }, { ...film, id: 3, media_type: "movie" }, { ...series, id: 4, adult: true },
    ] },
  });
  const details = await fetchMediaDetails("tv", 1);
  assert.equal(urls.length, 1);
  assert.ok(urls[0].searchParams.get("append_to_response").split(",").includes("recommendations"));
  assert.deepEqual(details.recommendations.map(item => item.id), [2]);
  assert.equal(details.recommendations[0].voteCount, 1200);
  assert.deepEqual(details.similar, []);
  fixture({ ...film, genres: [], similar: { results: [{ ...film, id: 8 }] } });
  const onlySimilar = await fetchMediaDetails("movie", 1);
  assert.deepEqual(onlySimilar.recommendations, []);
  assert.equal(onlySimilar.similar[0].id, 8);
});

test("Popular combines TMDB daily and weekly charts, not unreleased or under-reviewed titles", async () => {
  const { fetchPopularMovies, fetchPopularTv } = await import("../src/services/tmdb.ts");
  for (const [type, get, row] of [["movie", fetchPopularMovies, film], ["tv", fetchPopularTv, series]]) {
    const paths = [];
    globalThis.fetch = async (url) => {
      paths.push(url.pathname);
      const week = url.pathname.endsWith("week");
      return Response.json({ results: [
        { ...row, id: week ? 2 : 3 }, row, { ...row, id: 4, vote_count: 22 },
        { ...row, id: 5, vote_average: 5.9 }, { ...row, id: 6, adult: true },
        { ...row, id: 7, first_air_date: "2999-01-01", release_date: "2999-01-01" },
      ] });
    };
    assert.deepEqual((await get()).map((x) => x.id), [1, 2, 3]);
    assert.deepEqual(paths, ["/3/trending/" + type + "/week", "/3/trending/" + type + "/day"]);
    globalThis.fetch = async (url) => url.pathname.endsWith("/day") ?
      Response.json({ results: [row] }) : Response.json({}, { status: 503 });
    assert.deepEqual((await get()).map((x) => x.id), [1]);
    fixture({}, 503);
    await assert.rejects(get(), { name: "TmdbError", retryable: true });
  }
});

test("director identification and filmography exclude crew jobs other than directing", async () => {
  const { fetchDirectedMovies } = await import("../src/services/tmdb.ts");
  fixture({ ...film, genres: [], credits: { crew: [
    { id: 10, name: "Writer", job: "Writer" }, { id: 11, name: "Director", job: "Director" },
  ] } });
  assert.deepEqual((await fetchMediaDetails("movie", 1)).director, { id: 11, name: "Director" });
  const urls = fixture({ crew: [{ ...film, job: "Director" }, { ...film, id: 4, job: "Producer" }] });
  assert.deepEqual((await fetchDirectedMovies(11)).map((x) => x.id), [1]);
  assert.equal(urls[0].pathname, "/3/person/11/movie_credits");
});

test("home discovery pages use typed dates and exclude adult or malformed records", async () => {
  const { fetchHomeCataloguePage } = await import("../src/services/tmdb.ts");
  const urls = fixture({ results: [film, { ...film, id: 2, adult: true }, { ...film, id: -1 }, null], total_pages: 644 });
  const result = await fetchHomeCataloguePage({ mediaType: "movie", page: 3 });
  assert.equal(urls[0].pathname, "/3/discover/movie");
  assert.equal(urls[0].searchParams.get("page"), "3");
  assert.equal(urls[0].searchParams.get("include_adult"), "false");
  assert.ok(urls[0].searchParams.has("primary_release_date.lte"));
  assert.deepEqual(result.items.map(x => x.id), [1]);
  assert.equal(result.totalPages, 500);
});

test("home search preserves page for sparse results, removes people and validates scope", async () => {
  const { fetchHomeCataloguePage } = await import("../src/services/tmdb.ts");
  const urls = fixture({ results: [{ ...film, media_type: "movie" }, { ...film, media_type: "person" }, { ...series, media_type: "tv" }], total_pages: 9 });
  const mixed = await fetchHomeCataloguePage({ page: 2, query: "  ra in & snow  " });
  assert.equal(urls[0].pathname, "/3/search/multi");
  assert.equal(urls[0].searchParams.get("query"), "ra in & snow");
  assert.deepEqual(mixed.items.map(x => x.mediaType), ["movie", "tv"]);
  assert.equal(mixed.totalPages, 9);
  await assert.rejects(fetchHomeCataloguePage({ page: 1 }), TmdbError);
  await assert.rejects(fetchHomeCataloguePage({ mediaType: "tv", page: 501 }), TmdbError);
  assert.equal(urls.length, 1);
});
