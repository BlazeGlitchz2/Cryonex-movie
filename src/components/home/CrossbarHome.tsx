import { ArrowRight, Bookmark, Clapperboard, Film, History, House, Search, Settings, Layers, Tv } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { tmdbImageUrl } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaItem } from "../../types/media";
import { buildWatchPath } from "../shared/catalogueUtils";
import TmdbImage from "../shared/TmdbImage";
import { Signature } from "../shell/Signature";
import type { HomeSection, HomeStyleProps } from "./HomeCatalogueTypes";
import "./crossbar-home.css";

const CATEGORIES = [
  { id: "home", label: "Home", icon: House },
  { id: "search", label: "Search", icon: Search },
  { id: "movies", label: "Movies", icon: Clapperboard },
  { id: "series", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Layers },
  { id: "list", label: "My List", icon: Bookmark },
] satisfies { id: HomeSection; label: string; icon: typeof Film }[];

const titleKey = (item: MediaItem) => `${item.mediaType}:${item.id}`;

function WaveBackdrop() {
  const id = useId();
  return (
    <svg className="bar-wave" aria-hidden="true" viewBox="0 0 1440 650" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id + "-ribbon"} x1="0" x2="1" y1="1" y2="0">
          <stop stopColor="#dce3a6" stopOpacity=".22" />
          <stop offset=".5" stopColor="#d4dda2" stopOpacity=".05" />
          <stop offset="1" stopColor="#eef6bf" stopOpacity=".16" />
        </linearGradient>
        <linearGradient id={id + "-thread"}>
          <stop stopColor="#dce3a6" stopOpacity=".44" />
          <stop offset=".62" stopColor="#edf2c8" stopOpacity=".13" />
          <stop offset="1" stopColor="#e7eec4" stopOpacity=".36" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id}-ribbon)`} d="M-72 356C118 403 211 427 366 395C582 348 705 282 933 301C1101 316 1262 380 1516 270L1516 309C1309 386 1184 383 975 343C736 295 570 420 350 478C172 524 43 492-72 458Z" />
      <path fill={`url(#${id}-ribbon)`} opacity=".81" d="M-60 278C127 285 243 375 415 390C640 410 763 292 981 323C1172 348 1367 392 1520 360L1520 430C1306 476 1141 363 965 353C776 340 623 437 435 435C214 433 101 330-60 348Z" />
      <g fill="none" stroke={`url(#${id}-thread)`} vectorEffect="non-scaling-stroke">
        <path d="M-72 356C118 403 211 427 366 395C582 348 705 282 933 301C1101 316 1262 380 1516 270" />
        <path opacity=".58" d="M-72 374C118 421 211 452 366 419C582 367 705 294 933 315C1101 331 1262 392 1516 287" />
        <path opacity=".38" d="M-72 399C118 447 211 477 366 445C582 386 705 305 933 328C1101 344 1262 411 1516 304" />
        <path d="M-60 278C127 285 243 375 415 390C640 410 763 292 981 323C1172 348 1367 392 1520 360" />
        <path opacity=".64" d="M-60 302C127 306 243 395 415 410C640 421 763 310 981 338C1172 367 1367 417 1520 384" />
        <path opacity=".41" d="M-60 327C127 326 243 422 415 428C640 434 763 326 981 348C1172 374 1367 455 1520 404" />
      </g>
    </svg>
  );
}

export function CrossbarHome({ section, onSectionChange, featured, children, search, entries, pagination, homeMovieFeed }: HomeStyleProps & { homeMovieFeed?: ReactNode }) {
  const active = CATEGORIES.findIndex(({ id }) => id === section);
  const [highlight, setHighlight] = useState("");
  const categoryButtons = useRef<Array<HTMLButtonElement | null>>([]);
  const panel = useRef<HTMLElement>(null);
  const nav = useRef<HTMLElement>(null);
  const navMarker = useRef<HTMLSpanElement>(null);
  const still = useAppStore((state) => state.cinema.still);
  const panelId = useId();
  const openDetail = useUIStore((state) => state.openDetail);
  const history = useAppStore((state) => state.continueWatching);
  const resume = history.find((entry) => !entry.finished);
  const results = section === "home" ? featured : entries;
  const preview = results.find((item) => `${section}:${titleKey(item)}` === highlight) ?? results[0];
  const location = CATEGORIES[active]?.label ?? "Home";

  useEffect(() => {
    const marker = navMarker.current;
    const bar = nav.current;
    if (!marker || !bar || typeof IntersectionObserver === "undefined") return;
    const main = document.getElementById("canvas-scroll");
    const observer = new IntersectionObserver(([entry]) => {
      bar.toggleAttribute("data-stuck", !entry.isIntersecting && entry.boundingClientRect.bottom <= (entry.rootBounds?.top ?? 0));
    }, { root: main });
    observer.observe(marker);
    return () => observer.disconnect();
  }, []);

  function focusCategory(index: number) {
    const element = categoryButtons.current[index];
    if (!element) return;
    element.focus({ preventScroll: true });
    const strip = nav.current;
    if (strip && strip.scrollWidth > strip.clientWidth) {
      const view = strip.getBoundingClientRect();
      const button = element.getBoundingClientRect();
      strip.scrollLeft += button.left - view.left - (view.width - button.width) / 2;
    }
  }

  function changeCategory(index: number) {
    onSectionChange(CATEGORIES[index].id);
    focusCategory(index);
  }

  function handleCategoryKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    let next = index;
    if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
    else if (event.key === "ArrowRight") next = Math.min(CATEGORIES.length - 1, index + 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = CATEGORIES.length - 1;
    else if (event.key === "ArrowDown") {
      panel.current?.querySelector<HTMLElement>("input, select, [data-bar-row], button:not([disabled])")?.focus();
      event.preventDefault();
      return;
    } else return;
    event.preventDefault();
    changeCategory(next);
  }

  function handlePanelKey(event: KeyboardEvent<HTMLElement>) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    // Never take arrow keys (or Escape) from text fields, filters, and other controls.
    const target = event.target;
    if (!(target instanceof HTMLElement) || !target.matches("[data-bar-row]")) return;
    if (event.key === "Escape") {
      event.preventDefault();
      focusCategory(active);
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      changeCategory(Math.min(CATEGORIES.length - 1, Math.max(0, active + (event.key === "ArrowLeft" ? -1 : 1))));
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const rows = Array.from(panel.current?.querySelectorAll<HTMLElement>("[data-bar-row]") ?? []);
    const index = rows.indexOf(target);
    event.preventDefault();
    if (event.key === "ArrowUp") {
      if (index === 0) focusCategory(active);
      else rows[index - 1]?.focus();
    } else if (rows[index + 1]) rows[index + 1].focus();
    else panel.current?.querySelector<HTMLElement>(".bar-pagination button:not([disabled])")?.focus();
  }

  return (
    <div className="bar-home" data-still={still ? "true" : undefined} style={{ "--bar-index": active } as CSSProperties}>
      <div className="bar-scene" aria-hidden="true"><WaveBackdrop /></div>
      <header className="bar-header">
        <button type="button" className="bar-brand" aria-label="Cryonex Home" onClick={() => changeCategory(0)}>
          <Signature />
        </button>
        <div className="bar-utilities">
          <Link to="/continue"><History size={19} aria-hidden="true" /><span>Continue Watching</span></Link>
          <Link to="/settings"><Settings size={19} aria-hidden="true" /><span>Settings</span></Link>
        </div>
      </header>
      <span className="bar-nav-marker" ref={navMarker} aria-hidden="true" />
      <nav className="bar-nav" ref={nav} aria-label="Cryonex crossbar">
        <div className="bar-categories" role="tablist" aria-label="Catalogue">
          {CATEGORIES.map(({ id, icon: Icon, label }, index) => (
            <button
              key={id} ref={(element) => { categoryButtons.current[index] = element; }}
              type="button" role="tab"
              id={`${panelId}-${id}`} aria-controls={panelId} aria-selected={id === section}
              tabIndex={id === section ? 0 : -1}
              onClick={() => changeCategory(index)} onKeyDown={(event) => handleCategoryKey(event, index)}
            >
              <span className="bar-category-glyph"><Icon size={35} strokeWidth={1.65} aria-hidden="true" /></span>
              <span className="bar-category-name">{label}</span>
            </button>
          ))}
        </div>
      </nav>

      <section className="bar-panel" ref={panel} role="tabpanel" id={panelId}
        aria-labelledby={`${panelId}-${section}`} onKeyDown={handlePanelKey}>
        <div className="bar-menu">
          {search && <div className="bar-search">{search}</div>}
          {section === "home" && resume && (
            <Link className="bar-row bar-resume" data-bar-row to={buildWatchPath(resume.mediaType, resume.id, resume.season, resume.episode)}>
              <span className="bar-row-art"><TmdbImage path={resume.backdropPath || resume.posterPath} size="w342" width={92} height={56} fallback={<History size={21} aria-hidden="true" />} /></span>
              <span className="bar-row-copy"><strong>{resume.title}</strong><small>Continue Watching</small></span>
              <ArrowRight size={17} className="bar-row-arrow" aria-hidden="true" />
            </Link>
          )}
          {section === "home" && <p className="bar-menu-label">Featured tonight</p>}
          {section !== "home" && section !== "search" && <p className="bar-menu-label">{location}</p>}

          {results.length > 0 && (
            <ul className="bar-list">
              {results.map((item) => (
                <li key={titleKey(item)}>
                  <button type="button" className="bar-row" data-bar-row
                    data-preview={preview === item}
                    onFocus={() => setHighlight(`${section}:${titleKey(item)}`)}
                    onPointerEnter={(event) => {
                      if (event.pointerType === "mouse") setHighlight(`${section}:${titleKey(item)}`);
                    }}
                    onClick={() => openDetail(item)}>
                    <span className="bar-row-art">
                      <Film size={21} aria-hidden="true" />
                      {(item.backdropPath || item.posterPath) && <img src={tmdbThumb(item.backdropPath || item.posterPath)}
                        loading="lazy" decoding="async" alt="" width={92} height={56}
                        onError={(event) => { event.currentTarget.hidden = true; }} />}
                    </span>
                    <span className="bar-row-copy"><strong>{item.title}</strong><small>{item.mediaType === "movie" ? "Movie" : "Series"}{item.releaseYear ? ` · ${item.releaseYear}` : ""}</small></span>
                    <ArrowRight size={17} className="bar-row-arrow" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {section !== "home" && <div className="bar-pagination">{pagination}</div>}
          {(section === "home" && results.length === 0) && <div className="bar-fallback">{children}</div>}
        </div>
        {preview && (
          <aside className="bar-preview" aria-label="Selected title preview">
            <figure key={titleKey(preview)}>
              <div className="bar-preview-art">
                <TmdbImage path={preview.backdropPath || preview.posterPath} size="w780"
                  width={780} height={439} className="bar-preview-image" fallback={<Film size={50} aria-hidden="true" />} />
              </div>
              <figcaption>
                <p>{section === "anime" ? "Anime" : preview.mediaType === "movie" ? "Movie" : "Series"}{preview.releaseYear ? ` · ${preview.releaseYear}` : ""}</p>
                <h1>{preview.title}</h1>
                {preview.overview && <p className="bar-synopsis">{preview.overview}</p>}
                <button type="button" className="bar-details" onClick={() => openDetail(preview)}>View details <ArrowRight size={16} aria-hidden="true" /></button>
              </figcaption>
            </figure>
          </aside>
        )}
      </section>
      {homeMovieFeed}
      <p className="bar-key-guide" aria-hidden="true"><span>← →</span> Categories <span>↑ ↓</span> Titles <span>↵</span> Select</p>
    </div>
  );
}

// Single tiny image per row; native lazy loading limits offscreen requests.
const tmdbThumb = (path: string | null) => path ? tmdbImageUrl(path, "w342") : undefined;
