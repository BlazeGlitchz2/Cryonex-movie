import { Link, useSearchParams } from "react-router-dom";
import { PersonalCinema, ProfileHeader } from "../components/profile/PersonalCinema";
import { CinemaPassPanel } from "../components/profile/CinemaPassPanel";
import "./settings.css";
import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { ExternalLink, Server, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, FormEvent } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { DestructiveRow } from "../components/settings/DestructiveRow";
import Switch from "../components/settings/Switch";
import {
  AMBIENT_PRESETS,
  QUICK_SWITCH_PRESETS,
  normalizeQuickSwitchUrl,
  openQuickSwitchTarget,
  useAppearanceStore,
  WALLPAPER_KEY,
} from "../store/useAppearanceStore";
import type { AmbientPreset } from "../store/useAppearanceStore";
import {
  clearWallpaperBlob,
  saveWallpaperBlob,
} from "../services/wallpaperStore";
import { useAppStore } from "../store/useAppStore";
import { useSearchHistoryStore } from "../store/useSearchHistoryStore";
import { useToastStore } from "../store/useToastStore";
import { useUIStore } from "../store/useUIStore";
import { EXPO_OUT } from "../services/motion";

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.34, ease: EXPO_OUT } },
};

// swatch previews use the preset's own light, never a second palette
const PRESET_SWATCH: Record<AmbientPreset, CSSProperties> = {
  off: { background: "#161614" },
  projector: {
    background: "radial-gradient(circle at 38% 38%, #46D369, #161614 72%)",
  },
  aurora: {
    background:
      "linear-gradient(200deg, #46D369, #2E9E4F 45%, #f5f5f7 92%)",
  },
  ember: {
    background: "radial-gradient(circle at 60% 60%, #E50914, #F5B50A 85%)",
  },
  spotlight: {
    background:
      "linear-gradient(to bottom, #f5f5f7, rgba(245,245,247,0.15) 60%, #161614)",
  },
  gradient: {
    background:
      "linear-gradient(115deg, #121312, #2E9E4F 35%, #46D369 55%, #f5f5f7 80%)",
  },
  custom: {
    background:
      "linear-gradient(135deg, #161614 40%, #2E9E4F 60%, #f5f5f7 100%)",
  },
};

// wallpapers live as downscaled JPEG data URLs; raw phone photos would
// blow the localStorage budget, so big files come down to 1600px wide
async function downscaleToDataUrl(file: File): Promise<string | null> {
  const original = await new Promise<string | null>((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : null);
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
  if (!original) {
    return null;
  }
  const image = await new Promise<HTMLImageElement | null>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = original;
  });
  if (!image) {
    return null;
  }
  const maxW = 1600;
  const scale = Math.min(1, maxW / image.width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.8);
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <motion.section
      variants={rise}
      id={title.toLowerCase().replaceAll(" ", "-")}
      tabIndex={-1}
      className="scroll-mt-6 border-t border-rim pt-6 pb-2"
    >
      <h2 className="font-display text-lg font-semibold text-ink">
        {title}
      </h2>
      {description && (
        <p className="mt-1 text-sm text-ink-dim">{description}</p>
      )}
      <div className="mt-4">{children}</div>
    </motion.section>
  );
}

function AppearanceRow({
  title,
  description,
  checked,
  label,
  onToggle,
}: {
  title: string;
  description: string;
  checked: boolean;
  label: string;
  onToggle: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between">
      <div className="min-w-0">
        <p className="text-sm text-ink">{title}</p>
        <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-dim">{description}</p>
      </div>
      <Switch checked={checked} label={label} onToggle={onToggle} />
    </div>
  );
}

function BackdropPicker() {
  const ambientBackdrop = useAppearanceStore(
    (state) => state.ambientBackdrop,
  );
  const setAmbientBackdrop = useAppearanceStore(
    (state) => state.setAmbientBackdrop,
  );
  const buttonsRef = useRef(new Map<AmbientPreset, HTMLButtonElement>());

  const move = (direction: 1 | -1) => {
    const index = AMBIENT_PRESETS.findIndex(
      (preset) => preset.id === ambientBackdrop,
    );
    const next =
      AMBIENT_PRESETS[
        (index + direction + AMBIENT_PRESETS.length) % AMBIENT_PRESETS.length
      ];
    setAmbientBackdrop(next.id);
    buttonsRef.current.get(next.id)?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Animated backdrop"
      onKeyDown={onKeyDown}
      className="flex flex-wrap gap-2"
    >
      {AMBIENT_PRESETS.map((preset) => {
        const active = preset.id === ambientBackdrop;
        return (
          <button
            key={preset.id}
            ref={(el) => {
              if (el) {
                buttonsRef.current.set(preset.id, el);
              } else {
                buttonsRef.current.delete(preset.id);
              }
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => setAmbientBackdrop(preset.id)}
            className={`flex min-h-11 items-center gap-2.5 rounded-ctl border px-3.5 text-sm transition-colors duration-[250ms] ease-in-out active:scale-[0.96] ${
              active
                ? "border-white/25 bg-white/[0.08] text-ink"
                : "border-hairline text-ink-dim hover:border-white/15 hover:text-ink"
            }`}
          >
            <span
              aria-hidden="true"
              className="size-6 shrink-0 rounded-md border border-hairline"
              style={PRESET_SWATCH[preset.id]}
            />
            {preset.label}
          </button>
        );
      })}
    </div>
  );
}

const UI_UPDATE_ENTRIES = [
  {id: "redline", title: "Redline", note: "A Persona 5-inspired command menu: angled navigation, a cut-paper feature reel and a numbered catalogue. Use the arrow keys to move and Enter to choose."},
  {id: "softform", title: "Softform", note: "A light neumorphic deck with inset artwork, raised controls and a tactile title selector. The player stays dark around your film."},
] as const;
const sections = [
  ["personal", "Personalize"], ["transfer", "Transfer"],
  ["device", "Device"], ["data", "Data"], ["updates", "What’s new"],
] as const;

export function SettingsPage() {
  const [params, setParams] = useSearchParams();
  const page = sections.find(([key]) => key === params.get("section"))?.[0] ?? "personal";
  const glass = useAppearanceStore((state) => state.glass);
  const setGlass = useAppearanceStore((state) => state.setGlass);
  const windowGlass = useAppearanceStore((state) => state.windowGlass);
  const setWindowGlass = useAppearanceStore(
    (state) => state.setWindowGlass,
  );
  const ambientBackdrop = useAppearanceStore(
    (state) => state.ambientBackdrop,
  );
  const setAmbientBackdrop = useAppearanceStore(
    (state) => state.setAmbientBackdrop,
  );
  const ambientIntensity = useAppearanceStore(
    (state) => state.ambientIntensity,
  );
  const setAmbientIntensity = useAppearanceStore(
    (state) => state.setAmbientIntensity,
  );
  const compatibilityMode = useAppearanceStore(
    (state) => state.compatibilityMode,
  );
  const setCompatibilityMode = useAppearanceStore(
    (state) => state.setCompatibilityMode,
  );
  const quickSwitchUrl = useAppearanceStore((state) => state.quickSwitchUrl);
  const setQuickSwitchUrl = useAppearanceStore(
    (state) => state.setQuickSwitchUrl,
  );
  const [quickUrlDraft, setQuickUrlDraft] = useState(quickSwitchUrl);
  const [quickUrlError, setQuickUrlError] = useState<string | null>(null);
  const pushToast = useToastStore((state) => state.pushToast);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);

  const [wallpaperSet, setWallpaperSet] = useState(() => {
    try {
      return localStorage.getItem(WALLPAPER_KEY) !== null;
    } catch {
      return false;
    }
  });

  const onWallpaperPick = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }
    const isVideo = file.type.startsWith("video/");
    const isGif = file.type === "image/gif";
    if (isVideo || isGif) {
      // animated art cannot survive canvas downscaling, it stays raw;
      // a hard size cap keeps IndexedDB and the video decoder honest
      if (file.size > 40 * 1024 * 1024) {
        pushToast({ title: "Keep videos and GIFs under 40 MB." });
        return;
      }
      try {
        await saveWallpaperBlob(file);
        localStorage.setItem(
          WALLPAPER_KEY,
          JSON.stringify({
            kind: isGif ? "gif" : "video",
            mime: file.type,
            v: Date.now(),
          }),
        );
      } catch {
        pushToast({ title: "Could not store that file." });
        return;
      }
      window.dispatchEvent(new StorageEvent("storage"));
      setWallpaperSet(true);
      setAmbientBackdrop("custom");
      pushToast({ title: "Wallpaper set", tone: "success" });
      event.target.value = "";
      return;
    }
    const dataUrl = await downscaleToDataUrl(file);
    if (!dataUrl) {
      pushToast({ title: "Could not read that image." });
      return;
    }
    try {
      localStorage.setItem(WALLPAPER_KEY, dataUrl);
    } catch {
      pushToast({ title: "Image still too large, try a smaller one." });
      return;
    }
    // same-tab refresh; the backdrop listens for storage events
    window.dispatchEvent(new StorageEvent("storage"));
    setWallpaperSet(true);
    setAmbientBackdrop("custom");
    pushToast({ title: "Wallpaper set", tone: "success" });
    event.target.value = "";
  };

  const applyQuickSwitchUrl = (raw: string) => {
    const normalized = normalizeQuickSwitchUrl(raw);
    if (!normalized) {
      setQuickUrlError("Enter a valid http or https address.");
      return;
    }
    setQuickUrlError(null);
    setQuickSwitchUrl(normalized);
    setQuickUrlDraft(normalized);
    pushToast({ title: "Quick switch destination saved", tone: "success" });
  };

  const onQuickSwitchSubmit = (event: FormEvent) => {
    event.preventDefault();
    applyQuickSwitchUrl(quickUrlDraft);
  };

  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const enabled = providers.filter((provider) => provider.enabled);
  const active = enabled.find((provider) => provider.id === activeProviderId);
  const cinemaOS = providers.find((provider) => provider.id === "cinemaos");
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const toggleProviderEnabled = useAppStore((state) => state.toggleProviderEnabled);
  function useCinemaOS() {
    if (!cinemaOS) return;
    if (!cinemaOS.enabled) toggleProviderEnabled(cinemaOS.id);
    setActiveProvider(cinemaOS.id);
    pushToast({ title: "CinemaOS is now your default server", tone: "success" });
  }
  const watchlist = useAppStore((state) => state.watchlist);
  const continueWatching = useAppStore((state) => state.continueWatching);
  const removeFromWatchlist = useAppStore(
    (state) => state.removeFromWatchlist,
  );
  const removeFromContinueWatching = useAppStore(
    (state) => state.removeFromContinueWatching,
  );
  const recentSearches = useSearchHistoryStore((state) => state.recent);
  const clearRecent = useSearchHistoryStore((state) => state.clearRecent);

  return (
    <div className="cx-settings studio">
      <ProfileHeader />
      <nav className="studio-tabs" aria-label="Settings sections">
        {sections.map(([key, label]) => (
          <button key={key} type="button" aria-current={page === key ? "page" : undefined}
            onClick={() => setParams(key === "personal" ? {} : { section: key }, { replace: true })}>
            {label}
          </button>
        ))}
      </nav>
      {page === "updates" && <section className="studio-updates" aria-labelledby="double-feature-update">
        <p className="update-kicker">Patch notes · Appearance</p>
        <h2 id="double-feature-update">Two new ways to browse</h2>
        <p>Preview either look in your cinema. Nothing changes for your profile until you apply it.</p>
        <ul>{UI_UPDATE_ENTRIES.map(({id, title, note}) => <li key={id}>
          <span className="studio-style-preview" data-preview={id} aria-hidden><i /><i /><i /><i /></span>
          <div><h3>{title}</h3><p>{note}</p><Link to={"/?uiPreview=" + id}>Preview {title} <span aria-hidden>↗</span></Link></div>
        </li>)}</ul>
        <h3>Smoother browsing</h3>
        <p>On Chromium browsers, offscreen shelf artwork waits until you’re nearer to it. The featured picture still loads first.</p>
      </section>}
      {page === "personal" && <PersonalCinema />}
      {page === "transfer" && <div className="studio-columns studio-transfer">
        <aside>
          <h2>Switch devices</h2>
          <p>Use a Cryonex pass to copy this profile to another browser or device. No account needed.</p>
          <ol>
            <li>Create a pass with a private code.</li>
            <li>Move the encrypted text or file to your other device.</li>
            <li>Choose Import pass and unlock it with that code.</li>
          </ol>
          <p>Your code alone can’t retrieve your library. Make a fresh pass to transfer later changes.</p>
        </aside>
        <CinemaPassPanel />
      </div>}
      {page === "device" && <motion.div key="device" variants={stagger} initial="hidden" animate="show"
        className="studio-legacy space-y-5">
          <p className="text-sm text-ink-dim">Glass, backdrops and shortcuts are shared on this device. Sources belong to each profile.</p>
          <SectionCard
            title="Appearance"
          >
            <div className="divide-y divide-hairline">
              {"__TAURI_INTERNALS__" in window && <AppearanceRow
                title="Desktop window"
                description="The whole window turns frosted glass over your desktop. Off gives a solid charcoal window."
                checked={windowGlass}
                label="Desktop window"
                onToggle={() => {
                  setWindowGlass(!windowGlass);
                  pushToast({
                    title: !windowGlass
                      ? "Desktop glass on"
                      : "Desktop glass off",
                  });
                }}
              />}
              <AppearanceRow
                title="Glass surfaces"
                description="Frosted translucent panels on modals, rows and the player bar. The dock is glass either way."
                checked={glass}
                label="Glass surfaces"
                onToggle={() => {
                  setGlass(!glass);
                  pushToast({
                    title: !glass ? "Glass surfaces on" : "Glass surfaces off",
                  });
                }}
              />
              <div className="pt-4">
                <p className="text-sm text-ink">Animated backdrop</p>
                <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-dim">
                  Slow light drifts behind the window glass. Desktop layout
                  only, off on phones and tablets.
                </p>
                <div className="mt-3">
                  <BackdropPicker />
                </div>
                {ambientBackdrop !== "off" && (
                  <div className="mt-4">
                    <label
                      htmlFor="backdrop-intensity"
                      className="text-xs text-ink-dim"
                    >
                      Intensity, {ambientIntensity} of 100
                    </label>
                    <input
                      id="backdrop-intensity"
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={ambientIntensity}
                      onChange={(event) =>
                        setAmbientIntensity(Number(event.target.value))
                      }
                      className="mt-2 h-11 w-full max-w-xs cursor-pointer accent-accent"
                    />
                  </div>
                )}
                {ambientBackdrop === "custom" && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <label
                      htmlFor="wallpaper-file"
                      className="flex min-h-11 cursor-pointer items-center gap-2 rounded-ctl border border-hairline px-4 text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out hover:border-white/15 hover:text-ink"
                    >
                      <Upload size={15} aria-hidden="true" />
                      Choose image or video
                    </label>
                    <input
                      id="wallpaper-file"
                      type="file"
                      accept="image/*,video/mp4,video/webm,video/quicktime"
                      className="sr-only"
                      onChange={onWallpaperPick}
                    />
                    {wallpaperSet && (
                      <button
                        data-action="secondary"
                        type="button"
                        onClick={() => {
                          try {
                            localStorage.removeItem(WALLPAPER_KEY);
                          } catch {
                            // an unset key is the same as a missing one
                          }
                          void clearWallpaperBlob();
                          window.dispatchEvent(
                            new StorageEvent("storage"),
                          );
                          setWallpaperSet(false);
                          pushToast({ title: "Wallpaper removed" });
                        }}
                        className="flex min-h-11 items-center gap-2 rounded-ctl border border-hairline px-4 text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out hover:border-white/15 hover:text-ink"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Remove
                      </button>
                    )}
                    <p className="w-full text-xs text-ink-dim">
                      Images scale to 1600px. Videos and GIFs up to 40 MB
                      stay on this device and loop muted.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            title="Streaming sources"
            description="Choose which sources this profile can use."
          >
            <div className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-center md:justify-between">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm text-ink">
                  <span
                    aria-hidden="true"
                    className={`size-1.5 shrink-0 rounded-full ${
                      active ? "bg-emerald" : "bg-white/25"
                    }`}
                  />
                  <Server size={14} aria-hidden="true" className="text-ink-dim" />
                  <span className="truncate font-medium">
                    {active ? active.name : "No server"}
                  </span>
                  {active?.badge && (
                    <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-ink-dim">
                      {active.badge}
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-ink-dim">
                  {enabled.length} of {providers.length} sources enabled
                </p>
              </div>
              <button
                data-action="primary"
                type="button"
                onClick={() => setSourcesOpen(true)}
                className="flex h-11 items-center justify-center rounded-lg bg-accent px-7 text-sm font-bold text-canvas transition duration-[250ms] ease-in-out hover:bg-white/80 active:scale-[0.96]"
              >
                Manage sources
              </button>
            </div>
            <div className="mt-4 border-t border-hairline pt-2">
              {cinemaOS && <div className="flex flex-col gap-3 border-b border-hairline py-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-ink">CinemaOS</p>
                  <p className="mt-1 text-sm text-ink-dim">{active?.id === cinemaOS.id
                    ? "Your default server. Other enabled sources remain available as backups."
                    : "Try CinemaOS first when you start a movie or episode."}</p>
                </div>
                {active?.id !== cinemaOS.id && <button data-action="secondary" type="button" onClick={useCinemaOS}>
                  {cinemaOS.enabled ? "Make CinemaOS default" : "Enable CinemaOS and make default"}
                </button>}
              </div>}
              <div className="flex flex-col gap-3 py-3 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0">
                  <p className="text-sm text-ink">Compatibility mode</p>
                  <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-dim">
                    Some sources play through hosts no allowlist can
                    predict, or refuse inside the sandbox. This turns ad
                    blocking off, drops the sandbox, and lets embedded
                    players load from any host.
                  </p>
                </div>
                <Switch
                  checked={compatibilityMode}
                  label="Compatibility mode"
                  onToggle={() => {
                    setCompatibilityMode(!compatibilityMode);
                    pushToast({
                      title: !compatibilityMode
                        ? "Compatibility mode on, ads possible"
                        : "Compatibility mode off",
                    });
                  }}
                />
              </div>
              <p className="text-xs leading-relaxed text-ink-dim">
                Per-source opt-out stays available in Manage sources, for
                keeping the rest protected.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            title="Quick switch"
            description="Press E twice quickly anywhere outside text fields to stop active playback and switch straight to another site."
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-ink">
                  <span>Shortcut</span>
                  <span className="inline-flex items-center gap-1">
                    <kbd className="rounded-ctl border border-hairline bg-surface-2 px-2 py-0.5 font-mono text-xs text-ink">
                      E
                    </kbd>
                    <kbd className="rounded-ctl border border-hairline bg-surface-2 px-2 py-0.5 font-mono text-xs text-ink">
                      E
                    </kbd>
                  </span>
                </div>
                <button
                  data-action="secondary"
                  type="button"
                  onClick={() => openQuickSwitchTarget(quickSwitchUrl)}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-4 text-sm font-semibold text-ink transition-colors duration-[250ms] ease-in-out hover:bg-white/15 active:scale-[0.96]"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  Test quick switch
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {QUICK_SWITCH_PRESETS.map((preset) => {
                  const selected =
                    normalizeQuickSwitchUrl(quickSwitchUrl) ===
                    normalizeQuickSwitchUrl(preset.url);
                  return (
                    <button
                      data-action="choice"
                      key={preset.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => applyQuickSwitchUrl(preset.url)}
                      className={`min-h-11 rounded-ctl border px-3.5 text-sm transition-colors duration-[250ms] ease-in-out active:scale-[0.96] ${
                        selected
                          ? "border-white/25 bg-white/[0.08] text-ink"
                          : "border-hairline text-ink-dim hover:border-white/15 hover:text-ink"
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <form
                onSubmit={onQuickSwitchSubmit}
                className="flex flex-col gap-2 sm:flex-row"
              >
                <label htmlFor="quick-switch-url" className="sr-only">
                  Quick switch URL
                </label>
                <input
                  id="quick-switch-url"
                  aria-invalid={!!quickUrlError}
                  aria-describedby={quickUrlError ? "quick-switch-error" : undefined}
                  type="url"
                  inputMode="url"
                  value={quickUrlDraft}
                  onChange={(event) => {
                    setQuickUrlDraft(event.target.value);
                    if (quickUrlError) {
                      setQuickUrlError(null);
                    }
                  }}
                  placeholder="https://www.youtube.com"
                  className="min-h-11 min-w-0 flex-1 rounded-ctl border border-hairline bg-white/[0.04] px-3 text-sm text-ink placeholder:text-ink-dim focus:border-white/40 max-lg:text-base"
                />
                <button
                  data-action="primary"
                  type="submit"
                  disabled={!quickUrlDraft.trim() || quickUrlDraft === quickSwitchUrl}
                  className="min-h-11 shrink-0 rounded-lg bg-accent px-5 text-sm font-bold text-canvas transition-colors duration-[250ms] ease-in-out hover:bg-white/80 active:scale-[0.96]"
                >
                  {quickUrlDraft === quickSwitchUrl ? "Saved" : "Save URL"}
                </button>
              </form>
              {quickUrlError && (
                <p id="quick-switch-error" role="alert" className="text-xs text-red-400">
                  {quickUrlError}
                </p>
              )}
            </div>
          </SectionCard>

      </motion.div>}
      {page === "data" && <motion.div key="data" variants={stagger} initial="hidden" animate="show"
        className="studio-legacy space-y-5">
          <SectionCard
            title="Your data"
            description="Clearing removes the active profile's records on this device."
          >
            <div className="divide-y divide-hairline">
              <DestructiveRow
                label="Clear continue watching"
                description={
                  continueWatching.length > 0
                    ? `${continueWatching.length} titles in progress.`
                    : "Nothing in progress."
                }
                disabled={continueWatching.length === 0}
                onConfirm={() => {
                  // only single-item removal exists in the store, loop is fine at personal scale
                  continueWatching.forEach((entry) =>
                    removeFromContinueWatching(entry.id, entry.mediaType),
                  );
                  pushToast({
                    title: "Continue watching cleared",
                    tone: "success",
                  });
                }}
              />
              <DestructiveRow
                label="Clear watchlist"
                description={
                  watchlist.length > 0
                    ? `${watchlist.length} titles saved.`
                    : "Nothing saved yet."
                }
                disabled={watchlist.length === 0}
                onConfirm={() => {
                  watchlist.forEach((entry) =>
                    removeFromWatchlist(entry.id, entry.mediaType),
                  );
                  pushToast({ title: "Watchlist cleared", tone: "success" });
                }}
              />
              <DestructiveRow
                label="Clear search history"
                description={
                  recentSearches.length > 0
                    ? `${recentSearches.length} recent searches.`
                    : "No recent searches."
                }
                disabled={recentSearches.length === 0}
                onConfirm={() => {
                  clearRecent();
                  pushToast({
                    title: "Search history cleared",
                    tone: "success",
                  });
                }}
              />
            </div>
          </SectionCard>

          <SectionCard
            title="About"
            description="Cryonex, a personal cinema hub."
          >
            <p className="text-sm leading-relaxed text-ink-dim">
              Cryonex uses TMDB information and the playback sources you choose.
              Each browser stores your library locally. Save a pass before clearing your browser data.
            </p>
          </SectionCard>
      </motion.div>}
    </div>
  );
}

export default SettingsPage;
