export const PALETTES = [
  { id: "midnight", label: "Glacier" },
  { id: "amber", label: "Halogen" },
  { id: "rose", label: "Rosewood" },
  { id: "silver", label: "Silver" },
] as const;

export const UI_STYLES = [
  { id: "screening", label: "Screening room", hint: "Full-width artwork and spacious shelves." },
  { id: "horizon", label: "Horizon", hint: "Edge-to-edge art, much less chrome, and a slim feature strip." },
  { id: "journal", label: "Film journal", hint: "Big serif titles and framed stills, like a film magazine." },
  { id: "guide", label: "Viewing guide", hint: "A compact feature beside a list of titles you can compare." },
  { id: "cinema-lounge", label: "Cinema Lounge", hint: "Smoked glass, a left-hand library and a film-first home screen." },
  { id: "crossbar", label: "Console Crossbar", hint: "Classic two-axis menu: left and right for categories, up and down for titles." },
  { id: "quick", label: "Quick browse", hint: "A smaller spotlight and denser shelves." },
] as const;

export function readUIStyle(value: unknown): (typeof UI_STYLES)[number]["id"] {
  return UI_STYLES.find((style) => style.id === value)?.id ?? "screening";
}

export type Cinema = {
  uiStyle: (typeof UI_STYLES)[number]["id"];
  tone: (typeof PALETTES)[number]["id"];
  home: "spotlight" | "library";
  layout: "posters" | "scenes";
  width: "auto" | "guide" | "wide";
  dim: boolean;
  dock: boolean;
  compact: boolean;
  still: boolean;
};

export const DEFAULT_CINEMA: Cinema = {
  uiStyle: "screening", tone: "midnight", home: "spotlight", layout: "posters", width: "auto",
  dim: false, dock: true, compact: false, still: false,
};

// Only explicit, portable viewer preferences. Device and source options stay put.
export function readCinema(value: unknown): Cinema | null {
  if (!value || typeof value !== "object") return null;
  const { uiStyle, tone, home, layout, width, dim, dock, compact, still } = value as Cinema;
  if (!PALETTES.some((p) => p.id === tone) ||
      !["spotlight", "library"].includes(home) || !["posters", "scenes"].includes(layout) ||
      !["auto", "guide", "wide"].includes(width) ||
      ![dim, dock, compact, still].every((v) => typeof v === "boolean")) return null;
  return { uiStyle: readUIStyle(uiStyle), tone, home, layout, width, dim, dock, compact, still };
}
