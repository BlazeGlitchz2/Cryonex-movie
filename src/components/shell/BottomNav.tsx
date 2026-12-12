import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Clock,
  Film,
  Flame,
  History,
  Home,
  Menu,
  Monitor,
  Bookmark,
  Search,
  Settings2,
} from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { EXPO_IN, SPRING_SNAPPY } from "../../services/motion";
import { useUIStore } from "../../store/useUIStore";

// same slide object as the sidebar pill: one continuous active surface below lg
const ACTIVE_SPRING = SPRING_SNAPPY;

// active:scale gives the press a haptic feel; transform+colors share the 250ms micro tier
const TAB_CLASS =
  "relative flex min-h-11 flex-1 flex-col items-center justify-center gap-1 rounded-2xl px-1 outline-offset-0 transition-[color,background-color,transform] duration-250 ease-in-out active:scale-[0.96] md:min-h-[52px]";

function TabIcon({ active, children }: { active: boolean; children: ReactNode }) {
  return (
    <span
      aria-hidden="true"
      className={`relative flex flex-col items-center gap-1 ${
        active ? "text-ink" : "text-ink-dim"
      }`}
    >
      {children}
    </span>
  );
}

interface SheetItem {
  to: string;
  label: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
}

// routes the sidebar owns on desktop; below lg this sheet is their only entry
const SHEET_BROWSE: SheetItem[] = [
  { to: "/series", label: "TV Shows", icon: Monitor },
  { to: "/movies", label: "Movies", icon: Film },
];

const SHEET_LIBRARY: SheetItem[] = [
  { to: "/continue", label: "Continue Watching", icon: History },
  { to: "/my-list?sort=recent", label: "Recently Added", icon: Clock },
];

function SheetGroupLabel({ children }: { children: string }) {
  return (
    <p className="px-3 pb-1 pt-2 text-xs font-semibold text-ink-dim">
      {children}
    </p>
  );
}

function SheetRow({
  item,
  active,
  onSelect,
}: {
  item: SheetItem;
  active: boolean;
  onSelect: (to: string) => void;
}) {
  return (
    <button
      type="button"
      role="menuitemradio"
      tabIndex={-1}
      aria-checked={active}
      onClick={() => onSelect(item.to)}
      className={`flex min-h-11 w-full items-center gap-2.5 rounded-ctl px-3 text-sm transition-colors duration-250 ease-in-out [@media(pointer:coarse)]:min-h-[52px] [@media(pointer:coarse)]:text-[15px] ${
        active
          ? "bg-white/[0.08] text-ink"
          : "text-ink-dim hover:bg-white/[0.05] hover:text-ink"
      }`}
    >
      <item.icon size={18} aria-hidden="true" className="shrink-0" />
      <span className="flex-1 text-left">{item.label}</span>
      {active && <Check size={14} aria-hidden="true" className="text-ink" />}
    </button>
  );
}

export function BottomNav() {
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const [browseOpen, setBrowseOpen] = useState(false);
  const browseTriggerRef = useRef<HTMLButtonElement>(null);
  const browseMenuRef = useRef<HTMLDivElement>(null);
  const startAtEnd = useRef(false);

  // NavLink ignores query strings, so Recently Added splits on search like the sidebar rows
  const recentMode = pathname === "/my-list" && search === "?sort=recent";
  const browseActive =
    pathname === "/series" ||
    pathname === "/movies" ||
    pathname === "/continue" ||
    pathname === "/settings" ||
    recentMode;

  useEffect(() => {
    if (!browseOpen) return;
    const items = Array.from(browseMenuRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]') ?? []);
    const trigger = browseTriggerRef.current;
    (startAtEnd.current ? items.at(-1) : items[0])?.focus();
    startAtEnd.current = false;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "Tab") {
        // Remove the exiting sheet from the tab order before the browser
        // decides which control follows (or precedes) the trigger.
        if (event.key === "Escape") event.preventDefault();
        setBrowseOpen(false);
        trigger?.focus();
        return;
      }
      if (!items.length || !["Home", "End", "ArrowUp", "ArrowDown"].includes(event.key)) return;
      event.preventDefault();
      const current = items.findIndex((item) => item === document.activeElement);
      const delta = event.key === "ArrowUp" ? -1 : 1;
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 :
        (current + delta + items.length) % items.length;
      items[next].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [browseOpen]);

  const sheetItemActive = (to: string) =>
    to === "/my-list?sort=recent" ? recentMode : pathname === to;

  const goFromSheet = (to: string) => {
    setBrowseOpen(false);
    navigate(to);
  };

  return (
    // mx-auto centering, not translate: transform here would make the fixed scrim
    // a child-sized box instead of a viewport cover
    <nav
      aria-label="Primary"
      className={`scope-mobile material-dock dock-bottom fixed inset-x-0 mx-auto flex w-[calc(100%-2rem)] max-w-lg items-stretch gap-1 rounded-[24px] p-1.5 md:max-w-xl md:gap-1.5 md:p-2 ${
        browseOpen ? "z-[45]" : "z-40"
      }`}
    >
      <NavLink
        to="/"
        end
        aria-label="Home"
        className={({ isActive }) =>
          `${TAB_CLASS} ${isActive ? "text-ink" : "text-ink-dim"}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="side-active"
                transition={ACTIVE_SPRING}
                className="absolute inset-0 rounded-2xl bg-white/[0.11]"
                aria-hidden="true"
              />
            )}
            <TabIcon active={isActive}>
              <Home size={20} />
              <span className="text-[10px] font-medium md:text-[11px]">Home</span>
            </TabIcon>
          </>
        )}
      </NavLink>

      <NavLink
        to="/new"
        aria-label="New and popular"
        className={({ isActive }) =>
          `${TAB_CLASS} ${isActive ? "text-ink" : "text-ink-dim"}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && (
              <motion.span
                layoutId="side-active"
                transition={ACTIVE_SPRING}
                className="absolute inset-0 rounded-2xl bg-white/[0.11]"
                aria-hidden="true"
              />
            )}
            <TabIcon active={isActive}>
              <Flame size={20} />
              <span className="text-[10px] font-medium md:text-[11px]">New</span>
            </TabIcon>
          </>
        )}
      </NavLink>

      <NavLink
        to="/my-list"
        aria-label="My list"
        className={({ isActive }) =>
          `${TAB_CLASS} ${isActive && !recentMode ? "text-ink" : "text-ink-dim"}`
        }
      >
        {({ isActive }) => (
          <>
            {isActive && !recentMode && (
              <motion.span
                layoutId="side-active"
                transition={ACTIVE_SPRING}
                className="absolute inset-0 rounded-2xl bg-white/[0.11]"
                aria-hidden="true"
              />
            )}
            <TabIcon active={isActive && !recentMode}>
              <Bookmark size={20} />
              <span className="text-[10px] font-medium md:text-[11px]">My List</span>
            </TabIcon>
          </>
        )}
      </NavLink>

      <button
        type="button"
        onClick={() => setCommandOpen(true)}
        aria-label="Search"
        className={`${TAB_CLASS} text-ink-dim hover:text-ink`}
      >
        <TabIcon active={false}>
          <Search size={20} />
          <span className="text-[10px] font-medium md:text-[11px]">Search</span>
        </TabIcon>
      </button>

      <button
        ref={browseTriggerRef}
        type="button"
        aria-label="Browse"
        aria-haspopup="menu"
        aria-expanded={browseOpen}
        onKeyDown={(event) => {
          if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
          event.preventDefault();
          event.stopPropagation();
          startAtEnd.current = event.key === "ArrowUp";
          setBrowseOpen(true);
        }}
        onClick={() => setBrowseOpen((open) => !open)}
        className={`${TAB_CLASS} ${
          browseActive ? "text-ink" : "text-ink-dim hover:text-ink"
        }`}
      >
        {browseActive && (
          <motion.span
            layoutId="side-active"
            transition={ACTIVE_SPRING}
            className="absolute inset-0 rounded-2xl bg-white/[0.11]"
            aria-hidden="true"
          />
        )}
        <TabIcon active={browseActive}>
          <Menu size={20} />
          <span className="text-[10px] font-medium md:text-[11px]">Browse</span>
        </TabIcon>
      </button>

      <AnimatePresence>
        {browseOpen && (
          <>
            <motion.button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              onClick={() => setBrowseOpen(false)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.16 } }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              className="fixed inset-0 z-40 cursor-default"
            />
            <motion.div
              role="menu"
              ref={browseMenuRef}
              aria-label="Browse and library"
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1, transition: SPRING_SNAPPY }}
              exit={{
                opacity: 0,
                y: 6,
                scale: 0.97,
                transition: { duration: 0.14, ease: EXPO_IN },
              }}
              className="material-modal absolute bottom-[calc(100%+10px)] right-0 z-50 w-64 origin-bottom-right rounded-hero p-1.5 [@media(pointer:coarse)]:w-72"
            >
              <SheetGroupLabel>Browse</SheetGroupLabel>
              {SHEET_BROWSE.map((item) => (
                <SheetRow
                  key={item.to}
                  item={item}
                  active={sheetItemActive(item.to)}
                  onSelect={goFromSheet}
                />
              ))}
              <SheetGroupLabel>Library</SheetGroupLabel>
              {SHEET_LIBRARY.map((item) => (
                <SheetRow
                  key={item.to}
                  item={item}
                  active={sheetItemActive(item.to)}
                  onSelect={goFromSheet}
                />
              ))}
              <div className="my-1 h-px bg-hairline" aria-hidden="true" />
              <SheetRow
                item={{ to: "/settings", label: "Settings", icon: Settings2 }}
                active={sheetItemActive("/settings")}
                onSelect={goFromSheet}
              />
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </nav>
  );
}

export default BottomNav;
