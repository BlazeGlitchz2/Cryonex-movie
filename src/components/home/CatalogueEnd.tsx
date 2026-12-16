import { ChevronDown } from "lucide-react";
import { useEffect, useRef } from "react";

export function CatalogueEnd({ hasNext, fetching, error, load, automatic, pageCount }: {
  hasNext: boolean; fetching: boolean; error: string | null; load: () => void; automatic: boolean; pageCount: number;
}) {
  const sentinel = useRef<HTMLDivElement>(null);
  const loadRef = useRef(load);
  useEffect(() => { loadRef.current = load; }, [load]);
  useEffect(() => {
    const node = sentinel.current;
    if (!node || !hasNext || fetching || error || !automatic || typeof IntersectionObserver === "undefined") return;
    // The console scrolls a whole title at each arrow press. Using the
    // viewport here clips its prefetch margin at the inner canvas edge.
    const consoleRoot = node.closest(".bar-home") ? node.closest("#canvas-scroll") : null;
    let waitingForEntry = true;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting && waitingForEntry) {
        waitingForEntry = false;
        loadRef.current();
      } else if (!entry.isIntersecting) waitingForEntry = true;
    }, { root: consoleRoot, rootMargin: consoleRoot ? "0px 0px 450px 0px" : "0px 0px 200px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [hasNext, automatic, error, fetching, pageCount]);
  return (
    <div className="cx-catalogue-end" ref={sentinel}>
      {error && <p role="alert">{error} The titles already loaded are still available.</p>}
      {hasNext ? <button type="button" onClick={load} aria-disabled={fetching}>
        {fetching ? "Loading more titles…" : error ? "Retry loading more" : "Load more titles"}
        {!fetching && <ChevronDown size={16} aria-hidden="true" />}
      </button> : <p>End of results.</p>}
    </div>
  );
}
