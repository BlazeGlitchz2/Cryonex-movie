import { Film } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { IMAGE_RETRY_DELAYS } from "../../services/imageRetry";
import { tmdbImageUrl } from "../../services/tmdb";

type TmdbSize = "w342" | "w500" | "w780" | "w1280" | "original";

const STALL_TIMEOUT_MS = 9000;
const artworkCallbacks = new WeakMap<Element, () => void>();
let artworkObserver: IntersectionObserver | undefined;

function watchArtwork(image: HTMLImageElement, near: () => void) {
  artworkObserver ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      artworkCallbacks.get(entry.target)?.();
      artworkCallbacks.delete(entry.target);
      artworkObserver?.unobserve(entry.target);
    }
  }, { rootMargin: "300px" });
  artworkCallbacks.set(image, near);
  artworkObserver.observe(image);
  return () => { artworkObserver?.unobserve(image); artworkCallbacks.delete(image); };
}

interface TmdbImageProps {
  path?: string | null;
  src?: string | null;
  size?: TmdbSize;
  alt?: string;
  className?: string;
  width?: number;
  height?: number;
  fetchPriority?: "high" | "low" | "auto";
  transparent?: boolean;
  deferOffscreen?: boolean;
  fallback?: ReactNode;
}

function TmdbImageInner({
  path,
  src,
  size = "w500",
  alt = "",
  className,
  width,
  height,
  fetchPriority,
  transparent = false,
  deferOffscreen = false,
  fallback,
}: TmdbImageProps) {
  // The native WebView and WebKit keep the established eager paint workaround.
  const defer = deferOffscreen && typeof window !== "undefined" &&
    !("__TAURI_INTERNALS__" in window) && typeof IntersectionObserver !== "undefined" &&
    /(?:Chrome|Chromium)\//.test(navigator.userAgent);
  const [near, setNear] = useState(false);
  const [downgraded, setDowngraded] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const retryTimer = useRef<number | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const isTransparent = transparent || Boolean(className?.includes("object-contain"));
  const isKenBurns = Boolean(className?.includes("kenburns"));
  const base =
    src ?? (path ? tmdbImageUrl(path, downgraded ? "w500" : size) : null);

  const handleImgRef = useCallback((el: HTMLImageElement | null) => {
    imgRef.current = el;
    if (el && el.complete && el.naturalWidth > 0) {
      setLoaded((prev) => (prev ? prev : true));
    }
  }, []);

  useEffect(() => {
    return () => {
      if (retryTimer.current !== null) {
        window.clearTimeout(retryTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const img = imgRef.current;
    if (!defer || !img || near || loaded || failed) return;
    return watchArtwork(img, () => setNear(true));
  }, [defer, failed, loaded, near]);

  // Watchdog for stalled requests that neither load nor emit onError in WKWebView
  useEffect(() => {
    if (loaded || failed || !base || (defer && !near)) {
      return;
    }
    const stallTimer = window.setTimeout(() => {
      if (retryTimer.current !== null) {
        return;
      }
      const el = imgRef.current;
      if (el?.complete && el.naturalWidth > 0) {
        setLoaded(true);
        return;
      }
      if (attempt < IMAGE_RETRY_DELAYS.length) {
        setAttempt((value) => value + 1);
        return;
      }
      if (
        !downgraded &&
        !src &&
        path &&
        size !== "w342" &&
        size !== "w500" &&
        size !== "original"
      ) {
        setDowngraded(true);
        setAttempt(0);
        return;
      }
      setFailed(true);
    }, STALL_TIMEOUT_MS);
    return () => window.clearTimeout(stallTimer);
  }, [loaded, failed, base, attempt, downgraded, src, path, size, defer, near]);

  // Revive failed art when connectivity or tab visibility returns
  useEffect(() => {
    if (!failed) {
      return;
    }
    const revive = () => {
      setFailed(false);
      setAttempt(0);
      setLoaded(false);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        revive();
      }
    };
    window.addEventListener("online", revive);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("online", revive);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [failed]);

  if (!base) {
    return fallback ?? null;
  }

  const resolved =
    attempt === 0
      ? base
      : `${base}${base.includes("?") ? "&" : "?"}retry=${attempt}`;

  if (failed) {
    if (fallback !== undefined) {
      return <>{fallback}</>;
    }
    if (isTransparent) {
      return null;
    }
    return (
      <div
        role="img"
        aria-label={alt}
        className={`grid place-items-center bg-surface-2 text-ink-dim ${className ?? ""}`}
        style={{
          aspectRatio:
            width !== undefined && height !== undefined
              ? `${width} / ${height}`
              : undefined,
        }}
      >
        <Film size={20} aria-hidden="true" />
      </div>
    );
  }

  const shimmerClass = !loaded && !isTransparent ? "shimmer bg-surface-2" : "";

  return (
    <img
      ref={handleImgRef}
      data-loaded={loaded}
      src={resolved}
      alt={alt}
      width={width}
      height={height}
      fetchPriority={defer ? "low" : fetchPriority}
      loading={defer ? "lazy" : "eager"}
      decoding={fetchPriority === "high" ? "sync" : "async"}
      draggable={false}
      style={isKenBurns || defer ? undefined : { transform: "translateZ(0)" }}
      onLoad={() => {
        if (retryTimer.current !== null) {
          window.clearTimeout(retryTimer.current);
          retryTimer.current = null;
        }
        setLoaded(true);
      }}
      onError={() => {
        if (attempt < IMAGE_RETRY_DELAYS.length && retryTimer.current === null) {
          retryTimer.current = window.setTimeout(() => {
            retryTimer.current = null;
            setAttempt((value) => value + 1);
          }, IMAGE_RETRY_DELAYS[attempt]);
          return;
        }
        if (
          !downgraded &&
          !src &&
          path &&
          size !== "w342" &&
          size !== "w500" &&
          size !== "original"
        ) {
          setDowngraded(true);
          setAttempt(0);
          return;
        }
        setFailed(true);
      }}
      className={[shimmerClass, className].filter(Boolean).join(" ")}
    />
  );
}

export function TmdbImage(props: TmdbImageProps) {
  const sourceKey = `${props.src ?? ""}|${props.path ?? ""}|${props.size ?? "w500"}`;
  return <TmdbImageInner key={sourceKey} {...props} />;
}

export default TmdbImage;
