import { Bookmark, ChevronRight, Clock3, Film, House, Info, Play, Search, Settings2, Tv, UserRound, Clapperboard } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { formatPlaybackTime, progressFraction, RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useUIStore } from "../../store/useUIStore";
import type { ContinueWatchingEntry, MediaItem } from "../../types/media";
import { buildWatchPath } from "../shared/catalogueUtils";
import { Signature } from "../shell/Signature";
import TmdbImage from "../shared/TmdbImage";
import type { HomeCatalogueProps } from "./HomeCatalogueTypes";
import { titleKey } from "./tonight";
import "./cinema-lounge.css";

const menu = [
  { id: "home", label: "Home", icon: House },
  { id: "movies", label: "Movies", icon: Film },
  { id: "series", label: "Series", icon: Tv },
  { id: "anime", label: "Anime", icon: Clapperboard },
] as const;

const sectionNames = { movies: "Movies", series: "Series", anime: "Anime", search: "Search", list: "My List" } as const;

type LoungeTitle = {
  item: MediaItem;
  entry?: ContinueWatchingEntry;
};

function FeaturedTitle({ item, entry }: LoungeTitle) {
  const openDetail = useUIStore((s) => s.openDetail);
  const { pathname, search } = useLocation();
  const hasPosition = (entry?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  const series = entry?.season != null && entry.episode != null
    ? "S" + entry.season + " E" + entry.episode : item.mediaType === "tv" ? "Series" : "Movie";
  const progress = progressFraction(entry?.positionSeconds, entry?.durationSeconds);
  return (
    <article className="cl-feature">
      <TmdbImage className="cl-feature-art" path={item.backdropPath || item.posterPath} size="w1280" width={1280} height={720} fetchPriority="high"
        fallback={item.backdropPath && item.posterPath
          ? <TmdbImage className="cl-feature-art" path={item.posterPath} size="w780" width={780} height={1170} fallback={null} />
          : null} />
      <div className="cl-feature-copy">
        <p className="cl-feature-kind">Cryonex <span /> {series}</p>
        <h3>{item.title}</h3>
        <div className="cl-facts">
          {item.releaseYear && <span>{item.releaseYear}</span>}
          {item.voteAverage > 0 && <span className="cl-rating">TMDB {item.voteAverage.toFixed(1)}/10</span>}
          {hasPosition && <span>Saved at {formatPlaybackTime(entry?.positionSeconds)}</span>}
        </div>
        {item.overview && <p className="cl-synopsis">{item.overview}</p>}
        <div className="cl-actions">
          <Link data-action="primary" to={buildWatchPath(item.mediaType, item.id, entry?.season, entry?.episode)}
            state={{ from: pathname + search }} aria-label={(entry ? "Resume " : "Play ") + item.title}>
            <Play size={16} fill="currentColor" aria-hidden />{entry ? "Resume" : "Play"}
          </Link>
          <button type="button" data-action="secondary" onClick={() => openDetail(item)} aria-label={"More info about " + item.title}>
            <Info size={16} aria-hidden /> Info
          </button>
        </div>
        {progress !== null && <progress className="cl-progress" max={1} value={progress} aria-label={"Saved progress for " + item.title} />}
      </div>
    </article>
  );
}

function SideTitle({ item, entry }: LoungeTitle) {
  const openDetail = useUIStore((s) => s.openDetail);
  const { pathname, search } = useLocation();
  const progress = progressFraction(entry?.positionSeconds, entry?.durationSeconds);
  const content = (
    <>
      <TmdbImage className="cl-poster-art" path={item.posterPath || item.backdropPath} size="w342" width={342} height={513} />
      <div className="cl-poster-copy">
        <div className="cl-feature-kind">{item.mediaType === "tv" ? "Series" : "Movie"}{item.releaseYear && " · " + item.releaseYear}</div>
        <strong>{item.title}</strong>
        {item.voteAverage > 0 && <span className="cl-rating">TMDB {item.voteAverage.toFixed(1)}/10</span>}
        {progress !== null && <progress className="cl-progress" max={1} value={progress} aria-label={"Saved progress for " + item.title} />}
      </div>
    </>
  );
  if (entry) {
    return <Link className="cl-poster" to={buildWatchPath(item.mediaType, item.id, entry.season, entry.episode)}
      state={{ from: pathname + search }} aria-label={"Resume " + item.title}>{content}</Link>;
  }
  return <button type="button" className="cl-poster" onClick={() => openDetail(item)}
    aria-label={"More info about " + item.title}>{content}</button>;
}

export function CinemaLounge({ section, onSectionChange, featured, search, children }: HomeCatalogueProps) {
  const history = useAppStore((s) => s.continueWatching);
  const hidden = useAppStore((s) => s.taste.hidden);
  const active = useProfileStore((s) => s.profiles.find((profile) => profile.id === s.activeProfileId));
  const openProfiles = useProfileStore((s) => s.setPickerOpen);
  const picks = featured.filter((item) => !hidden.some((hiddenItem) => titleKey(item) === titleKey(hiddenItem)));
  const queue = history.filter((entry) => !entry.finished && !hidden.some((hiddenItem) => titleKey(entry) === titleKey(hiddenItem))).slice(0, 3);
  const titles: LoungeTitle[] = queue.map((entry) => ({
    item: picks.find((item) => titleKey(item) === titleKey(entry))
      ?? { ...entry, overview: "", voteAverage: 0, releaseYear: null, genreIds: [] },
    entry,
  }));
  titles.push(...picks.filter((item) => !titles.some((title) => titleKey(title.item) === titleKey(item)))
    .slice(0, 3 - titles.length).map((item) => ({ item })));
  const [main, ...sides] = titles;

  return (
    <div className="cinema-lounge">
      <div className="cl-frame">
        <aside className="cl-sidebar">
          <div className="cl-brand-line">
            <button className="cl-wordmark" type="button" aria-label="Cryonex Home" onClick={() => onSectionChange("home")}><Signature /></button>
            <button className="cl-profile cl-profile-phone" type="button" aria-label="Switch profile" onClick={() => openProfiles(true)}>
              {active?.name[0]?.toUpperCase() || <UserRound size={17} aria-hidden />}
            </button>
          </div>
          <nav className="cl-nav" aria-label="Cinema Lounge navigation">
            <button type="button" className="cl-search" aria-pressed={section === "search"} onClick={() => onSectionChange("search")}>
              <Search size={18} aria-hidden /><span>Search</span>
            </button>
            <p className="cl-nav-label">Browse</p>
            {menu.map(({ id, label, icon: Icon }) => (
              <button type="button" key={id} aria-pressed={section === id} onClick={() => onSectionChange(id)}>
                <Icon size={18} aria-hidden /><span>{label}</span>
              </button>
            ))}
            <p className="cl-nav-label">Library</p>
            <button type="button" aria-pressed={section === "list"} onClick={() => onSectionChange("list")}>
              <Bookmark size={18} aria-hidden /><span>My List</span>
            </button>
            <Link to="/continue" aria-label="Continue watching"><Clock3 size={18} aria-hidden /><span className="cl-desktop-text">Continue watching</span><span className="cl-mobile-text" aria-hidden>Continue</span></Link>
            <Link to="/settings"><Settings2 size={18} aria-hidden /><span>Settings</span></Link>
          </nav>
        </aside>
        <div className="cl-content">
          <div className="cl-masthead">
            <p>Cinema Lounge</p>
            <button className="cl-profile" type="button" aria-label="Switch profile" onClick={() => openProfiles(true)}>
              {active?.name[0]?.toUpperCase() || <UserRound size={17} aria-hidden />}
            </button>
          </div>
          {section === "home" && main && (
            <section className="cl-spotlight" aria-label={main.entry ? "Continue Watching spotlight" : "Featured titles"}>
              <h2>{main.entry ? <Link to="/continue">Continue Watching <ChevronRight size={17} aria-hidden /></Link> : "In the spotlight"}</h2>
              <div className="cl-stage" data-sides={sides.length}>
                <FeaturedTitle {...main} />
                {sides.map((side) => <SideTitle key={titleKey(side.item)} {...side} />)}
              </div>
            </section>
          )}
          {section !== "home" && <h1 className="cl-section-title">{sectionNames[section]}</h1>}
          {search}
          {children}
          {section !== "list" && <p className="cl-attribution">Title information and artwork from TMDB.</p>}
        </div>
      </div>
    </div>
  );
}
