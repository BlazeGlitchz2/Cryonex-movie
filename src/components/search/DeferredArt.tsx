import { useEffect, useRef, useState } from "react";
import TmdbImage from "../shared/TmdbImage";

// TmdbImage starts its stall watchdog on mount. Defer the whole component
// until the row is nearby, not just its img, so offscreen art never retries.
export function DeferredArt({ path, poster = false }: { path: string; poster?: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [nearby, setNearby] = useState(typeof IntersectionObserver === "undefined");
  useEffect(() => {
    const box = ref.current;
    if (!box || nearby) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setNearby(true);
        observer.disconnect();
      }
    }, { rootMargin: "200px" });
    observer.observe(box);
    return () => observer.disconnect();
  }, [nearby]);
  return (
    <span ref={ref} className="deferred-art" aria-hidden>
      {nearby && <TmdbImage path={path} size="w342" width={342} height={poster ? 513 : 192} alt="" />}
    </span>
  );
}
