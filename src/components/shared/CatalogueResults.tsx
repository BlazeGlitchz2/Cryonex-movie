import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, type ReactNode } from "react";
import type { MediaItem } from "../../types/media";
import type { UIStyle } from "../../store/cinema";
import { useSiteStyle } from "../shell/siteStyleContext";
import { TmdbImage } from "./TmdbImage";
import { MediaCard } from "./MediaCard";
import { SceneCard } from "./SceneRail";
import { useUIStore } from "../../store/useUIStore";
import "./catalogue-results.css";

const flows = {
  screening: "posters", horizon: "scenes", journal: "journal", guide: "schedule",
  "cinema-lounge": "rails", crossbar: "crossbar", marquee: "marquee", index: "index",
  "after-hours": "broadcast", orbit: "orbit", y2k: "playlist", mosaic: "mosaic",
  "video-store": "cases", redline: "redline", softform: "softform", quick: "quick",
} as const satisfies Record<UIStyle, string>;

type Layout = (typeof flows)[UIStyle];
const ledger: readonly Layout[] = ["journal", "schedule", "broadcast", "crossbar", "index", "playlist", "quick", "redline"];

function ResultsRail({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const shift = (dir: number) => ref.current?.scrollBy({
    left: dir * Math.max(200, ref.current.clientWidth * .82),
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
  return <section className="cr-rail" aria-label={label}>
    <header><span>{title}</span><div>
      <button type="button" aria-label={label + ", previous titles"} onClick={() => shift(-1)}><ChevronLeft size={18} aria-hidden /></button>
      <button type="button" aria-label={label + ", next titles"} onClick={() => shift(1)}><ChevronRight size={18} aria-hidden /></button>
    </div></header>
    <div className="cr-rail-track" ref={ref}>{children}</div>
  </section>;
}

export function CatalogueResults({ items, layout, heading }: {
  items: MediaItem[]; layout?: "posters" | "scenes"; heading: string;
}) {
  const style = useSiteStyle();
  const open = useUIStore((s) => s.openDetail);
  const flow = layout ?? flows[style];
  const key = (item: MediaItem) => item.mediaType + ":" + item.id;
  if (ledger.includes(flow)) {
    return <ol className="cr-flow cr-ledger" data-catalogue-flow={flow}>
      {items.map((item, i) => <li key={key(item)}>
        <button type="button" onClick={() => open({ id: item.id, mediaType: item.mediaType })}
          aria-label={"Open details for " + item.title}>
          <span className="cr-slot" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
          <TmdbImage path={item.posterPath} size="w342" width={185} height={278} alt=""
            className="cr-thumb" fallback={<span className="cr-thumb cr-placeholder" aria-hidden />} />
          <span className="cr-title">{item.title}<small>{item.mediaType === "tv" ? "Series" : "Film"}</small></span>
          {item.releaseYear && <span className="cr-year">{item.releaseYear}</span>}
          <span className="cr-jump" aria-hidden>›</span>
        </button>
      </li>)}
    </ol>;
  }
  if (flow === "rails" || flow === "orbit" || flow === "cases") {
    const length = flow === "orbit" ? 8 : flow === "cases" ? 10 : 12;
    return <div className="cr-flow" data-catalogue-flow={flow}>
      {Array.from({ length: Math.ceil(items.length / length) }, (_, i) => {
        const start = i * length;
        const end = Math.min(items.length, start + length);
        const title = flow === "orbit" ? "Collection" : flow === "cases" ? "Shelf" : "Screening row";
        return <ResultsRail key={start} title={`${title} ${String(i + 1).padStart(2, "0")}`}
          label={`${heading}, titles ${start + 1}–${end}`}>
          {items.slice(start, end).map((item) => flow === "orbit"
            ? <SceneCard key={key(item)} item={item} showArt />
            : <MediaCard key={key(item)} item={item} caption className="w-full min-w-0" />)}
        </ResultsRail>;
      })}
    </div>;
  }
  return <div className={`cr-flow ${flow === "posters" ? "catalogue-grid" : "scene-grid"}`} data-catalogue-flow={flow}>
    {items.map((item, index) => flow === "posters"
      ? <MediaCard key={key(item)} item={item} caption className="w-full min-w-0" />
      : <SceneCard key={key(item)} item={item} showArt deferArt={index >= 3} />)}
  </div>;
}
