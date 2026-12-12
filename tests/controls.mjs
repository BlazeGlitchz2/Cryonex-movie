// node --test tests/controls.mjs. Exercises the same JSX used for Search, New and My List.
import { readFileSync } from "node:fs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { transformWithOxc } from "vite";

const path = new URL("../src/components/shared/ChoiceGroup.tsx", import.meta.url);
const { code } = await transformWithOxc(readFileSync(path, "utf8"), path.pathname, {
  jsx: { runtime: "automatic" },
});
const moduleCode = code.replace("react/jsx-runtime", import.meta.resolve("react/jsx-runtime"));
const { ChoiceGroup } = await import("data:text/javascript," + encodeURIComponent(moduleCode));

const options = [
  { id: "all", label: "All" }, { id: "movie", label: "Movies" }, { id: "tv", label: "TV Shows" },
];

function group() {
  let value = "all";
  let focus = null;
  const read = () => ChoiceGroup({ label: "Type", value, options, onChange(id) { value = id; } }).props;
  const buttons = options.map(({ id }) => ({ focus() { focus = id; } }));
  function press(key) {
    const event = {
      key,
      currentTarget: { querySelectorAll: () => buttons },
      preventDefault() { this.prevented = true; },
      stopPropagation() { this.stopped = true; },
    };
    read().onKeyDown(event);
    return [value, focus, !!event.prevented, !!event.stopped];
  }
  return { read, press };
}

test("one tab stop follows the selected item after a click", () => {
  const { read } = group();
  const states = () => read().children.map(({ props }) => [props.tabIndex, props["aria-checked"]]);
  assert.deepEqual(states(), [[0, true], [-1, false], [-1, false]]);
  read().children[1].props.onClick();
  assert.deepEqual(states(), [[-1, false], [0, true], [-1, false]]);
});

test("navigation wraps, moves focus, and doesn't move search results underneath", () => {
  const { press } = group();
  for (const [key, id] of [
    ["ArrowLeft", "tv"], ["ArrowRight", "all"], ["ArrowDown", "movie"],
    ["End", "tv"], ["Home", "all"], ["ArrowUp", "tv"],
  ]) {
    assert.deepEqual(press(key), [id, id, true, true]);
  }
  assert.deepEqual(press("Tab"), ["tv", "tv", false, false]);
  assert.deepEqual(press("Escape"), ["tv", "tv", false, false]);
});
