import { ArrowRight, Bookmark, History, Info, Search, Settings, UserRound } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useProfileStore } from "../../store/useProfileStore";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { buildWatchPath } from "../shared/catalogueUtils";
import TmdbImage from "../shared/TmdbImage";
import { MediaGlyph } from "../shell/MediaGlyph";
import { Signature } from "../shell/Signature";
import type { HomeSection, HomeStyleProps } from "./HomeCatalogueTypes";
import "./repertory-home.css";
import "./media-desktop.css";

type Variant = "marquee" | "index" | "after-hours" | "orbit" | "y2k";
const labels: Record<Variant, string> = { marquee: "Marquee", index: "Repertory Index", "after-hours": "After Hours", orbit: "Orbit", y2k: "Y2K Media" };
const destinations = [
  ["home", "Home"], ["movies", "Movies"], ["series", "Series"],
  ["anime", "Anime"], ["search", "Search"], ["list", "My List"],
] as const satisfies ReadonlyArray<readonly [HomeSection, string]>;
const titleKey = (item: MediaItem) => item.mediaType + ":" + item.id;
const position = (idx: number) => String(idx + 1).padStart(2, "0");
const metadata = (item: MediaItem) => [item.mediaType === "movie" ? "Film" : "Series", item.releaseYear].filter(Boolean).join(" · ");

function FeatureArt({ item, poster = false }: { item: MediaItem; poster?: boolean }) {
  return <TmdbImage className="rep-art" path={poster ? item.posterPath || item.backdropPath : item.backdropPath || item.posterPath}
    width={poster ? 342 : 1280} height={poster ? 513 : 720} alt=""
    size={poster ? "w342" : "w1280"} fetchPriority={poster ? undefined : "high"} />;
}

function Marquee({ featured, browse }: { featured: MediaItem[]; browse: () => void }) {
  const details = useUIStore((s) => s.openDetail);
  const [lead, ...rest] = featured.slice(0, 4);
  return <section aria-labelledby="rep-marquee-title" className="rep-palace">
    <div className="rep-palace-heading"><span>◈</span><h1 id="rep-marquee-title">The Marquee</h1><span>◈</span></div>
    <div className="rep-palace-feature">
      <FeatureArt item={lead} />
      <div className="rep-palace-copy">
        <p className="rep-kicker">Featured presentation</p><h2>{lead.title}</h2>
        <p>{metadata(lead)}</p>
        <div className="rep-actions">
          <button type="button" className="rep-main-button" onClick={() => details(lead)}>Title details <ArrowRight size={16} /></button>
          <button type="button" className="rep-secondary" onClick={browse}>Browse movies</button>
        </div>
      </div>
    </div>
    {rest.length > 0 && <div className="rep-palace-lineup" aria-label="Also featured">
      {rest.map((item, idx) => <button key={titleKey(item)} type="button" onClick={() => details(item)}>
        <FeatureArt item={item} poster /><span className="rep-palace-item"><small>ALSO FEATURED · {position(idx)}</small><strong>{item.title}</strong></span>
      </button>)}
    </div>}
  </section>;
}

function RepertoryIndex({ featured }: { featured: MediaItem[] }) {
  const details = useUIStore((s) => s.openDetail);
  const items = featured.slice(0, 5);
  const [key, select] = useState("");
  const selected = items.find((item) => titleKey(item) === key) ?? items[0];
  return <section className="rep-edition" aria-labelledby="rep-edition-title">
    <div className="rep-edition-heading"><p className="rep-kicker">Cryonex film and television programme</p><h1 id="rep-edition-title">Repertory Index</h1><p>A short list for a long evening.</p></div>
    <div className="rep-edition-grid">
      <ol>{items.map((item, idx) => <li key={titleKey(item)}>
        <button type="button" aria-pressed={selected === item} onClick={() => select(titleKey(item))}>
          <span>{position(idx)}</span><strong>{item.title}</strong><small>{metadata(item)}</small><ArrowRight size={17} />
        </button>
      </li>)}</ol>
      <article className="rep-index-cover">
        <div><FeatureArt item={selected} poster /></div>
        <div><p className="rep-kicker">Selected entry</p><h2>{selected.title}</h2>
        <p className="rep-clamp">{selected.overview || metadata(selected)}</p>
        <button type="button" className="rep-main-button" onClick={() => details(selected)}>View details <ArrowRight size={16} /></button></div>
      </article>
    </div>
  </section>;
}

function AfterHours({ featured }: { featured: MediaItem[] }) {
  const details = useUIStore((s) => s.openDetail);
  const items = featured.slice(0, 6);
  const [key, select] = useState("");
  const selected = items.find((item) => titleKey(item) === key) ?? items[0];
  return <section className="rep-station" aria-labelledby="rep-station-title">
    <div className="rep-station-heading"><h1 id="rep-station-title">After Hours</h1><span>THE CRYONEX VIEWING GUIDE</span></div>
    <div className="rep-station-stage">
      <div className="rep-monitor"><FeatureArt item={selected} /></div>
      <div className="rep-station-copy"><p className="rep-kicker">Selected programme · {metadata(selected)}</p>
        <h2>{selected.title}</h2><p className="rep-clamp">{selected.overview}</p>
        <button type="button" className="rep-main-button" onClick={() => details(selected)}>Programme details <ArrowRight size={16} /></button>
      </div>
    </div>
    <div className="rep-strip" aria-label="Featured programmes">{items.map((item, idx) =>
      <button type="button" key={titleKey(item)} aria-pressed={selected === item} onClick={() => select(titleKey(item))}>
        <span>{position(idx)}</span><strong>{item.title}</strong>
      </button>
    )}</div>
  </section>;
}

function Orbit({ featured }: { featured: MediaItem[] }) {
  const items = featured.slice(0, 7);
  const [key, select] = useState("");
  const item = items.find((entry) => titleKey(entry) === key) ?? items[0];
  const openDetail = useUIStore((s) => s.openDetail);
  const location = useLocation();
  const latest = useAppStore((s) => s.continueWatching.find((entry) => !entry.finished));
  return <section className="rep-orbit" aria-labelledby="rep-orbit-title">
    <div className="rep-orbit-art"><FeatureArt item={item} /></div>
    <p className="rep-kicker" id="rep-orbit-title">Orbit · Featured titles</p>
    <div className="rep-orbit-tiles" aria-label="Choose a featured title">
      {items.map((entry, idx) => <button type="button" key={titleKey(entry)} aria-label={entry.title} aria-pressed={entry === item}
        onFocus={() => select(titleKey(entry))} onClick={() => select(titleKey(entry))}
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          const siblings = event.currentTarget.parentElement?.querySelectorAll("button");
          const next = Math.max(0, Math.min(items.length - 1, idx + (event.key === "ArrowLeft" ? -1 : 1)));
          siblings?.[next]?.focus();
        }}><FeatureArt item={entry} poster /></button>)}
    </div>
    <div className="rep-orbit-copy">
      <h1>{item.title}</h1><p className="rep-kicker">{metadata(item)}</p>
      <p className="rep-clamp">{item.overview}</p>
      <button type="button" className="rep-main-button" onClick={() => openDetail(item)}><Info size={16} /> Title details</button>
    </div>
    <div className="rep-orbit-activity" aria-label="Continue watching">
      {latest ? <Link to={buildWatchPath(latest.mediaType,latest.id,latest.season,latest.episode)} state={{from:location.pathname+location.search}}>
        <History size={19} /><span><small>Continue watching</small><strong>{latest.title}</strong></span><ArrowRight size={18} />
      </Link> : <Link to="/continue"><History size={19} /><span><small>Your activity</small><strong>Continue watching</strong></span><ArrowRight size={18} /></Link>}
    </div>
  </section>;
}

function MediaDesktop({ featured }: { featured: MediaItem[] }) {
  const items = featured.slice(0, 6);
  const [key, select] = useState("");
  const item = items.find((entry) => titleKey(entry) === key) ?? items[0];
  const openDetail = useUIStore((s) => s.openDetail);
  const location = useLocation();
  const index = items.indexOf(item);
  const step = (delta: number) => select(titleKey(items[(index + delta + items.length) % items.length]));
  return <section className="rep-media-window" aria-labelledby="rep-media-title">
    <div className="rep-media-title">
      <MediaGlyph name="home" size={23} />
      <h1 id="rep-media-title">Cryonex Media Player</h1>
      <span aria-hidden="true">Y2K</span>
    </div>
    <div className="rep-media-body">
      <div className="rep-media-screen">
        <FeatureArt item={item} />
        <div className="rep-media-caption" aria-live="polite" aria-atomic="true">
          <p className="rep-kicker">{metadata(item)}</p><h2>{item.title}</h2>
        </div>
      </div>
      <div className="rep-media-controls" role="group" aria-label="Featured controls">
        {items.length > 1 && <button type="button" className="media-step" aria-label="Previous featured title" title="Previous featured title" onClick={() => step(-1)}>
          <MediaGlyph name="previous" />
        </button>}
        {item.mediaType === "movie"
          ? <Link className="rep-main-button" to={buildWatchPath(item.mediaType,item.id)} state={{from:location.pathname+location.search}}>
              <MediaGlyph name="play" />Play
            </Link>
          : <button type="button" className="rep-main-button" onClick={() => openDetail(item)}>
              <MediaGlyph name="series" />Episodes
            </button>}
        {items.length > 1 && <button type="button" className="media-step" aria-label="Next featured title" title="Next featured title" onClick={() => step(1)}>
          <MediaGlyph name="next" />
        </button>}
        {item.mediaType === "movie" && <button type="button" className="media-details" onClick={() => openDetail(item)}>
          <MediaGlyph name="details" size={20} />Details
        </button>}
      </div>
      <div className="rep-media-playlist">
        <h2>Featured playlist<span>{position(index)} / {position(items.length - 1)}</span></h2>
        <ol>{items.map((entry, idx) => <li key={titleKey(entry)}>
          <button type="button" aria-pressed={entry === item} onClick={() => select(titleKey(entry))} title={entry.title}>
            <span>{position(idx)}</span>
            <FeatureArt item={entry} poster />
            <strong>{entry.title}</strong>
            <small>{entry.releaseYear}</small>
          </button>
        </li>)}</ol>
      </div>
    </div>
  </section>;
}

export function RepertoryHome({ variant, section, onSectionChange, featured, search, children }: HomeStyleProps & { variant: Variant }) {
  const y2k = variant === "y2k";
  const openProfiles = useProfileStore((s) => s.setPickerOpen);
  return <div className="rep-home" data-rep-variant={variant}>
    <header className="rep-mast">
      <button type="button" aria-label="Cryonex Home" onClick={() => onSectionChange("home")}><Signature /></button>
      <span>{labels[variant]}</span>
      <div className="rep-tools"><Link to="/continue" aria-label="Continue watching" title="Continue watching">{y2k ? <MediaGlyph name="history" /> : <History size={19} />}</Link>
        <button type="button" onClick={() => openProfiles(true)} aria-label="Switch profile" title="Switch profile">{y2k ? <MediaGlyph name="profile" /> : <UserRound size={19} />}</button>
        <Link to="/settings" aria-label="Settings" title="Settings">{y2k ? <MediaGlyph name="settings" /> : <Settings size={19} />}</Link></div>
    </header>
    <nav className="rep-nav" aria-label={labels[variant] + " navigation"}>
      {destinations.map(([id, label]) => <button type="button" aria-pressed={section === id} key={id} onClick={() => onSectionChange(id)}>
        {y2k ? <MediaGlyph name={id} size={29} /> : <>
          {id === "search" && <Search size={16} />}{id === "list" && <Bookmark size={16} />}
        </>}{label}
      </button>)}
    </nav>
    <div className="rep-content">
      {section === "home" ? featured.length > 0 && (variant === "marquee" ?
        <Marquee featured={featured} browse={() => onSectionChange("movies")} /> :
        variant === "index" ? <RepertoryIndex featured={featured} /> : variant === "orbit" ? <Orbit featured={featured} /> : variant === "y2k" ? <MediaDesktop featured={featured} /> : <AfterHours featured={featured} />)
        : <header className="rep-scope-heading"><p className="rep-kicker">{labels[variant]}</p>
          <h1>{destinations.find(([id]) => id === section)?.[1]}</h1>
        </header>}
      {search}
      {children}
    </div>
  </div>;
}
