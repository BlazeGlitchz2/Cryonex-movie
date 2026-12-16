import type { UIStyle } from "../../store/cinema";

type BrandStyle = {
  field: string;
  ink: string;
  path: string;
  detail: string;
};

export const brandIdentities: Record<UIStyle, BrandStyle> = {
  screening: {
    field: "#101b28", ink: "#a2e9fb",
    path: "M36 11A15 15 0 1 0 36 33L32 29A9 9 0 1 1 32 15Z",
    detail: "M21 15L32 22L21 29Z",
  },
  horizon: {
    field: "#112334", ink: "#bce5f7",
    path: "M7 26H41V29H7ZM10 34H38V36H10ZM11 21A13 13 0 0 1 37 21H33A9 9 0 0 0 15 21Z",
    detail: "M23 14L31 21L23 25Z",
  },
  journal: {
    field: "#2b201b", ink: "#efd6aa",
    path: "M10 10H23V14H13V32H23V35H10ZM26 10H38V35H26V32H35V14H26Z",
    detail: "M20 16L31 22L20 29Z",
  },
  guide: {
    field: "#111d2e", ink: "#aac8f9",
    path: "M9 10H28V34H9ZM31 10H39V14H31ZM31 20H39V24H31ZM31 30H39V34H31Z",
    detail: "M16 15L24 22L16 29Z",
  },
  "cinema-lounge": {
    field: "#232a1c", ink: "#efe6c8",
    path: "M8 15Q8 10 13 10H35Q40 10 40 15V29Q40 34 35 34H13Q8 34 8 29ZM11 15V29Q11 31 13 31H35Q37 31 37 29V15Q37 13 35 13H13Q11 13 11 15Z",
    detail: "M21 16L31 22L21 28Z",
  },
  crossbar: {
    field: "#293719", ink: "#e8f5bd",
    path: "M9 20H39V24H9ZM22 7H26V37H22ZM10 14L14 18H10ZM29 27L34 32H29Z",
    detail: "M19 18L28 22L19 26Z",
  },
  marquee: {
    field: "#30191b", ink: "#f3d098",
    path: "M12 9H36V12L40 16V28L36 32V35H12V32L8 28V16L12 12ZM14 13V15L12 17V27L15 30V31H33V30L36 27V17L33 15V13Z",
    detail: "M21 16L31 22L21 28Z",
  },
  index: {
    field: "#2c3424", ink: "#f0e6ca",
    path: "M9 11H39V13H9ZM9 32H39V34H9ZM11 18H29V20H11ZM11 24H28V26H11ZM11 28H23V30H11Z",
    detail: "M32 17L40 22L32 28Z",
  },
  "after-hours": {
    field: "#101f3d", ink: "#b2e8ff",
    path: "M8 15H12V29H8ZM14 10H18V34H14ZM20 16H24V28H20ZM26 21H39V24H26Z",
    detail: "M29 15L40 22L29 29Z",
  },
  orbit: {
    field: "#0b1a32", ink: "#bde8ff",
    path: "M38 13C31 7 19 8 11 17S6 35 16 35C25 35 36 29 41 20L38 19C33 27 24 31 16 31C10 31 9 26 14 19C19 12 31 10 36 15Z",
    detail: "M21 15L33 22L21 29Z",
  },
  y2k: {
    field: "#143243", ink: "#c3f4ff",
    path: "M8 15Q8 9 14 9H34Q40 9 40 15V27Q40 33 34 33H28L32 36H16L20 33H14Q8 33 8 27ZM12 15V27Q12 29 14 29H34Q36 29 36 27V15Q36 13 34 13H14Q12 13 12 15Z",
    detail: "M20 15L31 21L20 27Z",
  },
  mosaic: {
    field: "#242332", ink: "#ffbdad",
    path: "M9 9H25V35H9ZM28 9H39V20H28ZM28 23H39V35H28Z",
    detail: "M14 16L22 22L14 28Z",
  },
  "video-store": {
    field: "#3b211b", ink: "#ffdc9f",
    path: "M8 13H40V32H8ZM13 18V26H35V18ZM11 28H37V30H11Z",
    detail: "M23.5 18L30 22L23.5 26ZM17 20A2 2 0 1 0 17 24A2 2 0 1 0 17 20Z",
  },
  quick: {
    field: "#191e24", ink: "#edf4f8",
    path: "M8 14H18V17H8ZM8 21H16V24H8ZM8 28H18V31H8ZM21 12H40V33H21Z",
    detail: "M26 16L36 22L26 29Z",
  },
};

export function brandFavicon(style: UIStyle): string {
  const { field, ink, path, detail } = brandIdentities[style];
  const accent = ["guide", "mosaic", "quick"].includes(style) ? field : ink;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 44"><rect width="48" height="44" rx="10" fill="${field}"/><path fill="${ink}" fill-rule="evenodd" d="${path}"/><path fill="${accent}" d="${detail}"/></svg>`;
  return "data:image/svg+xml," + encodeURIComponent(svg);
}
