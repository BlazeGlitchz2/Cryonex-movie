import { MediaGlyph } from "./MediaGlyph";
import { useSiteStyle } from "./siteStyleContext";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Check,
  Menu,
  History,
  X,
  Pencil,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { EXPO_IN, EXPO_OUT, SPRING_SNAPPY } from "../../services/motion";
import { switchProfile } from "../../services/profileStorage";
import {
  GUEST_ID,
  profileInitial,
  profileInitialInk,
  profileTileBackground,
  useProfileStore,
} from "../../store/useProfileStore";
import { useToastStore } from "../../store/useToastStore";
import { useUIStore } from "../../store/useUIStore";
import { Sidebar } from "./Sidebar";
import { ThemeIcon, ThemeRouteIcon } from "./ThemeIcon";
import { RedlineMenu } from "./RedlineCommands";
import { Signature } from "./Signature";

const SECTION_BY_PATH: Record<string, string> = {
  "/": "Home",
  "/new": "New & Popular",
  "/series": "TV Shows",
  "/anime": "Anime",
  "/movies": "Movies",
  "/my-list": "My List",
  "/continue": "Continue Watching",
  "/settings": "Settings",
};

function sectionFor(pathname: string): string {
  if (SECTION_BY_PATH[pathname]) {
    return SECTION_BY_PATH[pathname];
  }
  if (pathname.startsWith("/watch/")) {
    return "Theater";
  }
  return "Cryonex";
}

function LibraryMenu() {
  const y2k = useSiteStyle() === "y2k";
  const ref = useRef<HTMLDialogElement>(null);
  const overlay = useUIStore((s) => !!(s.commandOpen || s.detail || s.sourcesOpen));
  const picker = useProfileStore((s) => s.pickerOpen);
  const location = useLocation();
  useEffect(() => { ref.current?.close(); }, [location.key, overlay, picker]);

  return (
    <>
      <button type="button" className="scope-icon" aria-label="Open library menu"
        aria-haspopup="dialog" onClick={() => ref.current?.showModal()}>{y2k ? <MediaGlyph name="menu" /> : <Menu size={22} />}</button>
      <dialog ref={ref} aria-label="Library menu" className="scope-drawer"
        onClick={(event) => {
          if (event.target === event.currentTarget ||
            (event.target instanceof Element && event.target.closest("a"))) ref.current?.close();
        }}>
        <Sidebar />
        <button type="button" className="scope-icon" onClick={() => ref.current?.close()} aria-label="Close library menu">
          <X size={22} />
        </button>
      </dialog>
    </>
  );
}

export function TopBar({ desktop }: { desktop: boolean }) {
  const { pathname } = useLocation();
  const style = useSiteStyle();
  const y2k = style === "y2k";
  const redline = style === "redline";
  const native = "__TAURI_INTERNALS__" in window;
  const standalone = native || window.matchMedia("(display-mode: standalone)").matches;
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const canvas = document.getElementById("canvas-scroll");
    if (!canvas) return;
    const update = () => setScrolled(canvas.scrollTop > 22);
    update();
    canvas.addEventListener("scroll", update, { passive: true });
    return () => canvas.removeEventListener("scroll", update);
  }, []);
  const navigate = useNavigate();
  const setCommandOpen = useUIStore((state) => state.setCommandOpen);

  const profiles = useProfileStore((state) => state.profiles);
  const activeProfileId = useProfileStore((state) => state.activeProfileId);
  const setManageOpen = useProfileStore((state) => state.setManageOpen);
  const ensureGuestProfile = useProfileStore(
    (state) => state.ensureGuestProfile,
  );
  const pushToast = useToastStore((state) => state.pushToast);
  const activeProfile = profiles.find(
    (profile) => profile.id === activeProfileId,
  );

  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileTriggerRef = useRef<HTMLButtonElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const startAtEnd = useRef(false);

  useEffect(() => {
    if (!profileMenuOpen) return;
    const choices = profileMenuRef.current?.querySelectorAll<HTMLButtonElement>("button");
    if (choices?.length) choices[startAtEnd.current ? choices.length - 1 : 0].focus();
    startAtEnd.current = false;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setProfileMenuOpen(false);
        profileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [profileMenuOpen]);

  // the browser tab follows the room, not the repo name
  useEffect(() => {
    const section = sectionFor(pathname);
    document.title =
      section === "Cryonex"
        ? "Cryonex · Personal Cinema Hub"
        : `${section} · Cryonex`;
  }, [pathname]);

  return (
    <motion.header
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EXPO_OUT }}
      className="scope-mast"
      data-bleed={pathname === "/"}
      data-scrolled={scrolled}
      data-native={native}
      data-tauri-drag-region
    >
      {native && <div className="scope-window-grip" data-tauri-drag-region aria-hidden />}
      <div className="scope-home">
        {desktop && standalone && (
          <button className="scope-icon" type="button" aria-label="Go back" title="Go back"
            disabled={!(window.history.state?.idx > 0)} onClick={() => navigate(-1)}>
            <ArrowLeft size={20} aria-hidden />
          </button>
        )}
        {desktop && !redline && <LibraryMenu />}
        <Link to="/" aria-label="Cryonex home" onClick={() => document.getElementById("canvas-scroll")?.scrollTo(0, 0)}>
          <Signature />
        </Link>
      </div>
      {desktop && !redline && <nav aria-label="Browse" className="scope-links">
        {["/", "/movies", "/series", "/anime", "/new", "/my-list"].map((path) => (
          <NavLink key={path} end to={path} onClick={() => {
            if (pathname === path) document.getElementById("canvas-scroll")?.scrollTo(0, 0);
          }}>
            {y2k && <ThemeRouteIcon path={path} fallback={Menu} size={22} />}
            {SECTION_BY_PATH[path]}
          </NavLink>
        ))}
      </nav>}
      <div className="scope-tools">
        {redline && <RedlineMenu />}
        <button type="button" className="scope-icon scope-find" title="Search (⌘K / Ctrl+K)"
          onClick={() => setCommandOpen(true)} aria-label={desktop ? "Open search" : "Search"}>
          <ThemeIcon role="search" size={21} />
          {desktop && <><span aria-hidden>Search</span><kbd aria-hidden>{navigator.userAgent.includes("Mac") ? "⌘ K" : "Ctrl K"}</kbd></>}
        </button>
        {desktop && <NavLink to="/continue" aria-label="Continue Watching" title="Continue Watching" className="scope-icon">
          {y2k ? <MediaGlyph name="history" /> : <History size={21} aria-hidden />}
        </NavLink>}
        <button type="button" className="scope-icon" aria-current={pathname === "/settings" ? "page" : undefined} onClick={() => navigate("/settings")} aria-label="Open settings" title="Settings">
          <ThemeIcon role="settings" size={20} />
        </button>

        {activeProfile && (
          <div className="relative">
            <button
              ref={profileTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label={`Profiles for ${activeProfile.name}`}
              onKeyDown={(event) => {
                if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
                event.preventDefault();
                startAtEnd.current = event.key === "ArrowUp";
                setProfileMenuOpen(true);
              }}
              onClick={() => setProfileMenuOpen((open) => !open)}
              className="scope-avatar grid size-9 place-items-center rounded-[10px] border-2 border-transparent font-display text-sm font-bold shadow-[inset_0_2px_10px_rgba(0,0,0,0.18)] transition-colors duration-250 ease-smooth hover:border-white max-lg:size-11 [@media(pointer:coarse)]:size-11"
              style={{
                background: profileTileBackground(activeProfile.color),
                color: profileInitialInk(activeProfile.color),
              }}
            >
              {profileInitial(activeProfile.name)}
            </button>

            <AnimatePresence>
              {profileMenuOpen && (
                <>
                  <motion.button
                    type="button"
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={() => setProfileMenuOpen(false)}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.16, ease: EXPO_OUT } }}
                    exit={{ opacity: 0, transition: { duration: 0.12, ease: EXPO_IN } }}
                    className="fixed inset-0 z-40 cursor-default"
                  />
                  <motion.div
                    ref={profileMenuRef}
                    role="menu"
                    aria-label="Switch profile"
                    onBlur={(event) => {
                      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setProfileMenuOpen(false);
                    }}
                    onKeyDown={(event) => {
                      const items = Array.from(event.currentTarget.querySelectorAll("button"));
                      const from = items.indexOf(event.target as HTMLButtonElement);
                      let next: number;
                      switch (event.key) {
                        case "Home": next = 0; break;
                        case "End": next = items.length - 1; break;
                        case "ArrowUp": next = (from + items.length - 1) % items.length; break;
                        case "ArrowDown": next = (from + 1) % items.length; break;
                        case "Tab":
                          setProfileMenuOpen(false);
                          profileTriggerRef.current?.focus();
                          return;
                        default: return;
                      }
                      event.preventDefault();
                      items[next]?.focus();
                    }}
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{
                      opacity: 1,
                      y: 0,
                      scale: 1,
                      transition: SPRING_SNAPPY,
                    }}
                    exit={{
                      opacity: 0,
                      y: -4,
                      scale: 0.97,
                      transition: { duration: 0.14, ease: EXPO_IN },
                    }}
                    className="material-modal absolute right-0 top-[calc(100%+8px)] z-50 w-64 origin-top-right rounded-hero p-1.5"
                  >
                    {profiles.map((profile) => (
                      <button
                        key={profile.id}
                        type="button"
                        role="menuitemradio"
                        tabIndex={-1}
                        aria-checked={profile.id === activeProfileId}
                        onClick={() => {
                          if (profile.id !== activeProfileId) {
                            switchProfile(profile.id);
                            pushToast({ title: `Watching as ${profile.name}` });
                          }
                          setProfileMenuOpen(false);
                          profileTriggerRef.current?.focus();
                        }}
                        className={`flex min-h-10 w-full items-center gap-2.5 rounded-ctl px-3 text-sm transition-colors duration-250 ease-smooth max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11 ${
                          profile.id === activeProfileId
                            ? "bg-white/[0.08] text-ink"
                            : "text-ink-dim hover:bg-white/[0.05] hover:text-ink"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="grid size-6 shrink-0 place-items-center rounded-md font-display text-[10px] font-bold"
                          style={{
                            background: profileTileBackground(profile.color),
                            color: profileInitialInk(profile.color),
                          }}
                        >
                          {profileInitial(profile.name)}
                        </span>
                        <span className="flex-1 text-left">{profile.name}</span>
                        {profile.id === activeProfileId && (
                          <Check size={14} aria-hidden="true" className="text-ink" />
                        )}
                      </button>
                    ))}
                    <div className="my-1 h-px bg-hairline" aria-hidden="true" />
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        setProfileMenuOpen(false);
                        profileTriggerRef.current?.focus();
                        setManageOpen(true);
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-ctl px-3 text-sm text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.05] hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Manage profiles
                    </button>
                    {!profiles.some((p) => p.id === GUEST_ID) && <button
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      onClick={() => {
                        ensureGuestProfile();
                        switchProfile(GUEST_ID);
                        setProfileMenuOpen(false);
                        profileTriggerRef.current?.focus();
                        pushToast({ title: "Watching as Guest" });
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-ctl px-3 text-sm text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.05] hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
                    >
                      <UserRound size={15} aria-hidden="true" />
                      Continue as guest
                    </button>}
                  </motion.div>
                </>
              )}
            </AnimatePresence>
          </div>
        )}
      </div>
    </motion.header>
  );
}

export default TopBar;
