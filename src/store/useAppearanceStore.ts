import { create } from "zustand";
import { persist } from "zustand/middleware";

// owner-requested wallpaper presets; every palette stays inside the
// design system (emerald accent, warm white ink, profile hues as light)
export type AmbientPreset =
  | "off"
  | "projector"
  | "aurora"
  | "ember"
  | "spotlight"
  | "gradient"
  | "custom";

export const AMBIENT_PRESETS: {
  id: AmbientPreset;
  label: string;
}[] = [
  { id: "off", label: "Off" },
  { id: "projector", label: "Projector" },
  { id: "aurora", label: "Aurora" },
  { id: "ember", label: "Ember" },
  { id: "spotlight", label: "Spotlight" },
  { id: "gradient", label: "Gradient" },
  { id: "custom", label: "Custom image" },
];

// stored at this key as a downscaled JPEG data URL; a wallpaper-sized
// PNG would blow the localStorage budget
export const WALLPAPER_KEY = "cryonex-wallpaper";

export const HOME_BACKDROP_PRESETS = [
  { id: "deep-ocean", label: "Deep ocean", start: "#081c38", end: "#006b73" },
  { id: "velvet", label: "Velvet", start: "#2b0d25", end: "#802b43" },
  { id: "projector", label: "Projector amber", start: "#271609", end: "#8f5426" },
  { id: "pine", label: "Midnight pine", start: "#071e13", end: "#3e6937" },
] as const;

export type HomeWallpaper = {
  mode: "design" | "off" | "preset" | "gradient" | "upload";
  preset: (typeof HOME_BACKDROP_PRESETS)[number]["id"];
  start: string;
  end: string;
  angle: number;
  shade: number;
};

export const DEFAULT_HOME_WALLPAPER: HomeWallpaper = {
  mode: "design", preset: "deep-ocean", start: "#172657", end: "#4f2365", angle: 140, shade: 52,
};

export function readHomeWallpaper(raw: unknown): HomeWallpaper {
  const value = (raw ?? {}) as Partial<HomeWallpaper>;
  const hex = (input: unknown, fallback: string) =>
    typeof input === "string" && /^#[\da-f]{6}$/i.test(input) ? input : fallback;
  const number = (input: unknown, max: number, fallback: number) =>
    typeof input === "number" && Number.isFinite(input) ? Math.round(Math.max(0, Math.min(max, input))) : fallback;
  return {
    mode: value.mode && ["design", "off", "preset", "gradient", "upload"].includes(value.mode) ? value.mode : "design",
    preset: HOME_BACKDROP_PRESETS.find(({ id }) => id === value.preset)?.id ?? DEFAULT_HOME_WALLPAPER.preset,
    start: hex(value.start, DEFAULT_HOME_WALLPAPER.start), end: hex(value.end, DEFAULT_HOME_WALLPAPER.end),
    angle: number(value.angle, 360, DEFAULT_HOME_WALLPAPER.angle),
    shade: number(value.shade, 80, DEFAULT_HOME_WALLPAPER.shade),
  };
}

export const DEFAULT_QUICK_SWITCH_URL = "https://www.youtube.com/";

export const QUICK_SWITCH_PRESETS: {
  id: string;
  label: string;
  url: string;
}[] = [
  { id: "youtube", label: "YouTube", url: "https://www.youtube.com/" },
  { id: "google", label: "Google", url: "https://www.google.com/" },
  { id: "wikipedia", label: "Wikipedia", url: "https://en.wikipedia.org/" },
];

export function normalizeQuickSwitchUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }
  const withScheme = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;
  try {
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function openQuickSwitchTarget(rawUrl?: string): void {
  const url =
    normalizeQuickSwitchUrl(
      rawUrl ?? useAppearanceStore.getState().quickSwitchUrl,
    ) ?? DEFAULT_QUICK_SWITCH_URL;

  const isTauri =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  if (isTauri) {
    void import("@tauri-apps/api/core")
      .then(({ invoke }) => invoke("open_external_url", { url }))
      .catch(() => {
        window.open(url, "_blank", "noopener,noreferrer");
      });
    return;
  }

  // Omit noopener from features so we can detect genuine popup blocks; sever opener right after.
  const opened = window.open(url, "_blank");
  if (opened) {
    opened.opener = null;
    opened.focus();
  } else {
    window.location.assign(url);
  }
}

interface AppearanceState {
  glass: boolean;
  setGlass: (v: boolean) => void;
  toggleGlass: () => void;
  windowGlass: boolean;
  setWindowGlass: (v: boolean) => void;
  toggleWindowGlass: () => void;
  homeWallpaper: HomeWallpaper;
  setHomeWallpaper: (patch: Partial<HomeWallpaper>) => void;
  ambientBackdrop: AmbientPreset;
  setAmbientBackdrop: (v: AmbientPreset) => void;
  // 0 to 100, scales every preset's light; custom images dim their scrim
  ambientIntensity: number;
  setAmbientIntensity: (v: number) => void;
  // compatibility mode: native blocker off and every player sandbox off,
  // for sources that refuse to play any other way
  autoServerRecovery: boolean;
  setAutoServerRecovery: (v: boolean) => void;
  compatibilityMode: boolean;
  setCompatibilityMode: (v: boolean) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (v: boolean) => void;
  toggleSidebarCollapsed: () => void;
  // double-E quick-switch destination (stops theater playback + switches tab)
  quickSwitchUrl: string;
  setQuickSwitchUrl: (url: string) => void;
}

export const useAppearanceStore = create<AppearanceState>()(
  persist(
    (set) => ({
      glass: false,
      setGlass: (v) => set({ glass: v }),
      toggleGlass: () => set((s) => ({ glass: !s.glass })),
      // default on: the spatial theater design is built on native vibrancy
      windowGlass: true,
      setWindowGlass: (v) => set({ windowGlass: v }),
      toggleWindowGlass: () => set((s) => ({ windowGlass: !s.windowGlass })),
      // default projector: owner-requested drifting light behind the glass
      homeWallpaper: DEFAULT_HOME_WALLPAPER,
      setHomeWallpaper: (patch) => set((s) => ({ homeWallpaper: readHomeWallpaper({ ...s.homeWallpaper, ...patch }) })),
      ambientBackdrop: "projector",
      setAmbientBackdrop: (v) => set({ ambientBackdrop: v }),
      ambientIntensity: 60,
      setAmbientIntensity: (v) => set({ ambientIntensity: v }),
      // owner-requested default on: embeds that refuse the sandbox must play
      autoServerRecovery: true,
      setAutoServerRecovery: (v) => set({ autoServerRecovery: v }),
      compatibilityMode: true,
      setCompatibilityMode: (v) => set({ compatibilityMode: v }),
      sidebarCollapsed: false,
      setSidebarCollapsed: (v) => set({ sidebarCollapsed: v }),
      toggleSidebarCollapsed: () =>
        set((s) => ({ sidebarCollapsed: !s.sidebarCollapsed })),
      quickSwitchUrl: DEFAULT_QUICK_SWITCH_URL,
      setQuickSwitchUrl: (url) =>
        set({
          quickSwitchUrl:
            normalizeQuickSwitchUrl(url) ?? DEFAULT_QUICK_SWITCH_URL,
        }),
    }),
    {
      name: "cryonex-appearance",
      version: 7,
      merge: (persisted, current) => ({ ...current, ...(persisted as Partial<AppearanceState>),
        homeWallpaper: readHomeWallpaper((persisted as Partial<AppearanceState> | undefined)?.homeWallpaper) }),
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as Partial<AppearanceState> & {
          ambientBackdrop?: boolean | AmbientPreset;
        };
        const quickSwitchUrl =
          normalizeQuickSwitchUrl(state.quickSwitchUrl ?? "") ??
          DEFAULT_QUICK_SWITCH_URL;
        if (version < 3) {
          // v2 stored a boolean; true becomes the projector preset
          return {
            ...state,
            sidebarCollapsed: state.sidebarCollapsed ?? false,
            quickSwitchUrl,
            compatibilityMode: true,
            ambientBackdrop:
              typeof state.ambientBackdrop === "string"
                ? state.ambientBackdrop
                : state.ambientBackdrop === false
                  ? "off"
                  : "projector",
          } as AppearanceState;
        }
        // v6: compatibility mode ships on by default for existing profiles too
        return {
          ...state,
          sidebarCollapsed: state.sidebarCollapsed ?? false,
          quickSwitchUrl,
          compatibilityMode: version < 6 ? true : state.compatibilityMode ?? true,
        } as AppearanceState;
      },
    },
  ),
);
