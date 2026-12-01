import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  Pencil,
  Search,
  Settings2,
  UserRound,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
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
import { ServerDropdown } from "../shared/ServerDropdown";

const SECTION_BY_PATH: Record<string, string> = {
  "/": "Featured Spotlight",
  "/new": "New & Popular",
  "/series": "TV Shows",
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

function sectionLabelFor(pathname: string): string | null {
  if (SECTION_BY_PATH[pathname]) {
    return SECTION_BY_PATH[pathname];
  }
  if (pathname.startsWith("/watch/")) {
    return "Theater";
  }
  return null;
}

export function TopBar() {
  const { pathname } = useLocation();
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

  useEffect(() => {
    if (!profileMenuOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setProfileMenuOpen(false);
        profileTriggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [profileMenuOpen]);

  const sectionLabel = sectionLabelFor(pathname);

  // the browser tab follows the room, not the repo name
  useEffect(() => {
    const section = sectionLabel ?? sectionFor(pathname);
    document.title =
      section === "Cryonex"
        ? "Cryonex · Personal Cinema Hub"
        : `${section} · Cryonex`;
  }, [pathname, sectionLabel]);

  return (
    <motion.header
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.36, ease: EXPO_OUT }}
      className="relative z-40 flex h-14 shrink-0 items-center justify-between border-b border-hairline px-4 md:h-16 md:px-6 lg:px-8"
    >
      <h1 className="flex min-w-0 items-center text-title font-semibold leading-none text-ink lg:text-display-lg">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span
            key={pathname}
            initial={{ opacity: 0, y: 5 }}
            animate={{
              opacity: 1,
              y: 0,
              transition: { duration: 0.22, ease: EXPO_OUT },
            }}
            exit={{
              opacity: 0,
              y: -5,
              transition: { duration: 0.14, ease: EXPO_IN },
            }}
            className="flex min-w-0 items-center gap-2"
          >
            {activeProfile ? (
              <>
                <span className="truncate font-display">
                  Welcome, {activeProfile.name}
                </span>
                {sectionLabel && (
                  <>
                    <ChevronRight
                      size={14}
                      aria-hidden="true"
                      className="hidden text-ink-dim min-[420px]:block"
                    />
                    <span className="hidden text-sm font-normal text-ink-dim min-[420px]:inline">
                      {sectionLabel}
                    </span>
                  </>
                )}
              </>
            ) : (
              <span className="truncate font-display">
                {sectionFor(pathname)}
              </span>
            )}
          </motion.span>
        </AnimatePresence>
      </h1>

      <div className="flex shrink-0 items-center gap-2 lg:gap-3">
        {/* desktop reaches search & settings through the sidebar; touch needs top entries */}
        <button
          type="button"
          onClick={() => setCommandOpen(true)}
          aria-label="Search"
          title="Search"
          className="grid min-h-11 min-w-11 place-items-center rounded-full text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.06] hover:text-ink lg:hidden"
        >
          <Search size={20} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => navigate("/settings")}
          aria-label="Open settings"
          title="Settings"
          className="grid min-h-11 min-w-11 place-items-center rounded-full text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.06] hover:text-ink lg:hidden"
        >
          <Settings2 size={20} aria-hidden="true" />
        </button>

        <div className="hidden md:block">
          <ServerDropdown align="end" />
        </div>

        {activeProfile && (
          <div className="relative">
            <button
              ref={profileTriggerRef}
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileMenuOpen}
              aria-label={`Profiles for ${activeProfile.name}`}
              onClick={() => setProfileMenuOpen((open) => !open)}
              className="grid size-8 place-items-center rounded-[10px] border-2 border-transparent font-display text-sm font-bold shadow-[inset_0_2px_10px_rgba(0,0,0,0.18)] transition-colors duration-250 ease-smooth hover:border-white max-lg:size-11 [@media(pointer:coarse)]:size-11"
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
                    role="menu"
                    aria-label="Switch profile"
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
                        aria-checked={profile.id === activeProfileId}
                        onClick={() => {
                          switchProfile(profile.id);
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
                      onClick={() => {
                        setProfileMenuOpen(false);
                        setManageOpen(true);
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-ctl px-3 text-sm text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.05] hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Manage profiles
                    </button>
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        ensureGuestProfile();
                        switchProfile(GUEST_ID);
                        setProfileMenuOpen(false);
                        pushToast({ title: "Watching as Guest" });
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-ctl px-3 text-sm text-ink-dim transition-colors duration-250 ease-smooth hover:bg-white/[0.05] hover:text-ink max-lg:min-h-11 [@media(pointer:coarse)]:min-h-11"
                    >
                      <UserRound size={15} aria-hidden="true" />
                      Continue as guest
                    </button>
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
