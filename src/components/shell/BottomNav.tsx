import { MediaGlyph } from "./MediaGlyph";
import { useSiteStyle } from "./siteStyleContext";
import { Bookmark, ChevronRight, Clock, Film, Flame, History, Home, Menu, Monitor, PanelsTopLeft, Settings2, X } from "lucide-react";
import { ThemeRouteIcon } from "./ThemeIcon";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useUIStore } from "../../store/useUIStore";

const tabs = [
  { to: "/", label: "Home", Icon: Home },
  { to: "/movies", label: "Movies", Icon: Film },
  { to: "/series", label: "TV Shows", Icon: Monitor },
  { to: "/anime", label: "Anime", Icon: PanelsTopLeft },
  { to: "/my-list", label: "My List", Icon: Bookmark },
];
const more = [
  { to: "/continue", label: "Continue Watching", Icon: History },
  { to: "/new", label: "New & Popular", Icon: Flame },
  { to: "/my-list?sort=recent", label: "Recently Added", Icon: Clock },
  { to: "/settings", label: "Settings", Icon: Settings2 },
];

export function BottomNav() {
  const y2k = useSiteStyle() === "y2k";
  const location = useLocation();
  const overlay = useUIStore((s) => !!(s.commandOpen || s.detail || s.sourcesOpen));
  const picker = useProfileStore((s) => s.pickerOpen || s.manageOpen);
  const count = useAppStore((s) => s.continueWatching.length);
  const sheet = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const inMore = !tabs.some(({ to }) => to === location.pathname);
  useEffect(() => { sheet.current?.close(); }, [location.key, overlay, picker]);

  return (
    <>
      <nav aria-label="Primary" className="scope-mobile">
        {tabs.map(({ to, Icon, label }) => (
          <NavLink end key={to} to={to} onClick={(event) => {
            if (location.pathname === to && !location.search && !event.metaKey && !event.ctrlKey) {
              event.preventDefault();
              document.getElementById("canvas-scroll")?.scrollTo(0, 0);
            }
          }}>
            <ThemeRouteIcon path={to} size={21} fallback={Icon} /><span>{to === "/series" ? <>TV<span className="max-[390px]:sr-only"> Shows</span></> : label}</span>
          </NavLink>
        ))}
        <button type="button" aria-haspopup="dialog" aria-expanded={open} aria-controls="mobile-library"
          aria-current={inMore ? "location" : undefined}
          onClick={() => { sheet.current?.showModal(); setOpen(true); }}>
          {y2k ? <MediaGlyph name="menu" size={21} /> : <Menu size={21} aria-hidden />}<span>Browse</span>
        </button>
      </nav>
      <dialog ref={sheet} id="mobile-library" className="library-sheet" aria-label="Browse and library"
        onClose={() => setOpen(false)} onClick={(event) => {
          if (event.target === event.currentTarget) sheet.current?.close();
        }}>
        <div>
          <header>
            <h2>Browse</h2>
            <button type="button" className="scope-icon" aria-label="Close browse" onClick={() => sheet.current?.close()}>
              <X size={21} aria-hidden />
            </button>
          </header>
          {more.map(({ to, label, Icon }) => (
            <Link key={to} to={to} onClick={() => sheet.current?.close()}
              aria-current={location.pathname + location.search === to ? "page" : undefined}>
              <ThemeRouteIcon path={to} size={21} fallback={Icon} /><span>{label}</span>
              {to === "/continue" && count > 0 && <small>{count}</small>}
              <ChevronRight size={18} aria-hidden />
            </Link>
          ))}
        </div>
      </dialog>
    </>
  );
}
export default BottomNav;
