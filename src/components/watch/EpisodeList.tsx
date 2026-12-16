import { useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { TheaterIcon } from "./TheaterIcon";
import { episodeProgressKey, formatPlaybackTime, progressFraction, RESUME_MIN_SECONDS } from "../../services/watchProgress";
import { fetchSeasonEpisodes } from "../../services/tmdb";
import { useAppStore } from "../../store/useAppStore";
import type { Season } from "../../types/media";
import { standardQueryOptions } from "../shared/catalogueUtils";
import TmdbImage from "../shared/TmdbImage";

interface EpisodeListProps {
  tvId: number;
  seasons: Season[];
  activeSeason: number;
  activeEpisode: number;
  onNavigate: (season: number, episode: number) => void;
}

export default function EpisodeList({
  tvId, seasons, activeSeason, activeEpisode, onNavigate,
}: EpisodeListProps) {
  const history = useAppStore((s) => s.episodeProgress);
  const [season, setSeason] = useState(activeSeason);
  const [filter, setFilter] = useState("");
  const list = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const query = useQuery({
    queryKey: ["episodes", tvId, season],
    queryFn: () => fetchSeasonEpisodes(tvId, season),
    ...standardQueryOptions,
  });
  const entries = query.data;
  const needle = filter.trim().toLowerCase();
  const episodes = entries?.filter((item) => !needle || item.name?.toLowerCase().includes(needle)
    || String(item.episodeNumber) === needle);
  const hasActive = seasons.some((s) => s.seasonNumber === activeSeason);

  useLayoutEffect(() => {
    const el = list.current;
    if (!el) return;
    const mark = el.querySelector<HTMLElement>("[aria-current=true]");
    const measure = () => {
      const start = el.scrollLeft <= 2;
      const end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 2;
      setEdges((old) => old.start === start && old.end === end ? old : { start, end });
    };
    const align = () => {
      const left = mark ? Math.max(0, mark.offsetLeft - Math.max(0, (el.clientWidth - mark.clientWidth) * .3)) : 0;
      el.scrollLeft = left;
      measure();
    };
    align();
    const observer = new ResizeObserver(align);
    observer.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      el.removeEventListener("scroll", measure);
      observer.disconnect();
    };
  }, [season, activeEpisode, entries, needle]);

  function turnPage(direction: number) {
    const el = list.current;
    if (!el || !el.firstElementChild) return;
    const stride = el.firstElementChild.clientWidth + parseFloat(getComputedStyle(el).columnGap);
    const count = Math.max(1, Math.floor(el.clientWidth / stride));
    el.scrollBy({
      left: direction * count * stride,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }

  return (
    <div className="booth-queue">
      <div className="booth-season">
        <label>
          <select aria-label="Choose season" value={season}
            onChange={(e) => { setFilter(""); setSeason(Number(e.currentTarget.value)); }}>
            {!hasActive && <option value={activeSeason}>Season {activeSeason}</option>}
            {seasons.map((s) => (
              <option key={s.id} value={s.seasonNumber}>{s.name || `Season ${s.seasonNumber}`}</option>
            ))}
          </select>
          <TheaterIcon command="down" size={15} />
        </label>
        {entries && <span>{entries.length} {entries.length === 1 ? "episode" : "episodes"}</span>}
        {entries && entries.length > 10 && (
          <input type="search" aria-label="Find episode" value={filter}
            placeholder="Episode name or number" onChange={(e) => setFilter(e.currentTarget.value)} />
        )}
        {!(edges.start && edges.end) && (
          <div className="booth-pages">
            <button className="booth-icon" type="button" aria-label="Earlier episodes" disabled={edges.start}
              onClick={() => turnPage(-1)}><TheaterIcon command="left" size={19} /></button>
            <button className="booth-icon" type="button" aria-label="More episodes" disabled={edges.end}
              onClick={() => turnPage(1)}><TheaterIcon command="right" size={19} /></button>
          </div>
        )}
      </div>
      {query.isPending && <div role="status" aria-label="Loading episodes">
        {[0, 1, 2].map((index) => <div key={index} className="shimmer mb-2 h-20 rounded-ctl" />)}
      </div>}
      {query.isError && <div role="alert">
        <p>Episodes couldn't load. {query.error.message}</p>
        <button type="button" className="booth-ctl" disabled={query.isRefetching}
          onClick={() => void query.refetch()}>{query.isRefetching ? "Retrying…" : "Try again"}</button>
      </div>}
      {episodes && !episodes.length && (
        <div role="status" className="booth-hint">
          {filter ? <>No episode matches. <button className="underline" onClick={() => setFilter("")}>Clear search</button></>
            : "No episodes are listed for this season yet."}
        </div>
      )}
      <div className="booth-lineup" ref={list}>
        {episodes?.map((item, index) => {
          const n = item.episodeNumber;
          const current = activeSeason === season && activeEpisode === n;
          const saved = history[episodeProgressKey("tv", tvId, season, n)];
          const fraction = saved?.finished ? 1 : progressFraction(saved?.positionSeconds, saved?.durationSeconds ?? (item.runtime ? item.runtime * 60 : null));
          const marker = saved?.positionSeconds >= RESUME_MIN_SECONDS ? formatPlaybackTime(saved.positionSeconds) : null;
          const name = item.name || `Episode ${n}`;
          const status = current ? "Current episode" : saved?.finished ? "Watched" : marker ? `Resume ${marker}` : null;
          return (
            <button key={item.id} className="booth-chapter" type="button" aria-current={current || undefined}
              aria-label={`${current ? "Selected" : marker && !saved?.finished ? "Resume" : "Play"} S${season} E${n}: ${name}${marker && !saved?.finished ? " at " + marker : ""}`}
              title={item.overview || name}
              onClick={() => {
                if (current) {
                  document.querySelector<HTMLIFrameElement>(".booth-frame iframe")?.focus();
                  document.getElementById("canvas-scroll")?.scrollTo(0, 0);
                } else onNavigate(season, n);
              }}
              onKeyDown={(e) => {
                const keys: Record<string, number> = {
                  ArrowDown: index + 1, ArrowRight: index + 1, ArrowUp: index - 1, ArrowLeft: index - 1,
                  Home: 0, End: episodes.length - 1,
                };
                const target = keys[e.key];
                if (typeof target !== "number") return;
                e.preventDefault();
                (list.current?.children[target] as HTMLElement | undefined)?.focus();
              }}>
              <span className="booth-still">
                <TmdbImage path={item.stillPath} alt="" size="w342" width={342} height={192}
                  className="size-full object-cover" fallback={<TheaterIcon command="play" size={19} />} />
                {status && <small>{saved?.finished && !current && <TheaterIcon command="saved" size={12} />}{status}</small>}
                {fraction !== null && <span className="booth-tick"><span style={{ width: `${fraction * 100}%` }} /></span>}
              </span>
              <span className="booth-chapter-copy">
                <strong>{n}. {name}</strong>
                <span>{item.runtime ? `${item.runtime} min` : item.airDate?.slice(0, 10)}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
