import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import { getLocalWallpaperMedia, type LocalWallpaperMedia } from "../../services/wallpaperStore";
import { HOME_BACKDROP_PRESETS, WALLPAPER_KEY, useAppearanceStore } from "../../store/useAppearanceStore";
import { useAppStore } from "../../store/useAppStore";
import "./custom-home-backdrop.css";

function useUploadedWallpaper(enabled: boolean, still: boolean) {
  const [current, setCurrent] = useState<LocalWallpaperMedia | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let revision = 0;
    let owned: string | undefined;
    const refresh = (event?: StorageEvent) => {
      if (event?.key && event.key !== WALLPAPER_KEY) return;
      const request = ++revision;
      void getLocalWallpaperMedia(WALLPAPER_KEY, still).then((next) => {
        if (request !== revision) {
          if (next?.objectUrl) URL.revokeObjectURL(next.src);
          return;
        }
        if (owned) URL.revokeObjectURL(owned);
        owned = next?.objectUrl ? next.src : undefined;
        setCurrent(next);
      });
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => {
      revision++;
      window.removeEventListener("storage", refresh);
      if (owned) URL.revokeObjectURL(owned);
      setCurrent(null);
    };
  }, [enabled, still]);
  return enabled && (!still || current?.kind === "photo") ? current : null;
}

const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
const subscribeMotion = (update: () => void) => {
  motionPreference.addEventListener("change", update);
  return () => motionPreference.removeEventListener("change", update);
};

export function CustomHomeBackdrop() {
  const wallpaper = useAppearanceStore((s) => s.homeWallpaper);
  const still = useAppStore((s) => s.cinema.still);
  const reduce = useSyncExternalStore(subscribeMotion, () => motionPreference.matches);
  const media = useUploadedWallpaper(wallpaper.mode === "upload", still || !!reduce);
  if (wallpaper.mode === "design") return null;
  const preset = HOME_BACKDROP_PRESETS.find((entry) => entry.id === wallpaper.preset) ?? HOME_BACKDROP_PRESETS[0];
  const {start,end} = wallpaper.mode === "preset" ? preset : wallpaper;
  const color = wallpaper.mode === "off" ? "#0d1119" : `linear-gradient(${wallpaper.angle}deg,${start},${end})`;
  return <div aria-hidden="true" className="cx-personal-wallpaper" data-wallpaper-mode={wallpaper.mode}
    style={{ "--cx-wallpaper-color": color, "--cx-wallpaper-shade": Math.max(0.18, wallpaper.shade / 100) } as CSSProperties}>
    <div className="cx-wallpaper-image">
      {media?.kind === "video" && <video key={media.src} src={media.src} preload="metadata" autoPlay muted loop playsInline />}
      {media && media.kind !== "video" && <img key={media.src} src={media.src} alt="" />}
    </div>
  </div>;
}
