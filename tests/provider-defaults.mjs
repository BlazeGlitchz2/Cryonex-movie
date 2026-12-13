// Isolated Zustand store instances, no real profile or remote player requests.
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { test } from "node:test";

registerHooks({
  resolve(id, context, next) {
    if (id.startsWith(".") && !/\.\w+$/.test(id)) id += ".ts";
    return next(id, context);
  },
});

const records = new Map();
Object.defineProperty(globalThis, "localStorage", { value: {
  getItem: (key) => records.get(key) ?? null,
  setItem: (key, value) => records.set(key, value),
  removeItem: (key) => records.delete(key),
}});
globalThis.window = Object.assign(new EventTarget(), { localStorage });
const { useAppStore: store, DEFAULT_PROVIDERS, isPrimaryProvider } = await import("../src/store/useAppStore.ts");
const { orderByPrimary } = await import("../src/services/serverOrder.ts");
const { switchProfile } = await import("../src/services/profileStorage.ts");
const state = store.getState;
const source = (id, extra = {}) => ({ ...DEFAULT_PROVIDERS.find((p) => p.id === id), ...extra });
const ids = (providers) => providers.map((p) => p.id);
const cinema = source("cinemaos", { badge: "4K" });
const vid = source("vidrift", { badge: "Primary" });
const mapple = source("mapple", { badge: "Primary" });
const custom = { id: "private", name: "Personal source", enabled: true, sandboxBypass: false,
  badge: "Private", movieTemplate: "https://fixture.invalid/{id}", tvTemplate: "https://fixture.invalid/{id}/{season}/{episode}" };

function restore(id, providers, activeProviderId, version = 8) {
  const key = "cryonex-store::" + id;
  records.set(key, JSON.stringify({ version, state: {
    providers, activeProviderId, watchlist: [], continueWatching: [], episodeProgress: {},
  }}));
  switchProfile(id);
  assert.equal(JSON.parse(records.get(key)).version, 9);
}

test("CinemaOS is the sole primary and default for new and explicitly reset profiles", () => {
  switchProfile("new");
  assert.equal(state().activeProviderId, "cinemaos");
  assert.equal(state().providers[0].id, "cinemaos");
  assert.deepEqual(ids(state().providers.filter((p) => isPrimaryProvider(p.id))), ["cinemaos"]);
  assert.deepEqual(ids(state().providers.filter((p) => p.badge === "Primary")), ["cinemaos"]);
  state().setActiveProvider("mapple");
  switchProfile("second");
  assert.equal(state().activeProviderId, "cinemaos");
  switchProfile("new");
  assert.equal(state().activeProviderId, "mapple");
  state().resetProviders();
  assert.equal(state().activeProviderId, "cinemaos");
});

test("v8 preserves prior choices, source order and custom settings while updating stock badges", () => {
  for (const id of ["private", "vidrift", "vidzee", "mapple"]) {
    const rows = [custom, vid, mapple, source("vidzee"), cinema];
    restore("saved-" + id, rows, id);
    assert.equal(state().activeProviderId, id);
    assert.deepEqual(ids(state().providers), ids(rows));
    assert.deepEqual(state().providers[0], custom);
    assert.deepEqual(ids(orderByPrimary(state().providers)), ["cinemaos", "private", "vidrift", "mapple", "vidzee"]);
    assert.deepEqual(ids(state().providers.filter((p) => p.badge === "Primary")), ["cinemaos"]);
  }
  restore("edited", [{ ...cinema, badge: "My label" }, { ...vid, name: "Local" }], "vidrift");
  assert.deepEqual(state().providers.map((p) => p.badge), ["My label", "Primary"]);
});

test("never resurrect removed or disabled servers, including empty or all-disabled lists", () => {
  for (const version of [6, 7, 8]) {
    restore("removed-" + version, [custom, mapple], "cinemaos", version);
    assert.deepEqual(ids(state().providers), ["private", "mapple"]);
    assert.equal(state().activeProviderId, "private");
    restore("disabled-" + version, [custom, { ...cinema, enabled: false }], "cinemaos", version);
    assert.equal(state().activeProviderId, "private");
    assert.equal(state().providers[1].enabled, false);
    restore("empty-" + version, [], "vidrift", version);
    assert.equal(state().providers.length, 0);
    assert.equal(state().activeProviderId, "");
  }
  restore("all-disabled", [vid, cinema].map((p) => ({ ...p, enabled: false })), "vidrift");
  assert.equal(state().activeProviderId, "");
  assert.ok(state().providers.every((p) => !p.enabled));
});

test("fallback prefers the enabled primary even after a viewer has reordered the list", () => {
  restore("fallback", [vid, mapple, cinema], "missing");
  assert.equal(state().activeProviderId, "cinemaos");
  state().setActiveProvider("mapple");
  state().updateProvider("mapple", { enabled: false });
  assert.equal(state().activeProviderId, "cinemaos");
  state().toggleProviderEnabled("cinemaos");
  assert.equal(state().activeProviderId, "vidrift");
  state().toggleProviderEnabled("cinemaos");
  assert.equal(state().activeProviderId, "vidrift");
  state().removeProvider("vidrift");
  assert.equal(state().activeProviderId, "cinemaos");
});
