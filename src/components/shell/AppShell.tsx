import { AnimatePresence, motion } from "framer-motion";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import ManageProfilesModal from "../profile/ManageProfilesModal";
import { WhoIsWatchingGate } from "../profile/WhoIsWatchingGate";
import { EXPO_OUT } from "../../services/motion";
import { useProfileStore } from "../../store/useProfileStore";
import { BottomNav } from "./BottomNav";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";

const DESKTOP_QUERY = window.matchMedia("(min-width: 1024px)");
// any-pointer keeps an iPad with a trackpad attached on the touch side
const ANY_COARSE_QUERY = window.matchMedia("(any-pointer: coarse)");

function subscribeDesktop(onChange: () => void) {
  DESKTOP_QUERY.addEventListener("change", onChange);
  return () => DESKTOP_QUERY.removeEventListener("change", onChange);
}

function subscribeAnyCoarse(onChange: () => void) {
  ANY_COARSE_QUERY.addEventListener("change", onChange);
  return () => ANY_COARSE_QUERY.removeEventListener("change", onChange);
}

function isTheaterRoute(pathname: string) {
  return (
    pathname.startsWith("/watch/movie/") || pathname.startsWith("/watch/tv/")
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const pickerOpen = useProfileStore((state) => state.pickerOpen);
  const { pathname } = useLocation();
  // one nav surface at a time: both share layoutId "side-active", so they must never mount together
  const isDesktop = useSyncExternalStore(subscribeDesktop, () => DESKTOP_QUERY.matches);
  const isTouchDevice = useSyncExternalStore(
    subscribeAnyCoarse,
    () => ANY_COARSE_QUERY.matches,
  );
  // both matches and the pathname resolve on the first render, so the sidebar cannot flash before theater detection
  const isTheater = isTouchDevice && isTheaterRoute(pathname);

  // dvh keeps the bottom nav clear of mobile browser chrome; vh fallback for old WebKit
  return (
    <div className="relative flex h-screen overflow-hidden [@supports(height:100dvh)]:h-dvh">
      {isDesktop && !isTheater && <Sidebar />}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* TopBar owns its own launch entrance (motion.header) */}
        {!isTheater && <TopBar />}
        <motion.main
          id="canvas-scroll"
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          // settles directly behind TopBar without sluggish drag
          transition={{ duration: 0.38, ease: EXPO_OUT, delay: 0.04 }}
          // bottom clearance keeps the floating dock off the last row; mobile clears the nav too
          // will-change promotes the scroll layer at lg so WKWebView paints rows
          // under the glass docks without a hover jog; tablets skip it to save
          // compositor memory. motion owns the inline transform here, so a
          // translateZ(0) class would be overwritten
          className={`min-h-0 flex-1 overflow-y-auto ${
            isTheater ? "pb-0" : "pb-24 max-lg:pb-canvas-safe"
          } lg:[will-change:transform]`}
        >
          {children}
        </motion.main>
      </div>
      {!isDesktop && !isTheater && <BottomNav />}
      <AnimatePresence>
        {pickerOpen && <WhoIsWatchingGate key="who-is-watching" />}
      </AnimatePresence>
      <ManageProfilesModal />
    </div>
  );
}

export default AppShell;
