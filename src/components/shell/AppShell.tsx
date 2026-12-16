import { AnimatePresence, motion } from "framer-motion";
import { useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import ManageProfilesModal from "../profile/ManageProfilesModal";
import { WhoIsWatchingGate } from "../profile/WhoIsWatchingGate";
import { EXPO_OUT } from "../../services/motion";
import { readUIStyle } from "../../store/cinema";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { AmbientBackdrop } from "./AmbientBackdrop";
import "./platform.css";
import "./ui-styles.css";
import { BottomNav } from "./BottomNav";
import { TopBar } from "./TopBar";

const DESKTOP_QUERY = window.matchMedia("(min-width: 1024px)");
function subscribeDesktop(onChange: () => void) {
  DESKTOP_QUERY.addEventListener("change", onChange);
  return () => DESKTOP_QUERY.removeEventListener("change", onChange);
}

function isTheaterRoute(pathname: string) {
  return (
    pathname.startsWith("/watch/movie/") || pathname.startsWith("/watch/tv/")
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const uiStyle = useAppStore((state) => readUIStyle(state.cinema.uiStyle));
  const pickerOpen = useProfileStore((state) => state.pickerOpen);
  const { pathname } = useLocation();
  const isDesktop = useSyncExternalStore(subscribeDesktop, () => DESKTOP_QUERY.matches);
  const customHome = pathname === "/" && (uiStyle === "crossbar" || uiStyle === "cinema-lounge");
  const isTheater = isTheaterRoute(pathname);

  // dvh keeps the bottom nav clear of mobile browser chrome; vh fallback for old WebKit
  return (
    <div data-ui-style={uiStyle} className="relative flex h-screen overflow-hidden [@supports(height:100dvh)]:h-dvh">
      {isDesktop && !pickerOpen && !isTheater && !customHome && <AmbientBackdrop />}
      <div inert={pickerOpen} className="flex min-w-0 flex-1">
        <div data-anime={pathname === "/anime"} className="scope-shell relative flex min-w-0 flex-1 flex-col">
          {/* TopBar owns its own launch entrance (motion.header) */}
          {!isTheater && !customHome && <TopBar desktop={isDesktop} />}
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
              isTheater ? "pb-0" : customHome ? "pb-24" : "pb-24 max-lg:pb-canvas-safe"
            } lg:[will-change:transform]`}
          >
            {pickerOpen ? null : children}
          </motion.main>
        </div>
        {!isDesktop && !isTheater && !customHome && <BottomNav />}
      </div>
      <AnimatePresence>
        {pickerOpen && <WhoIsWatchingGate key="who-is-watching" />}
      </AnimatePresence>
      <ManageProfilesModal />
    </div>
  );
}

export default AppShell;
