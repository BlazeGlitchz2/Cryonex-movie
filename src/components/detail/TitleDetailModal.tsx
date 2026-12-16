import { FilmActionIcon } from "../shared/FilmActionIcon";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, ChevronDown, Clapperboard, RotateCcw, Star, X } from "lucide-react";
import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { relatedPicks } from "../../services/recommendations";
import { fetchMediaDetails, tmdbImageUrl } from "../../services/tmdb";
import {
  episodeProgressKey, formatPlaybackTime, formatTimeLeft, progressFraction, RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useToastStore } from "../../store/useToastStore";
import { useUIStore } from "../../store/useUIStore";
import type { MediaDetails, MediaItem, MediaType } from "../../types/media";
import { DeferredArt } from "../search/DeferredArt";
import { containTab, useOverlayFocus, useSearchReturn } from "../search/overlays";
import { buildWatchPath, standardQueryOptions, watchReturnPath, withWatchPreview } from "../shared/catalogueUtils";
import { ServerDropdown } from "../shared/ServerDropdown";
import { TasteActions } from "../shared/TasteActions";
import { TitleArt } from "../shared/TitleArt";
import TmdbImage from "../shared/TmdbImage";
import CastScroller from "../watch/CastScroller";
import { useAverageColor } from "../watch/useAverageColor";
import { EpisodeGuide } from "./EpisodeGuide";
import "./titleRoom.css";

type Target = { id: number; mediaType: MediaType };
interface Trail {
  item: Target;
  season: number;
  y: number;
  related: string;
}

function runtime(minutes: number) {
  return [minutes >= 60 && `${Math.floor(minutes / 60)}h`, minutes % 60 !== 0 && `${minutes % 60}m`]
    .filter(Boolean).join(" ");
}

function Save({ title }: { title: MediaItem }) {
  const saved = useAppStore((s) => s.isInWatchlist(title.id, title.mediaType));
  const toggle = useAppStore((s) => s.toggleWatchlist);
  const { id, mediaType, overview, posterPath, backdropPath, voteAverage, releaseYear } = title;
  return (
    <button type="button" data-action="save" aria-pressed={saved}
      aria-label={saved ? `Remove ${title.title} from watchlist` : `Add ${title.title} to watchlist`}
      title={saved ? "Remove from My List" : "Add to My List"}
      onClick={() => toggle({ id, mediaType, title: title.title, overview, posterPath, backdropPath, voteAverage, releaseYear })}>
      {saved ? <FilmActionIcon action="saved" size={20} /> : <FilmActionIcon action="save" size={20} />}
    </button>
  );
}

function Related({ title, onOpen }: { title: MediaDetails; onOpen: (title: MediaItem) => void }) {
  const hidden = useAppStore((s) => s.taste.hidden);
  const picks = relatedPicks(title, hidden);
  if (!picks.length) return null;
  return (
    <section className="cut-related">
      <h3>More like this</h3>
      {picks.map(({ item: t, reason }) => (
        <div key={t.mediaType + t.id}>
          <button type="button" data-action="tile" data-related={t.mediaType + t.id}
            aria-label={`Open details for ${t.title}`} onClick={() => onOpen(t)}>
            {t.backdropPath && <DeferredArt path={t.backdropPath} />}
            <span><strong>{t.title}</strong>
              <span>{[t.mediaType === "tv" ? "TV Show" : "Movie", t.releaseYear, reason].filter(Boolean).join(" · ")}</span>
            </span>
          </button>
          <Save title={t} />
        </div>
      ))}
    </section>
  );
}

function About({ title }: { title: MediaDetails }) {
  const [expanded, setExpanded] = useState(false);
  const long = title.overview?.length > 325;
  if (!title.tagline && !title.overview && !title.status && !title.genres.length) return null;
  return (
    <section className="cut-about">
      <h3>{title.tagline || "About"}</h3>
      {title.overview && <p>{!expanded && long
        ? title.overview.slice(0, 325).replace(/\s+\S*$/, "") + "…"
        : title.overview}</p>}
      {long && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
        {expanded ? "Read less" : "Read more"} <ChevronDown size={16} aria-hidden />
      </button>}
      <p>{[...title.genres.map((g) => g.name), title.status].filter(Boolean).join(" · ")}</p>
    </section>
  );
}

function DetailOverlay({ item }: { item: Target }) {
  const navigate = useNavigate();
  const location = useLocation();
  const close = useUIStore((s) => s.closeDetail);
  const openDetail = useUIStore((s) => s.openDetail);
  const search = useSearchReturn((s) => s.ticket);
  const profile = useProfileStore((s) => s.activeProfileId);
  const canReturn = search && search.profileId === profile;
  const [trail, setTrail] = useState<Trail[]>([]);
  const [season, setSeason] = useState<number>();
  const [trailerLive, setTrailerLive] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [menu, setMenu] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restore = useRef<Trail | null>(null);
  const key = item.mediaType + item.id;
  const isTV = item.mediaType === "tv";
  const query = useQuery({
    queryKey: ["details", item.mediaType, item.id],
    queryFn: () => fetchMediaDetails(item.mediaType, item.id),
    ...standardQueryOptions,
  });
  const title = query.data;
  const art = title?.backdropPath ?? title?.posterPath;
  const color = useAverageColor(art ? tmdbImageUrl(art, "w500") : null);
  const trailer = title?.videos.filter((v) => v.site === "YouTube" && v.type === "Trailer");
  const video = (trailer?.find((v) => v.official) ?? trailer?.[0])?.key;
  const latest = useAppStore((s) => s.continueWatching.find((e) => e.id === item.id && e.mediaType === item.mediaType));
  const saved = useAppStore((s) => s.episodeProgress[
    episodeProgressKey(item.mediaType, item.id, latest?.season ?? null, latest?.episode ?? null)
  ]) ?? latest;
  const canResume = !saved?.finished && (saved?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  const fraction = progressFraction(saved?.positionSeconds, saved?.durationSeconds);
  const left = formatTimeLeft(saved?.positionSeconds, saved?.durationSeconds);
  const guideSeason = season ?? title?.seasons.find((s) => s.seasonNumber === latest?.season)?.seasonNumber ??
    title?.seasons.find((s) => s.seasonNumber > 0)?.seasonNumber ?? title?.seasons[0]?.seasonNumber ?? 1;
  const path = buildWatchPath(item.mediaType, item.id, latest?.season, latest?.episode);
  const watching = location.pathname.startsWith("/watch/");
  const params = new URLSearchParams(location.search);
  const alreadyPlaying = location.pathname === path.split("?")[0] && (!isTV ||
    (Number(params.get("season") ?? latest?.season ?? 1) === (latest?.season ?? 1)
      && Number(params.get("episode") ?? latest?.episode ?? 1) === (latest?.episode ?? 1)));
  const play = (target: string) => {
    close();
    const from = watching ? location.state?.from : location.pathname + location.search;
    void navigate(withWatchPreview(target, location.search), { state: { from: watchReturnPath(from) } });
  };
  function restart() {
    try {
      useAppStore.getState().clearEpisodeProgress(item.id, item.mediaType, saved?.season ?? null, saved?.episode ?? null);
    } catch {
      useToastStore.getState().pushToast({ title: "Couldn’t reset the saved time." });
      return;
    }
    play(path);
  }

  useOverlayFocus(closeRef);
  useLayoutEffect(() => {
    const scroller = body.current;
    if (!scroller) return;
    const previous = restore.current;
    if (previous && title && previous.item.id === title.id && previous.item.mediaType === title.mediaType) {
      const tile = scroller.querySelector<HTMLElement>(`[data-related="${previous.related}"]`);
      scroller.scrollTop = previous.y;
      tile?.focus({ preventScroll: true });
      if (tile && (tile.getBoundingClientRect().bottom > scroller.getBoundingClientRect().bottom ||
        tile.getBoundingClientRect().top < scroller.getBoundingClientRect().top)) tile.scrollIntoView({ block: "nearest" });
      restore.current = null;
    } else {
      scroller.scrollTop = 0;
      closeRef.current?.focus({ preventScroll: true });
    }
  }, [key, title]);

  function openRelated(next: MediaItem) {
    setTrailerLive(false);
    setShowInfo(false);
    setTrail((history) => [...history, {
      item, y: body.current?.scrollTop ?? 0, season: guideSeason, related: next.mediaType + next.id,
    }]);
    setSeason(undefined);
    openDetail({ id: next.id, mediaType: next.mediaType });
  }
  function back() {
    setTrailerLive(false);
    const previous = trail.at(-1);
    if (previous) {
      restore.current = previous;
      setShowInfo(true);
      setTrail((history) => history.slice(0, -1));
      setSeason(previous.season);
      openDetail(previous.item);
    } else if (canReturn) {
      useUIStore.setState({ detail: null, commandOpen: true });
    }
  }

  const count = title?.numberOfSeasons;
  const hasGuide = isTV && !!title?.seasons.length;
  const showLabel = isTV && latest && latest.season != null && latest.episode != null;
  return (
    <div className="cut-veil" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-label={title?.title || "Title details"}
        className="detail-sheet material-modal cut-room"
        style={{ "--cut-accent": color ?? "#283345" } as CSSProperties}
        onKeyDown={(event) => {
          if (menu || event.defaultPrevented) return;
          if (event.key === "Escape") {
            event.preventDefault();
            if (trailerLive) { setTrailerLive(false); closeRef.current?.focus(); }
            else close();
          }
          containTab(event);
        }}>
        <button type="button" ref={closeRef} data-action="icon" className="cut-close" aria-label="Close details" onClick={close}>
          <X size={21} aria-hidden />
        </button>
        {(!!trail.length || canReturn) && (
          <button type="button" data-action="secondary" className="cut-back" onClick={back}
            aria-label={trail.length ? "Back to previous title" : "Back to search"}>
            <ArrowLeft size={18} aria-hidden />{trail.length ? "Back" : "Search"}
          </button>
        )}
        <div ref={body} className="cut-scroll">
          {query.isPending && (
            <div role="status" aria-label="Loading title" aria-busy="true" className="cut-loading">
              <div className="shimmer" />
              <div>{[0,1,2,3].map((i) => <div key={i} className="shimmer mt-3 h-16 rounded-ctl" />)}</div>
            </div>
          )}
          {query.isError && !title && (
            <div className="cut-message cut-error" role="alert">
              <h3>Couldn’t load this title.</h3>
              <p>{query.error.message}</p>
              <button type="button" data-action="secondary" onClick={() => void query.refetch()}>Try again</button>
            </div>
          )}
          {title && (
            <div key={key} className="cut-spread">
              <section className="cut-scene">
                {art && <TmdbImage path={art} alt="" size="w1280" width={1280} height={720}
                  fetchPriority="high" className="cut-still" fallback={<span />} />}
                <div className="cut-copy" inert={trailerLive}>
                  <TitleArt title={title.title} details={title} />
                  <div className="cut-facts">
                    <span>{isTV ? "TV Series" : "Movie"}</span>
                    {!!title.releaseYear && <span>{title.releaseYear}</span>}
                    {isTV && !!count && <span>{count} season{count !== 1 && "s"}</span>}
                    {!isTV && !!title.runtime && <span>{runtime(title.runtime)}</span>}
                    {title.voteAverage > 0 && <span className="text-emerald"><Star size={14} fill="currentColor" aria-hidden />
                      <span className="sr-only">TMDB </span>{title.voteAverage.toFixed(1)}</span>}
                  </div>
                  {canResume && (
                    <div className="cut-bookmark">
                      <span>{formatPlaybackTime(saved?.positionSeconds)} saved</span>
                      {fraction !== null && <span className="cut-meter"><span style={{ width: `${fraction * 100}%` }} /></span>}
                      {left && <span>{left}</span>}
                    </div>
                  )}
                  <div className="cut-play">
                    <button type="button" data-action="primary" onClick={() => play(path)}>
                      <FilmActionIcon action="play" size={18} />
                      {saved?.finished ? "Play again" : canResume ? "Resume" : "Play"}
                      {showLabel && ` S${latest.season} E${latest.episode}`}
                    </button>
                    <Save title={title} />
                    {video && (
                      <button type="button" data-action="secondary" aria-expanded={trailerLive}
                        onClick={() => setTrailerLive(!trailerLive)}>
                        <Clapperboard size={17} aria-hidden />{trailerLive ? "Hide trailer" : "Trailer"}
                      </button>
                    )}
                  </div>
                  <div className="mt-3"><TasteActions item={title} /></div>
                  <div className="cut-source">
                    <ServerDropdown side="top" align="start" triggerVariant="overlay" onOpenChange={setMenu} />
                    {canResume && !alreadyPlaying && (
                      <button type="button" data-action="quiet" aria-label={showLabel
                        ? `Restart S${latest.season} E${latest.episode} from beginning`
                        : "Restart from beginning"} onClick={restart}><RotateCcw size={15} aria-hidden />Restart</button>
                    )}
                  </div>
                </div>
                {video && trailerLive && (
                  <div className="cut-trailer">
                    <button type="button" data-action="secondary" autoFocus onClick={() => { setTrailerLive(false); closeRef.current?.focus(); }}>
                      <X size={17} aria-hidden />Close trailer
                    </button>
                    <iframe title={`Trailer for ${title.title}`}
                      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(video)}?controls=1&rel=0`}
                      allow="encrypted-media; fullscreen; picture-in-picture" referrerPolicy="strict-origin-when-cross-origin" />
                  </div>
                )}
              </section>
              <div className="cut-index">
                {hasGuide && (
                  <nav className="cut-nav" aria-label="Title sections">
                    <button type="button" aria-pressed={!showInfo} onClick={() => setShowInfo(false)}>Episodes</button>
                    <button type="button" aria-pressed={showInfo} onClick={() => setShowInfo(true)}>About &amp; cast</button>
                  </nav>
                )}
                {hasGuide && <div hidden={showInfo}>
                  <EpisodeGuide title={title} latest={latest} season={guideSeason} onSeason={setSeason}
                    onPlay={(s, e) => play(buildWatchPath("tv", item.id, s, e))} />
                </div>}
                {(!hasGuide || showInfo) && (
                  <div>
                    <About title={title} />
                    {!!title.cast.length && <section className="detail-cast"><h3>Cast</h3><CastScroller cast={title.cast} /></section>}
                    <Related title={title} onOpen={openRelated} />
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function TitleDetailModal() {
  const detail = useUIStore((s) => s.detail);
  const choosing = useProfileStore((s) => s.pickerOpen);
  const profile = useProfileStore((s) => s.activeProfileId);
  return detail && !choosing ? <DetailOverlay key={profile} item={detail} /> : null;
}
