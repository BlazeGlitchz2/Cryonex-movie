export const PALETTES = [
  { id: "midnight", label: "Glacier" },
  { id: "amber", label: "Halogen" },
  { id: "rose", label: "Rosewood" },
  { id: "silver", label: "Silver" },
] as const;

export const REPERTORY_STYLES = ["marquee", "index", "after-hours", "orbit", "y2k"] as const;
export const COMMUNITY_STYLES = ["mosaic", "video-store"] as const;
type CommunityStyle = (typeof COMMUNITY_STYLES)[number];
export function isCommunityStyle(style: unknown): style is CommunityStyle {
  return COMMUNITY_STYLES.some((candidate) => candidate === style);
}
export type RepertoryStyle = (typeof REPERTORY_STYLES)[number];
export function isRepertoryStyle(style: unknown): style is RepertoryStyle {
  return REPERTORY_STYLES.some((candidate) => candidate === style);
}

export const UI_STYLES = [
  { id: "screening", label: "Screening room", hint: "Full-width artwork and spacious shelves." },
  { id: "horizon", label: "Horizon", hint: "Edge-to-edge art, much less chrome, and a slim feature strip." },
  { id: "journal", label: "Film journal", hint: "Big serif titles and framed stills, like a film magazine." },
  { id: "guide", label: "Viewing guide", hint: "A compact feature beside a list of titles you can compare." },
  { id: "cinema-lounge", label: "Cinema Lounge", hint: "Smoked glass, a left-hand library and a film-first home screen." },
  { id: "crossbar", label: "Console Crossbar", hint: "Classic two-axis menu: left and right for categories, up and down for titles." },
  { id: "marquee", label: "Marquee", hint: "A grand cinema foyer, warm gold accents and a feature in widescreen." },
  { id: "index", label: "Repertory Index", hint: "A paper-toned film programme with a numbered table of titles." },
  { id: "after-hours", label: "After Hours", hint: "A late-night viewing guide with a channel-style strip and artwork preview." },
  { id: "orbit", label: "Orbit", hint: "A console-style launcher with a horizontal title strip and a large selected-title preview." },
  { id: "y2k", label: "Y2K Media", hint: "Brushed silver, translucent blue glass and a classic desktop-player layout." },
  { id: "mosaic", label: "Mosaic", hint: "A gallery of film stills with an oversized lead and a staggered photo wall." },
  { id: "video-store", label: "Video Store", hint: "Physical-style cases and curated shelves like a neighborhood video shop." },
  { id: "redline", label: "Redline", hint: "A red-and-black command menu with cut-paper titles and an interactive feature reel." },
  { id: "softform", label: "Softform", hint: "A light neumorphic screening deck with sculpted keys and inset artwork." },
  { id: "quick", label: "Quick browse", hint: "A smaller spotlight and denser shelves." },
] as const;

export function readUIStyle(value: unknown): (typeof UI_STYLES)[number]["id"] {
  return UI_STYLES.find((style) => style.id === value)?.id ?? "screening";
}

export type UIStyle = (typeof UI_STYLES)[number]["id"];

export function readUIPreview(value: unknown): UIStyle | null {
  return UI_STYLES.find((style) => style.id === value)?.id ?? null;
}

export type Cinema = {
  uiStyle: UIStyle;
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
