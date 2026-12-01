import { AnimatePresence, motion } from "framer-motion";
import {
  Bookmark,
  ChevronsUpDown,
  Clock,
  Film,
  Flame,
  History,
  Home,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Server,
  Settings2,
  Users,
} from "lucide-react";
import type { ComponentType } from "react";
import { NavLink, useLocation } from "react-router-dom";
import { EXPO_OUT, SPRING_SNAPPY, SPRING_STAGE } from "../../services/motion";
import { useAppearanceStore } from "../../store/useAppearanceStore";
import { useAppStore } from "../../store/useAppStore";
import {
  profileInitial,
  profileInitialInk,
  profileTileBackground,
  useProfileStore,
} from "../../store/useProfileStore";
import { useUIStore } from "../../store/useUIStore";

// native window glass exists only inside Tauri; the web app never claims it
const IS_TAURI = "__TAURI_INTERNALS__" in window;

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{
    size?: number | string;
    strokeWidth?: number;
    className?: string;
  }>;
  count?: number;
}

const BROWSE: NavItem[] = [
  { to: "/", label: "Home", icon: Home },
  { to: "/new", label: "New & Popular", icon: Flame },
  { to: "/series", label: "TV Shows", icon: Monitor },
  { to: "/movies", label: "Movies", icon: Film },
  { to: "/my-list", label: "My List", icon: Bookmark },
];

const LIBRARY: NavItem[] = [
  { to: "/continue", label: "Continue Watching", icon: History },
  { to: "/my-list?sort=recent", label: "Recently Added", icon: Clock },
];

function BrandMark() {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-ink"
    >
      <rect
        x="2.25"
        y="2.25"
        width="19.5"
        height="19.5"
        rx="6"
        stroke="currentColor"
        strokeOpacity="0.24"
        strokeWidth="1.5"
      />
      <path
        d="M15.4 8.2a5.2 5.2 0 1 0 0 7.6"
        stroke="currentColor"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="12" r="1.4" fill="var(--color-emerald)" />
    </svg>
  );
}

function NavRow({ item, collapsed }: { item: NavItem; collapsed: boolean }) {
  const { search } = useLocation();
  const isRecent = item.to === "/my-list?sort=recent";
  // NavLink ignores query strings, so the two my-list rows split on search
  const rowActive = (isActive: boolean) =>
    isActive && (isRecent ? search === "?sort=recent" : search !== "?sort=recent");

  return (
    <NavLink
      to={item.to}
      end
      title={collapsed ? item.label : undefined}
      aria-label={collapsed ? item.label : undefined}
      className={({ isActive }) =>
        `group relative flex min-h-10 items-center rounded-ctl outline-offset-0 transition-colors duration-200 ease-smooth [@media(pointer:coarse)]:min-h-11 ${
          collapsed ? "justify-center px-0" : "gap-3 px-3"
        } ${
          rowActive(isActive)
            ? "text-white"
            : "text-ink-dim hover:bg-white/[0.05] hover:text-ink"
        }`
      }
    >
      {({ isActive }) => {
        const active = rowActive(isActive);
        return (
          <>
            {active && (
              <motion.span
                layoutId="side-active"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-ctl border border-white/[0.09] bg-white/[0.11]"
                aria-hidden="true"
              />
            )}
            {active && !collapsed && (
              <motion.span
                layoutId="side-active-bar"
                transition={SPRING_SNAPPY}
                className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-white"
                aria-hidden="true"
              />
            )}
            <item.icon
              size={18}
              strokeWidth={active ? 2.2 : 1.75}
              aria-hidden="true"
              className={`relative shrink-0 transition-transform duration-200 ease-smooth group-hover:scale-105 ${
                active ? "text-white" : "text-ink-dim group-hover:text-ink"
              }`}
            />
            {!collapsed && (
              <>
                <span className="relative flex-1 truncate text-[13.5px] font-medium">
                  {item.label}
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span className="relative shrink-0 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-dim">
                    {item.count}
                  </span>
                )}
              </>
            )}
          </>
        );
      }}
    </NavLink>
  );
}

function GroupLabel({
  children,
  collapsed,
}: {
  children: string;
  collapsed: boolean;
}) {
  if (collapsed) {
    return <div className="mx-3 my-2.5 h-px bg-hairline" aria-hidden="true" />;
  }
  return (
    <p className="px-3 pb-1.5 pt-5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-dim/85">
      {children}
    </p>
  );
}

export function Sidebar() {
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);
  const setPickerOpen = useProfileStore((state) => state.setPickerOpen);
  const profiles = useProfileStore((state) => state.profiles);
  const activeProfileId = useProfileStore((state) => state.activeProfileId);
  const windowGlass = useAppearanceStore((state) => state.windowGlass);
  const toggleWindowGlass = useAppearanceStore((state) => state.toggleWindowGlass);
  const collapsed = useAppearanceStore((state) => state.sidebarCollapsed);
  const toggleCollapsed = useAppearanceStore(
    (state) => state.toggleSidebarCollapsed,
  );

  const watchlistCount = useAppStore((state) => state.watchlist.length);
  const continueCount = useAppStore((state) => state.continueWatching.length);
  const providers = useAppStore((state) => state.providers);
  const enabledSourcesCount = providers.filter((p) => p.enabled).length;

  const activeProfile = profiles.find(
    (profile) => profile.id === activeProfileId,
  );

  const browseItems = BROWSE.map((item) =>
    item.to === "/my-list" ? { ...item, count: watchlistCount } : item,
  );
  const libraryItems = LIBRARY.map((item) =>
    item.to === "/continue" ? { ...item, count: continueCount } : item,
  );

  const profileSummary =
    watchlistCount + continueCount > 0
      ? `${watchlistCount} saved · ${continueCount} active`
      : "Personal cinema";

  return (
    <motion.aside
      initial={{ opacity: 0, x: -16 }}
      animate={{
        opacity: 1,
        x: 0,
        width: collapsed ? 76 : 244,
      }}
      transition={{
        opacity: { duration: 0.35, ease: EXPO_OUT },
        x: { duration: 0.35, ease: EXPO_OUT },
        width: SPRING_STAGE,
      }}
      className="material-sidebar relative flex h-full shrink-0 flex-col overflow-hidden"
    >
      <div
        className={`flex items-center pt-10 ${
          collapsed ? "flex-col gap-3 px-2" : "justify-between px-4"
        }`}
      >
        <NavLink
          to="/"
          aria-label="Cryonex home"
          className={`flex items-center gap-2.5 rounded-ctl px-1 py-1 font-display text-[15px] font-extrabold tracking-[0.18em] text-ink transition-opacity duration-200 hover:opacity-90 ${
            collapsed ? "justify-center" : ""
          }`}
        >
          <BrandMark />
          <AnimatePresence initial={false}>
            {!collapsed && (
              <motion.span
                initial={{ opacity: 0, x: -6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.18, ease: EXPO_OUT }}
                className="whitespace-nowrap"
              >
                CRYONEX
              </motion.span>
            )}
          </AnimatePresence>
        </NavLink>

        <motion.button
          type="button"
          whileTap={{ scale: 0.92 }}
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="grid size-8 shrink-0 place-items-center rounded-ctl border border-transparent text-ink-dim transition-colors duration-200 hover:border-hairline hover:bg-white/[0.06] hover:text-ink [@media(pointer:coarse)]:size-11"
        >
          {collapsed ? (
            <PanelLeftOpen size={16} aria-hidden="true" />
          ) : (
            <PanelLeftClose size={16} aria-hidden="true" />
          )}
        </motion.button>
      </div>

      <div className="mt-5 px-3">
        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => setCommandOpen(true)}
          aria-label="Open search"
          title={collapsed ? "Search (Cmd+K)" : undefined}
          className={`flex min-h-10 w-full items-center rounded-ctl border border-hairline bg-white/[0.05] text-sm text-ink-dim transition-colors duration-200 ease-smooth hover:border-white/20 hover:bg-white/[0.09] hover:text-ink [@media(pointer:coarse)]:min-h-11 ${
            collapsed ? "justify-center px-0" : "gap-2.5 px-3"
          }`}
        >
          <Search size={15} aria-hidden="true" className="shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left text-[13px]">Search titles...</span>
              <kbd
                aria-hidden="true"
                className="rounded-md border border-hairline bg-white/[0.06] px-1.5 py-0.5 font-sans text-[10px] font-medium text-ink-dim"
              >
                ⌘K
              </kbd>
            </>
          )}
        </motion.button>
      </div>

      <nav
        className="mt-3 flex-1 overflow-y-auto overflow-x-hidden px-3 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label="Primary"
      >
        <GroupLabel collapsed={collapsed}>Browse</GroupLabel>
        <div className="flex flex-col gap-0.5">
          {browseItems.map((item) => (
            <NavRow key={item.label} item={item} collapsed={collapsed} />
          ))}
        </div>

        <GroupLabel collapsed={collapsed}>Library</GroupLabel>
        <div className="flex flex-col gap-0.5">
          {libraryItems.map((item) => (
            <NavRow key={item.label} item={item} collapsed={collapsed} />
          ))}
        </div>

        <GroupLabel collapsed={collapsed}>Theater</GroupLabel>
        <div className="flex flex-col gap-0.5">
          <button
            type="button"
            onClick={() => setSourcesOpen(true)}
            title={collapsed ? "Streaming sources" : undefined}
            aria-label="Manage streaming sources"
            className={`group relative flex min-h-10 w-full items-center rounded-ctl text-ink-dim transition-colors duration-200 ease-smooth hover:bg-white/[0.05] hover:text-ink [@media(pointer:coarse)]:min-h-11 ${
              collapsed ? "justify-center px-0" : "gap-3 px-3"
            }`}
          >
            <Server
              size={18}
              strokeWidth={1.75}
              aria-hidden="true"
              className="shrink-0 transition-transform duration-200 ease-smooth group-hover:scale-105"
            />
            {!collapsed && (
              <>
                <span className="flex-1 truncate text-left text-[13.5px] font-medium">
                  Sources
                </span>
                <span className="shrink-0 rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-ink-dim">
                  {enabledSourcesCount}
                </span>
              </>
            )}
          </button>

          <NavRow
            item={{ to: "/settings", label: "Settings", icon: Settings2 }}
            collapsed={collapsed}
          />
        </div>
      </nav>

      <div className="border-t border-hairline px-3 py-3">
        {IS_TAURI && !collapsed && (
          <button
            type="button"
            onClick={toggleWindowGlass}
            aria-pressed={windowGlass}
            className="mb-2 flex w-full items-center gap-2 rounded-ctl px-2.5 py-1.5 text-left text-xs text-ink-dim transition-colors duration-200 hover:bg-white/[0.05] hover:text-ink"
          >
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${
                windowGlass ? "bg-emerald" : "bg-white/25"
              }`}
            />
            <span className="flex-1 truncate">
              Desktop glass {windowGlass ? "on" : "off"}
            </span>
          </button>
        )}

        <motion.button
          type="button"
          whileTap={{ scale: 0.98 }}
          onClick={() => setPickerOpen(true)}
          title={
            collapsed
              ? `Switch profile (${activeProfile?.name ?? "Guest"})`
              : undefined
          }
          aria-label={`Switch profile (${activeProfile?.name ?? "Choose profile"})`}
          className={`group flex w-full items-center rounded-card border border-hairline bg-white/[0.04] transition-colors duration-200 ease-smooth hover:border-white/20 hover:bg-white/[0.08] [@media(pointer:coarse)]:min-h-11 ${
            collapsed ? "justify-center p-1.5" : "gap-2.5 p-2 text-left"
          }`}
        >
          {activeProfile ? (
            <span
              aria-hidden="true"
              className="grid size-8 shrink-0 place-items-center rounded-lg font-display text-xs font-bold shadow-[inset_0_1px_6px_rgba(0,0,0,0.22)]"
              style={{
                background: profileTileBackground(activeProfile.color),
                color: profileInitialInk(activeProfile.color),
              }}
            >
              {profileInitial(activeProfile.name)}
            </span>
          ) : (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-dim">
              <Users size={16} aria-hidden="true" />
            </span>
          )}
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-semibold text-ink">
                  {activeProfile ? activeProfile.name : "Choose profile"}
                </span>
                <span className="block truncate text-[11px] text-ink-dim">
                  {profileSummary}
                </span>
              </span>
              <ChevronsUpDown
                size={14}
                aria-hidden="true"
                className="shrink-0 text-ink-dim transition-colors group-hover:text-ink"
              />
            </>
          )}
        </motion.button>
      </div>
    </motion.aside>
  );
}

export default Sidebar;
