import { ArrowUpRight, Clapperboard, History, Search, Settings } from "lucide-react";
import { Link } from "react-router-dom";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { Signature } from "../shell/Signature";
import TmdbImage from "../shared/TmdbImage";
import type { HomeSection, HomeStyleProps } from "./HomeCatalogueTypes";
import "./community-home.css";

type Variant = "mosaic" | "video-store";
const nav = [["home", "Home"], ["movies", "Movies"], ["series", "Series"],
  ["anime", "Anime"], ["search", "Search"], ["list", "My List"]] as const satisfies ReadonlyArray<readonly [HomeSection, string]>;

function Art({ item, poster = false }: { item: MediaItem; poster?: boolean }) {
  return <TmdbImage path={poster ? item.posterPath ?? item.backdropPath : item.backdropPath ?? item.posterPath}
    size={poster ? "w342" : "w780"} width={poster ? 342 : 780} height={poster ? 513 : 439}
    className="ch-art" alt="" fallback={<Clapperboard aria-hidden size={28} />} />;
}

function Mosaic({ titles }: { titles: MediaItem[] }) {
  const open = useUIStore((s) => s.openDetail);
  return <section className="ch-collection" aria-labelledby="ch-mosaic-heading">
    <div className="ch-intro"><h1 id="ch-mosaic-heading">Mosaic</h1><p>Trending films and series, in pictures.</p></div>
    <div className="ch-wall" data-count={titles.length}>
      {titles.slice(0, 5).map((item, i) => <button key={item.mediaType + item.id} type="button" className="ch-frame" onClick={() => open(item)}>
        <Art item={item} /><span className="ch-frame-number" aria-hidden>{String(i + 1).padStart(2, "0")}</span>
        <span className="ch-frame-copy"><small>{item.mediaType === "movie" ? "Film" : "Series"}{item.releaseYear && " · " + item.releaseYear}</small><strong>{item.title}</strong></span>
        <ArrowUpRight className="ch-frame-arrow" aria-hidden size={17} />
      </button>)}
    </div>
  </section>;
}

function VideoStore({ titles }: { titles: MediaItem[] }) {
  const open = useUIStore((s) => s.openDetail);
  const shelves = [["Films on the shelf", titles.filter((item) => item.mediaType === "movie")],
    ["Series on the shelf", titles.filter((item) => item.mediaType === "tv")]] as const;
  return <section className="ch-collection" aria-labelledby="ch-store-heading">
    <div className="ch-intro"><h1 id="ch-store-heading">Video Store</h1><p>Pick a case. See what’s inside.</p></div>
    {shelves.map(([label, items]) => items.length > 0 && <section key={label} className="ch-shelf">
      <h2>{label}</h2>
      <ul>{items.slice(0, 8).map((item) => <li key={item.id}>
        <button type="button" className="ch-case" onClick={() => open(item)}>
          <span className="ch-case-sleeve"><Art item={item} poster /></span>
          <span className="ch-case-label"><strong>{item.title}</strong><small>{item.releaseYear ?? (item.mediaType === "movie" ? "Film" : "Series")}</small></span>
        </button>
      </li>)}</ul>
    </section>)}
  </section>;
}

export function CommunityHome({ variant, section, onSectionChange, featured, search, children }: HomeStyleProps & { variant: Variant }) {
  const name = variant === "mosaic" ? "Mosaic" : "Video Store";
  return <div className="ch-home" data-community-style={variant}>
    <header className="ch-top">
      <button type="button" className="ch-brand" aria-label="Cryonex Home" onClick={() => onSectionChange("home")}><Signature /></button>
      <div className="ch-tools"><Link to="/continue" aria-label="Continue watching" title="Continue watching"><History size={18} /></Link>
      <Link to="/settings" aria-label="Settings" title="Settings"><Settings size={18} /></Link></div>
    </header>
    <nav className="ch-nav" aria-label={name + " navigation"}>
      {nav.map(([id, label]) => <button type="button" key={id} aria-pressed={section === id} onClick={() => onSectionChange(id)}>
        {id === "search" && <Search size={16} aria-hidden />}{label}</button>)}
    </nav>
    {section === "home" ? featured.length > 0 && (variant === "mosaic" ? <Mosaic titles={featured} /> : <VideoStore titles={featured} />) :
      <h1 className="ch-scope">{nav.find(([id]) => id === section)?.[1]}</h1>}
    {search}
    {children}
  </div>;
}
