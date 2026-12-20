import { useProfileStore } from "./store/useProfileStore";
import { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";
import { MiniPlayerDock } from "./components/dock/MiniPlayerDock";
import { SiteStyle } from "./components/shell/siteStyleContext";
import { brandFavicon } from "./components/shell/brandIdentity";
import { readUIPreview, readUIStyle } from "./store/cinema";
import { CrossbarGamepad } from "./components/shell/CrossbarGamepad";
import { CrossbarAudio } from "./components/shell/CrossbarAudio";
import { AppShell } from "./components/shell/AppShell";
import CommandPalette from "./components/search/CommandPalette";
import SourcesModal from "./components/settings/SourcesModal";
import TitleDetailModal from "./components/detail/TitleDetailModal";
import { ErrorBoundary } from "./components/shared/ErrorBoundary";
import Toaster from "./components/shared/Toaster";
import { useAppStore } from "./store/useAppStore";
import {
  openQuickSwitchTarget,
  useAppearanceStore,
} from "./store/useAppearanceStore";
import { useUIStore } from "./store/useUIStore";
import { useDoubleKeyShortcut } from "./hooks/useKeyboardShortcut";
import { syncEmbedHosts } from "./services/embedHosts";
import { ROUTE_TRANSITION } from "./services/motion";
import { TmdbError } from "./services/tmdb";

import HomePage from "./pages/HomePage";
import "./components/shell/site-themes.css";
import "./components/shell/theme-type.css";
import "./styles/double-feature.css";
import "./styles/redline-command.css";

// Route-level code splitting: secondary pages stay split, Home stays eager for instant boot paint.
const routes = {
  "/continue": () => import("./pages/ContinueWatchingPage"),
  "/movies": () => import("./pages/MoviesPage"),
  "/my-list": () => import("./pages/MyListPage"),
  "/new": () => import("./pages/NewAndPopularPage"),
  "/anime": () => import("./pages/AnimePage"),
  "/series": () => import("./pages/SeriesPage"),
  "/settings": () => import("./pages/SettingsPage"),
  "/watch": () => import("./pages/WatchPage"),
};
const ContinueWatchingPage = lazy(routes["/continue"]);
const MoviesPage = lazy(routes["/movies"]);
const MyListPage = lazy(routes["/my-list"]);
const NewAndPopularPage = lazy(routes["/new"]);
const AnimePage = lazy(routes["/anime"]);
const SeriesPage = lazy(routes["/series"]);
const SettingsPage = lazy(routes["/settings"]);
const WatchPage = lazy(routes["/watch"]);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      // only retry reachable API hiccups; code bugs surface immediately
      retry: (failureCount, error) => {
        if (error instanceof TmdbError && error.retryable && failureCount < 2) {
          return true;
        }
        return false;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
    },
  },
});

// pure web has no native vibrancy layer behind the window, so the glass
// tokens must never go translucent there
const IS_TAURI =
  typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

// Honest cold-chunk fallback: one shimmer block sized like a content row, screen-reader text says Loading
function RouteFallback() {
  return (
    <div className="px-4 pt-6 sm:px-6 lg:px-8">
      <div className="shimmer h-56 w-full rounded-card" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  );
}

// cryonex://watch/... links from the Nova assistant land here and become router navigations.
function DeepLinkHandler() {
  const navigate = useNavigate();
  useEffect(() => {
    const route = (url: unknown) => {
      try {
        const u = new URL(String(url));
        if (u.protocol !== "cryonex:") return;
        // Non-special schemes put the first segment in host: cryonex://watch/x/1 => host "watch", pathname "/x/1".
        const path = `${u.host ? `/${u.host}` : ""}${u.pathname}${u.search}`;
        if (path !== "/" && !path.startsWith("/watch/") && !/^\/(movies|series|anime|new|my-list|continue)(\/|$)/.test(path)) return;
        void import("@tauri-apps/api/core").then(({ invoke }) => invoke("log_nav", { url: path })).catch(() => {});
        navigate(path);
      } catch { /* not a valid link; ignore */ }
    };
    let un: (() => void) | undefined;
    // pure web has no Tauri internals: every bridge call must stay silent there
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
      import("@tauri-apps/plugin-deep-link")
        .then(({ getCurrent }) => void getCurrent().then(route))
        .catch(() => {});
      import("@tauri-apps/api/event")
        .then(({ listen }) =>
          listen("deep-link://new-url", (e) =>
            route((e as { payload?: unknown }).payload),
          ).then((f) => (un = f)),
        )
        .catch(() => {});
    }
    return () => un?.();
  }, [navigate]);
  return null;
}

function RoutedApp() {
  const location = useLocation();
  const navigate = useNavigate();
  const showDock = useAppStore((s) => s.cinema.dock);
  const savedStyle = useAppStore((s) => readUIStyle(s.cinema.uiStyle));
  const tone = useAppStore((s) => s.cinema.tone);
  const style = readUIPreview(new URLSearchParams(location.search).get("uiPreview")) ?? savedStyle;
  useLayoutEffect(() => {
    document.documentElement.dataset.siteTheme = style;
    document.querySelector('link[rel="icon"]')?.setAttribute("href", brandFavicon(style));
  }, [style]);
  useEffect(() => {
    const tint = getComputedStyle(document.documentElement).getPropertyValue("--scope-night").trim();
    if (tint) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", tint);
  }, [style, tone]);
  const choosingProfile = useProfileStore((s) => s.pickerOpen);
  const providers = useAppStore((s) => s.providers);

  // Double-tap E: stop active playback views and open decoy destination tab.
  useDoubleKeyShortcut("e", () => {
    const ui = useUIStore.getState();
    if (ui.detail) ui.closeDetail();
    if (ui.commandOpen) ui.setCommandOpen(false);
    if (ui.sourcesOpen) ui.setSourcesOpen(false);
    if (location.pathname.startsWith("/watch")) {
      navigate("/", { replace: true });
    }
    openQuickSwitchTarget();
  });
  const windowGlass = useAppearanceStore((s) => s.windowGlass);
  const compatibilityMode = useAppearanceStore(
    (s) => s.compatibilityMode,
  );

  useEffect(() => {
    // native vibrancy exists only inside Tauri; web keeps the solid canvas
    if (windowGlass && IS_TAURI) {
      document.documentElement.dataset.windowGlass = "true";
    } else {
      delete document.documentElement.dataset.windowGlass;
    }
  }, [windowGlass]);

  useEffect(() => {
    // compatibility mode kills the native blocker and relaxes the native
    // navigation guard (some sources chain players through unpredictable
    // hosts); pure web has neither, so the bridge calls stay silent there
    if (typeof window !== "undefined" && "__TAURI_INTERNALS__" in window) {
      void import("@tauri-apps/api/core")
        .then(({ invoke }) => {
          void invoke("set_adblock", { enabled: !compatibilityMode });
          void invoke("set_compat_mode", { enabled: compatibilityMode });
        })
        .catch(() => {});
    }
  }, [compatibilityMode]);

  useEffect(() => {
    void syncEmbedHosts(
      providers.flatMap((provider) => [
        provider.movieTemplate,
        provider.tvTemplate,
      ]),
    );
  }, [providers]);

  useEffect(() => {
    // Warm only the intended destination, never a whole theater on a cold Home visit.
    if (choosingProfile) return;
    const warmed = new Set<string>();
    const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
    const warm = (event: Event) => {
      if (connection?.saveData || connection?.effectiveType?.endsWith("2g")) return;
      if (event.type === "pointerover" && (event as PointerEvent).pointerType !== "mouse") return;
      const link = event.target instanceof Element && event.target.closest("a");
      if (!link || link.origin !== window.location.origin) return;
      const path = link.pathname.startsWith("/watch/") ? "/watch" : link.pathname;
      if (!Object.hasOwn(routes, path) || warmed.has(path)) return;
      warmed.add(path);
      void routes[path as keyof typeof routes]().catch(() => warmed.delete(path));
    };
    const intents = ["pointerover", "pointerdown", "focusin"];
    intents.forEach((type) => document.addEventListener(type, warm));
    return () => intents.forEach((type) => document.removeEventListener(type, warm));
  }, [choosingProfile]);

  return (
    <SiteStyle.Provider value={style}>
      <DeepLinkHandler />
      <CrossbarAudio />
      <CrossbarGamepad />
      <AppShell>
        <AnimatePresence
          mode="wait"
          initial={false}
          onExitComplete={() => {
            // blank moment between routes: reset here so the entering page
            // starts at the top instead of snapping mid-exit
            document.getElementById("canvas-scroll")?.scrollTo(0, 0);
          }}
        >
          <motion.div
            key={location.pathname}
            initial={ROUTE_TRANSITION.initial}
            animate={ROUTE_TRANSITION.animate}
            exit={ROUTE_TRANSITION.exit}
          >
            {/* keyed per route so a crashed page mounts a fresh boundary on the next navigation */}
            <ErrorBoundary key={location.pathname}>
              {/* Suspense inside the keyed motion div so route exits keep animating the committed old tree; the fallback shows only on cold chunk loads */}
              <Suspense fallback={<RouteFallback />}>
                <Routes location={location}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/new" element={<NewAndPopularPage />} />
                  <Route path="/anime" element={<AnimePage />} />
                  <Route path="/series" element={<SeriesPage />} />
                  <Route path="/movies" element={<MoviesPage />} />
                  <Route path="/my-list" element={<MyListPage />} />
                  <Route
                    path="/continue"
                    element={<ContinueWatchingPage />}
                  />
                  <Route path="/settings" element={<SettingsPage />} />
                  <Route path="/watch/movie/:id" element={<WatchPage />} />
                  <Route path="/watch/tv/:id" element={<WatchPage />} />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </Suspense>
            </ErrorBoundary>
          </motion.div>
        </AnimatePresence>
      </AppShell>
      {!choosingProfile && showDock && location.pathname !== "/settings" && <MiniPlayerDock />}
      {!choosingProfile && <CommandPalette />}
      <SourcesModal />
      <TitleDetailModal />
      <div className="grain" aria-hidden="true" />
      <Toaster />
    </SiteStyle.Provider>
  );
}

export default function App() {
  const cinema = useAppStore((s) => s.cinema);
  useLayoutEffect(() => {
    const root = document.documentElement.dataset;
    root.tone = cinema.tone;
    root.compact = String(cinema.compact);
    root.still = String(cinema.still);
  }, [cinema]);
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion={cinema.still ? "always" : "user"}>
        <BrowserRouter>
          <RoutedApp />
        </BrowserRouter>
      </MotionConfig>
    </QueryClientProvider>
  );
}
