import { ArrowUpRight, ChevronLeft, ChevronRight, Film } from "lucide-react";
import { useState } from "react";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { TmdbImage } from "../shared/TmdbImage";
import { homeSections } from "./useHomeCatalogue";
import type { HomeStyleProps } from "./HomeCatalogueTypes";

type Variant = "softform" | "redline";
const number = (value: number) => String(value).padStart(2, "0");

function Feature({ titles, variant }: { titles: MediaItem[]; variant: Variant }) {
  const [key, choose] = useState("");
  const open = useUIStore((s) => s.openDetail);
  const pool = titles.slice(0, 4);
  const id = (item: MediaItem) => item.mediaType + ":" + item.id;
  const index = Math.max(0, pool.findIndex(item => id(item) === key));
  const current = pool[index];
  if (!current) return null;
  const red = variant === "redline";
  const next = (direction: number) => choose(id(pool[(index + direction + pool.length) % pool.length]));
  return <section className="df-feature" aria-label={red ? "Weekly cut" : "Screening deck"}>
    <div className="df-cover">
      <div className="df-feature-art">
        <TmdbImage path={current.backdropPath ?? current.posterPath} size="w1280" width={1280} height={720}
          className="df-still" fetchPriority="high" alt="" fallback={<Film size={48} aria-hidden />} />
      </div>
      <div className="df-feature-copy">
        <div className="df-index"><span>{red ? "WEEKLY CUT" : "SCREENING DECK"}</span><span>{number(index + 1)} / {number(pool.length)}</span></div>
        <h1>{current.title}</h1>
        <div className="df-format">{current.mediaType === "movie" ? "Film" : "Series"}{current.releaseYear && " · " + current.releaseYear}</div>
        {current.overview && <p className="df-overview">{current.overview}</p>}
        <button className="df-open" type="button" aria-label={"Title details for " + current.title} onClick={() => open(current)}>Title details <ArrowUpRight size={18} aria-hidden /></button>
      </div>
    </div>
    {pool.length > 1 && <div className="df-selection">
      <div className="df-pager"><span>{red ? "The shortlist" : "Select a title"}</span><div>
        <button type="button" aria-label="Previous feature" onClick={() => next(-1)}><ChevronLeft size={18} aria-hidden /></button>
        <button type="button" aria-label="Next feature" onClick={() => next(1)}><ChevronRight size={18} aria-hidden /></button>
      </div></div>
      <div className="df-presets" role="group" aria-label="Weekly trending titles">{pool.map((item,i) => <button type="button" key={id(item)} aria-pressed={i === index}
        onClick={() => choose(id(item))}><span>{number(i+1)}</span><strong>{item.title}</strong></button>)}</div>
    </div>}
  </section>;
}

export function DoubleFeatureHome({variant, featured, section, children, search}: HomeStyleProps & {variant: Variant}) {
  return <div className="df-home" data-double-feature={variant}>
    {section === "home" ? <Feature titles={featured} variant={variant} /> : <h1>{homeSections.find(([key]) => key === section)?.[1]}</h1>}
    {search}{children}
  </div>;
}
