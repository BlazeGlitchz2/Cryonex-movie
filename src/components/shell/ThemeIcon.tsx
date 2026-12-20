import {
  Aperture, Archive, AudioLines, Badge, BookMarked, Bookmark, BookmarkCheck,
  Box, Captions, CassetteTape, CircleDot, CirclePlay, Clapperboard, Compass,
  Disc, Film, FolderHeart, House, LibraryBig, List, ListFilter, ListVideo,
  Monitor, PanelsTopLeft, Play, Radio, Rows3, ScanSearch,
  Search, Settings2, SlidersHorizontal, Sparkles, SquarePlay, Star, Telescope,
  Tv, Video, Wallpaper, Zap, type LucideIcon,
} from "lucide-react";
import { MediaGlyph } from "./MediaGlyph";
import "./media-controls.css";
import type { UIStyle } from "../../store/cinema";
import { useSiteStyle } from "./siteStyleContext";

const roles = ["home", "movies", "series", "anime", "list", "search", "settings"] as const;
type Role = (typeof roles)[number];
type Family = readonly [LucideIcon, LucideIcon, LucideIcon, LucideIcon, LucideIcon, LucideIcon, LucideIcon];

// Keep symbols semantic; theme identity never changes what a route or action does.
const themedIcons: Record<Exclude<UIStyle, "y2k">, Family> = {
  screening: [House, Film, Monitor, PanelsTopLeft, Bookmark, Search, Settings2],
  horizon: [Compass, Video, Tv, Sparkles, BookmarkCheck, ScanSearch, SlidersHorizontal],
  journal: [BookMarked, Aperture, Captions, PanelsTopLeft, LibraryBig, Search, ListFilter],
  guide: [ListVideo, Film, Tv, Rows3, BookmarkCheck, ScanSearch, Settings2],
  "cinema-lounge": [House, Clapperboard, Monitor, SquarePlay, FolderHeart, Search, SlidersHorizontal],
  crossbar: [Compass, Clapperboard, Tv, PanelsTopLeft, Bookmark, Telescope, Settings2],
  marquee: [Badge, CirclePlay, Captions, Star, BookMarked, Search, SlidersHorizontal],
  index: [List, Film, ListVideo, PanelsTopLeft, Archive, ScanSearch, ListFilter],
  "after-hours": [Radio, Disc, Tv, Zap, Bookmark, ScanSearch, AudioLines],
  orbit: [Compass, CirclePlay, Monitor, Sparkles, BookmarkCheck, Telescope, SlidersHorizontal],
  mosaic: [Wallpaper, Aperture, Video, PanelsTopLeft, FolderHeart, Search, SlidersHorizontal],
  "video-store": [Box, CassetteTape, Tv, Clapperboard, LibraryBig, ScanSearch, Settings2],
  redline: [Clapperboard, Film, ListVideo, SquarePlay, BookMarked, ScanSearch, SlidersHorizontal],
  softform: [CirclePlay, Aperture, Tv, Disc, FolderHeart, Search, Settings2],
  quick: [CircleDot, Play, Monitor, SquarePlay, Bookmark, Search, ListFilter],
};

const routes: Record<string, Role> = {
  "/": "home", "/movies": "movies", "/series": "series", "/anime": "anime",
  "/my-list": "list", "/settings": "settings",
};

export function ThemeIcon({ role, size, className = "" }: {
  role: Role; size: number; className?: string;
}) {
  const style = useSiteStyle();
  if (style === "y2k") return <MediaGlyph name={role} size={size} className={`cx-nav-glyph ${className}`} navRole={role} />;
  const Glyph = themedIcons[style][roles.indexOf(role)];
  return <Glyph size={size} className={`cx-nav-glyph ${className}`} aria-hidden="true" data-glyph-role={role} />;
}

export function ThemeRouteIcon({ path, size, fallback: Fallback, className, strokeWidth }: {
  path: string; size: number; fallback: LucideIcon;
  className?: string; strokeWidth?: number;
}) {
  const style = useSiteStyle();
  if (style === "y2k" && (path === "/continue" || path === "/new" || path === "/my-list?sort=recent")) {
    return <MediaGlyph name={path === "/new" ? "new" : "history"} size={size} className={className} />;
  }
  const role = Object.hasOwn(routes, path) ? routes[path] : undefined;
  return role
    ? <ThemeIcon role={role} size={size} className={className} />
    : <Fallback size={size} className={className} strokeWidth={strokeWidth} aria-hidden="true" />;
}
