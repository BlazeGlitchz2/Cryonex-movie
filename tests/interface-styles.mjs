import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CINEMA, readCinema, UI_STYLES } from "../src/store/cinema.ts";

test("older profiles get Screening room without dropping custom settings", () => {
  const { uiStyle, ...old } = DEFAULT_CINEMA;
  assert.equal(uiStyle, "screening");
  assert.deepEqual(readCinema({ ...old, tone: "amber", compact: true }), {
    ...DEFAULT_CINEMA, tone: "amber", compact: true,
  });
});

test("portable preferences only accept one known style", () => {
  assert.equal(new Set(UI_STYLES.map(({ id }) => id)).size, 14);
  for (const { id } of UI_STYLES) assert.equal(readCinema({ ...DEFAULT_CINEMA, uiStyle: id }).uiStyle, id);
  assert.deepEqual(readCinema({ ...DEFAULT_CINEMA, uiStyle: { bad: true } }), DEFAULT_CINEMA);
});
