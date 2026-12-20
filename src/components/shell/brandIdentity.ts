import type { UIStyle } from "../../store/cinema";

type BrandStyle = {
  field: string;
  edge: string;
  highlight: string;
  radius: number;
};

export const brandIdentities: Record<UIStyle, BrandStyle> = {
  screening: {
    field: "#101b28",
    edge: "#8ee6f7", highlight: "#fff", radius: 0,
  },
  horizon: {
    field: "#112334",
    edge: "#92dafa", highlight: "#edfaff", radius: 9,
  },
  journal: {
    field: "#2b201b",
    edge: "#d5a36d", highlight: "#f9dfbb", radius: 3,
  },
  guide: {
    field: "#111d2e",
    edge: "#7dddc4", highlight: "#f1fff7", radius: 5,
  },
  "cinema-lounge": {
    field: "#232a1c",
    edge: "#cbb079", highlight: "#fff2d7", radius: 9,
  },
  crossbar: {
    field: "#293719",
    edge: "#aacb6d", highlight: "#f6ffd6", radius: 15,
  },
  marquee: {
    field: "#30191b",
    edge: "#e9b85f", highlight: "#fff1c9", radius: 2,
  },
  index: {
    field: "#2c3424",
    edge: "#526d46", highlight: "#fbefcb", radius: 2,
  },
  "after-hours": {
    field: "#101f3d",
    edge: "#68c4ff", highlight: "#e0f5ff", radius: 4,
  },
  orbit: {
    field: "#0b1a32",
    edge: "#9ac6ff", highlight: "#fff", radius: 20,
  },
  y2k: {
    field: "#143243",
    edge: "#7bd5f2", highlight: "#e0fbff", radius: 7,
  },
  mosaic: {
    field: "#242332",
    edge: "#e694a6", highlight: "#ffe3d2", radius: 11,
  },
  "video-store": {
    field: "#3b211b",
    edge: "#efa853", highlight: "#fff1c9", radius: 3,
  },
  redline: { field: "#201316", edge: "#ff4b42", highlight: "#fff4d8", radius: 1 },
  softform: { field: "#d5e0e1", edge: "#14545b", highlight: "#23363e", radius: 13 },
  quick: {
    field: "#191e24",
    edge: "#ced9eb", highlight: "#fff", radius: 6,
  },
};

// The Scope arc, play and ice-cut are the original Cryonex artwork.
export const cryonexMark = {
  arc: "M37 9.6a18.7 18.7 0 1 0 0 20.8L30.4 26a10.8 10.8 0 1 1 0-12z",
  play: "M20.6 13a1.15 1.15 0 0 0-1.7 1v12a1.15 1.15 0 0 0 1.7 1l11-6a1.15 1.15 0 0 0 0-2z",
  cut: "M4.4 11A18.7 18.7 0 0 1 37 9.6L30.4 14a10.8 10.8 0 0 0-19.5.9L4.4 11Z",
};

export function brandFavicon(style: UIStyle): string {
  const { field, edge, highlight, radius } = brandIdentities[style];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="${radius || 10}" fill="${field}"/><g transform="translate(7 8) scale(.8)"><path fill="${edge}" d="${cryonexMark.arc}"/><path fill="${highlight}" d="${cryonexMark.play}"/><path fill="${highlight}" d="${cryonexMark.cut}"/></g></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
