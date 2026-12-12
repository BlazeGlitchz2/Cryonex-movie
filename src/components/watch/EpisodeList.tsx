import { useLayoutEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Play } from "lucide-react";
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
    el.scrollTop = mark ? Math.max(0, mark.offsetTop - el.clientHeight * .28) : 0;
  }, [season, activeEpisode, entries, needle]);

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
          <ChevronDown size={15} aria-hidden />
        </label>
        {entries && <span>{entries.length} {entries.length === 1 ? "episode" : "episodes"}</span>}
      </div>
      {entries && entries.length > 10 && (
        <input type="search" aria-label="Find episode" value={filter}
          placeholder="Episode name or number" onChange={(e) => setFilter(e.currentTarget.value)} />
      )}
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
          const status = current ? "Selected" : saved?.finished ? "Watched" : marker ? `Resume ${marker}` : null;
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
                if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
                e.preventDefault();
                const target = index + (e.key === "ArrowDown" ? 1 : -1);
                (list.current?.children[target] as HTMLElement | undefined)?.focus();
              }}>
              <span className="booth-still">
                <TmdbImage path={item.stillPath} alt="" size="w342" width={342} height={192}
                  className="size-full object-cover" fallback={<Play size={19} aria-hidden />} />
                {fraction !== null && <span className="booth-tick"><span style={{ width: `${fraction * 100}%` }} /></span>}
              </span>
              <span className="booth-chapter-copy">
                <strong>{n}. {name}</strong>
                <span>{item.runtime ? `${item.runtime} min` : item.airDate?.slice(0, 10)}</span>
                {status && <small>{saved?.finished && !current && <Check size={12} />}{status}</small>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
