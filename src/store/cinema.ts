export const PALETTES = [
  { id: "midnight", label: "Glacier" },
  { id: "amber", label: "Halogen" },
  { id: "rose", label: "Rosewood" },
  { id: "silver", label: "Silver" },
] as const;

export type Cinema = {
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
  tone: "midnight", home: "spotlight", layout: "posters", width: "auto",
  dim: false, dock: true, compact: false, still: false,
};

// Only explicit, portable viewer preferences. Device and source options stay put.
export function readCinema(value: unknown): Cinema | null {
  if (!value || typeof value !== "object") return null;
  const { tone, home, layout, width, dim, dock, compact, still } = value as Cinema;
  if (!PALETTES.some((p) => p.id === tone) ||
      !["spotlight", "library"].includes(home) || !["posters", "scenes"].includes(layout) ||
      !["auto", "guide", "wide"].includes(width) ||
      ![dim, dock, compact, still].every((v) => typeof v === "boolean")) return null;
  return { tone, home, layout, width, dim, dock, compact, still };
}
