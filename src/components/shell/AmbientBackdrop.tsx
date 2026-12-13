import { useEffect, useRef, useState } from "react";
import { useAppStore } from "../../store/useAppStore";
import { AnimatePresence, motion } from "framer-motion";
import { useAppearanceStore } from "../../store/useAppearanceStore";
import type { AmbientPreset } from "../../store/useAppearanceStore";
import { WALLPAPER_KEY } from "../../store/useAppearanceStore";
import { readWallpaperBlob } from "../../services/wallpaperStore";
import { EXPO_OUT } from "../../services/motion";

interface Blob {
  className: string;
  style: React.CSSProperties;
  // base opacity; the intensity slider multiplies it (0.5x to 1.8x).
  // inline, because CSS opacity caps at 1 and the layer wrapper cannot carry it
  base: number;
}

const EMERALD = "#2E9E4F";
const EMERALD_BRIGHT = "#46D369";
const WARM_WHITE = "#F5F5F7";
const AMBER = "#F5B50A";
const CRIMSON = "#E50914";

// owner feedback: the presets must be visible, not a whisper
const PRESET_BLOBS: Record<
  Exclude<AmbientPreset, "off" | "custom">,
  Blob[]
> = {
  projector: [
    {
      className:
        "ambient-blob-a absolute -left-[8%] -top-[24%] h-[75vh] w-[55vw] rounded-full blur-[64px]",
      style: {
        background: `radial-gradient(circle at 40% 40%, ${EMERALD_BRIGHT}, ${EMERALD} 60%, transparent 72%)`,
      },
      base: 0.22,
    },
    {
      className:
        "ambient-blob-b absolute right-[-12%] top-[8%] h-[65vh] w-[45vw] rounded-full blur-[72px]",
      style: {
        background: `radial-gradient(circle at 50% 50%, ${WARM_WHITE}, transparent 70%)`,
      },
      base: 0.13,
    },
    {
      className:
        "ambient-blob-c absolute bottom-[-30%] left-[18%] h-[70vh] w-[50vw] rounded-full blur-[64px]",
      style: {
        background: `radial-gradient(circle at 45% 55%, ${EMERALD}, transparent 72%)`,
      },
      base: 0.17,
    },
  ],
  aurora: [
    {
      className:
        "ambient-ribbon-a absolute -left-[15%] -top-[30%] h-[160vh] w-[34vw] rounded-full blur-[72px]",
      style: {
        background: `linear-gradient(200deg, ${EMERALD_BRIGHT}, ${EMERALD} 45%, transparent 78%)`,
      },
      base: 0.22,
    },
    {
      className:
        "ambient-ribbon-b absolute -right-[12%] -top-[24%] h-[150vh] w-[28vw] rounded-full blur-[48px]",
      style: {
        background: `linear-gradient(160deg, ${WARM_WHITE}, ${EMERALD} 55%, transparent 82%)`,
      },
      base: 0.15,
    },
    {
      className:
        "ambient-blob-c absolute bottom-[-38%] left-[24%] h-[60vh] w-[46vw] rounded-full blur-[72px]",
      style: {
        background: `radial-gradient(circle at 50% 50%, ${EMERALD}, transparent 72%)`,
      },
      base: 0.13,
    },
  ],
  ember: [
    {
      className:
        "ambient-ember-a absolute -left-[6%] bottom-[-32%] h-[80vh] w-[52vw] rounded-full blur-[64px]",
      style: {
        background: `radial-gradient(circle at 45% 30%, ${AMBER}, ${CRIMSON} 60%, transparent 72%)`,
      },
      base: 0.22,
    },
    {
      className:
        "ambient-ember-b absolute right-[-10%] bottom-[-40%] h-[75vh] w-[46vw] rounded-full blur-[72px]",
      style: {
        background: `radial-gradient(circle at 55% 45%, ${CRIMSON}, transparent 72%)`,
      },
      base: 0.19,
    },
    {
      className:
        "ambient-blob-b absolute left-[30%] top-[6%] h-[45vh] w-[34vw] rounded-full blur-[72px]",
      style: {
        background: `radial-gradient(circle at 50% 50%, ${AMBER}, transparent 70%)`,
      },
      base: 0.11,
    },
  ],
  spotlight: [
    {
      className:
        "ambient-beam-a absolute -left-[10%] -top-[30%] h-[130vh] w-[16vw] blur-[24px]",
      style: {
        background: `linear-gradient(to bottom, ${WARM_WHITE}, transparent 72%)`,
      },
      base: 0.17,
    },
    {
      className:
        "ambient-beam-b absolute right-[-8%] -top-[30%] h-[130vh] w-[14vw] blur-[48px]",
      style: {
        background: `linear-gradient(to bottom, ${WARM_WHITE}, transparent 70%)`,
      },
      base: 0.14,
    },
    {
      className:
        "ambient-blob-c absolute bottom-[-45%] left-[30%] h-[65vh] w-[40vw] rounded-full blur-[72px]",
      style: {
        background: `radial-gradient(circle at 50% 50%, ${EMERALD}, transparent 72%)`,
      },
      base: 0.13,
    },
  ],
  gradient: [
    {
      // oversized sheet translating on x: the whole window becomes a slow
      // cinema gradient, transform-only so it stays cheap
      className:
        "ambient-gradient absolute -left-[70%] -top-[10%] h-[120vh] w-[240vw] blur-[24px]",
      style: {
        background: `linear-gradient(115deg, #121312 0%, ${EMERALD} 28%, ${EMERALD_BRIGHT} 46%, ${WARM_WHITE} 62%, ${EMERALD} 78%, #121312 100%)`,
      },
      base: 0.32,
    },
  ],
};

type Wallpaper =
  | { kind: "dataurl"; src: string }
  | { kind: "gif"; url: string }
  | { kind: "video"; url: string }
  | null;

async function loadWallpaper(): Promise<Wallpaper> {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(WALLPAPER_KEY);
  } catch {
    return null;
  }
  if (!raw) {
    return null;
  }
  // legacy stills are plain data URLs; animated art is a metadata JSON
  // pointing at the IndexedDB blob
  if (raw.startsWith("data:")) {
    return { kind: "dataurl", src: raw };
  }
  try {
    const meta = JSON.parse(raw) as { kind?: string; mime?: string };
    if (meta.kind !== "gif" && meta.kind !== "video") {
      return null;
    }
    const blob = await readWallpaperBlob();
    if (!blob) {
      return null;
    }
    return { kind: meta.kind, url: URL.createObjectURL(blob) };
  } catch {
    return null;
  }
}

// the video wallpaper is ambient decoration, so reduced motion pauses it
function WallpaperVideo({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      return;
    }
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => {
      if (query.matches || document.hidden) {
        video.pause();
      } else {
        void video.play().catch(() => {
          // autoplay refusal just leaves the first frame showing
        });
      }
    };
    sync();
    query.addEventListener("change", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      document.removeEventListener("visibilitychange", sync);
      query.removeEventListener("change", sync);
    };
  }, [src]);
  return (
    <video
      ref={videoRef}
      src={src}
      // WKWebView can sit on the first frame without an explicit preload
      preload="auto"
      muted
      loop
      playsInline
      aria-hidden="true"
      className="absolute inset-0 h-full w-full object-cover"
    />
  );
}

function useWallpaper(enabled: boolean): Wallpaper {
  const [wallpaper, setWallpaper] = useState<Wallpaper>(null);
  useEffect(() => {
    if (!enabled) return;
    let revision = 0;
    let objectUrl: string | null = null;
    const refresh = (event?: StorageEvent) => {
      if (event?.key && event.key !== WALLPAPER_KEY) return;
      const request = ++revision;
      void loadWallpaper().then((next) => {
        const url = next && next.kind !== "dataurl" ? next.url : null;
        if (request !== revision) {
          if (url) URL.revokeObjectURL(url);
          return;
        }
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        objectUrl = url;
        setWallpaper(next);
      });
    };
    refresh();
    window.addEventListener("storage", refresh);
    return () => {
      revision++;
      window.removeEventListener("storage", refresh);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setWallpaper(null);
    };
  }, [enabled]);
  return wallpaper;
}

// Desktop-only projector haze behind the window glass. Hidden below lg
// so phones and tablets never pay the large-blur GPU cost. Blur radii stay
// at half the light diameter: the gradients already fade to transparent,
// so the blur only has to smooth the last stop, not the whole blob.
export function AmbientBackdrop() {
  const ambientBackdrop = useAppearanceStore((state) => state.ambientBackdrop);
  const ambientIntensity = useAppearanceStore(
    (state) => state.ambientIntensity,
  );
  const wallpaper = useWallpaper(ambientBackdrop === "custom");

  // intensity 0-100 maps to a 0.5x..1.8x light multiplier
  const k = 0.5 + (ambientIntensity / 100) * 1.3;

  // custom without a stored wallpaper renders nothing, so the previous
  // preset still gets its crossfade out before the wallpaper arrives
  const still = useAppStore((s) => s.cinema.still);
  const hasCustomArt = ambientBackdrop !== "custom" ||
    (wallpaper !== null && (!still || wallpaper.kind === "dataurl"));

  return (
    <AnimatePresence>
      {ambientBackdrop !== "off" && hasCustomArt && (
        <motion.div
          key={ambientBackdrop}
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          // ambient tier: preset swaps read like a slow lighting change
          transition={{ duration: 0.75, ease: EXPO_OUT }}
          className="pointer-events-none fixed inset-0 z-0 hidden overflow-hidden lg:block"
        >
          {ambientBackdrop === "custom" && wallpaper ? (
            <>
              {wallpaper.kind === "video" ? (
                <WallpaperVideo src={wallpaper.url} />
              ) : (
                <img
                  src={wallpaper.kind === "dataurl" ? wallpaper.src : wallpaper.url}
                  alt=""
                  loading="eager"
                  decoding="sync"
                  className="absolute inset-0 h-full w-full object-cover"
                  // composited layer so the wallpaper paints without a repaint jog
                  style={{ opacity: Math.min(k, 1), transform: "translateZ(0)" }}
                />
              )}
              {/* scrim keeps text over the Wallpaper readable */}
              <div className="absolute inset-0 bg-canvas/45" />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "linear-gradient(to top, rgba(18,19,18,0.6), transparent 60%)",
                }}
              />
            </>
          ) : (
            ambientBackdrop !== "custom" &&
            PRESET_BLOBS[ambientBackdrop].map((blob, index) => (
              <div
                key={index}
                className={blob.className}
                style={{ ...blob.style, opacity: Math.min(blob.base * k, 1) }}
              />
            ))
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default AmbientBackdrop;
