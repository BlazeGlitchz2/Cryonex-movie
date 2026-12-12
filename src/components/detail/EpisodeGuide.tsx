import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, Eye, EyeOff, Play } from "lucide-react";
import { useState } from "react";
import { fetchSeasonEpisodes } from "../../services/tmdb";
import {
  episodeProgressKey, formatPlaybackTime, formatTimeLeft, progressFraction, RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import type { ContinueWatchingEntry, MediaDetails } from "../../types/media";
import { SavedEpisodes } from "../shared/SavedEpisodes";
import { DeferredArt } from "../search/DeferredArt";
import { standardQueryOptions } from "../shared/catalogueUtils";

interface GuideProps {
  title: MediaDetails;
  latest?: ContinueWatchingEntry;
  season: number;
  onSeason: (value: number) => void;
  onPlay: (season: number, episode: number) => void;
}

export function EpisodeGuide({ title, latest, season, onSeason, onPlay }: GuideProps) {
  const progress = useAppStore((s) => s.episodeProgress);
  const [reveal, setReveal] = useState(false);
  const query = useQuery({
    queryKey: ["episodes", title.id, season],
    queryFn: () => fetchSeasonEpisodes(title.id, season),
    ...standardQueryOptions,
  });
  const episodes = query.data ?? [];
  const active = latest?.season === season ? latest?.episode : null;
  const lastAt = episodes.findIndex((e) => e.episodeNumber === active);
  const isLong = lastAt >= 4;

  return (
    <section className="cut-guide" aria-label="Episodes">
      <div className="cut-line">
        <h3>{episodes.length ? `${episodes.length} episode${episodes.length === 1 ? "" : "s"}` : "Season"}</h3>
        <div className="cut-select">
          <select aria-label="Season" value={season} onChange={(e) => onSeason(Number(e.target.value))}>
            {title.seasons.map((s) => (
              <option key={s.id} value={s.seasonNumber}>
                {s.name || `Season ${s.seasonNumber}`}
              </option>
            ))}
          </select>
          <ChevronDown size={16} aria-hidden />
        </div>
      </div>
      <SavedEpisodes tvId={title.id} title={title.title} onResume={onPlay} />
      {query.isPending && (
        <div role="status" aria-label="Loading episodes" aria-busy="true">
          {[0, 1, 2, 3].map((i) => <div key={i} className="shimmer mt-3 h-16 rounded-ctl" />)}
        </div>
      )}
      {query.isError && (
        <div role="alert" className="cut-message">
          <p>Couldn’t load this season.</p>
          <button type="button" data-action="secondary" onClick={() => void query.refetch()}>Try again</button>
        </div>
      )}
      {query.isSuccess && !episodes.length && <p className="cut-message" role="status">No episodes listed yet.</p>}
      {!!episodes.length && (
        <>
          <div className="cut-line cut-guide-tools">
            {isLong ? (
              <button type="button" onClick={(e) => {
                const row = e.currentTarget.closest("section")?.querySelector<HTMLElement>("[aria-current=true]");
                row?.scrollIntoView({ block: "center" });
                row?.focus({ preventScroll: true });
              }}>Jump to E{active}</button>
            ) : <span>{episodes[0].airDate ? `Premiered ${episodes[0].airDate.slice(0, 4)}` : ""}</span>}
            <button type="button" aria-pressed={!reveal} aria-label="Hide spoilers"
              onClick={() => setReveal((v) => !v)}>
              {reveal ? <Eye size={16} aria-hidden /> : <EyeOff size={16} aria-hidden />}
              {reveal ? "Spoilers visible" : "Spoilers hidden"}
            </button>
          </div>
          <ol>
            {episodes.map((e) => {
              const current = e.episodeNumber === active;
              const saved = progress[episodeProgressKey("tv", title.id, season, e.episodeNumber)] ??
                (current ? latest : undefined);
              const duration = saved?.durationSeconds ?? (e.runtime ? e.runtime * 60 : null);
              const fraction = progressFraction(saved?.positionSeconds, duration);
              const resume = (saved?.positionSeconds ?? 0) >= RESUME_MIN_SECONDS && !saved?.finished;
              const time = formatPlaybackTime(saved?.positionSeconds);
              const left = formatTimeLeft(saved?.positionSeconds, duration);
              const show = reveal || saved?.finished;
              const label = show && e.name ? e.name : `Episode ${e.episodeNumber}`;
              const verb = saved?.finished ? "Play again" : resume ? "Resume" : "Play";
              return (
                <li key={e.id}>
                  <button type="button" className="cut-episode" data-action="episode"
                    aria-current={current || undefined}
                    aria-label={`${verb} S${season} E${e.episodeNumber}${show && e.name ? ", " + e.name : ""}${resume ? " at " + time : ""}`}
                    onClick={() => onPlay(season, e.episodeNumber)}>
                    <span className="cut-chapter" aria-hidden>
                      {show && e.stillPath ? (
                        <DeferredArt path={e.stillPath} />
                      ) : String(e.episodeNumber).padStart(2, "0")}
                      {resume && fraction !== null && <span className="cut-meter"><span style={{ width: `${100 * fraction}%` }} /></span>}
                    </span>
                    <span className="cut-ep-copy">
                      {current && <small>Last watched</small>}
                      <strong>{show && e.name && `${e.episodeNumber}. `}{label}</strong>
                      <span>{[
                        saved?.finished ? "Finished" : resume ? `Resume ${time}` : null,
                        resume && left ? left : e.runtime ? `${e.runtime} min` : null,
                        e.airDate && !resume ? new Date(e.airDate + "T12:00:00Z").toLocaleDateString("en", { month: "short", day: "numeric", timeZone: "UTC" }) : null,
                      ].filter(Boolean).join(" · ")}</span>
                      {show && e.overview && <span className="line-clamp-2">{e.overview}</span>}
                    </span>
                    {saved?.finished ? <Check size={18} aria-hidden /> : <Play size={15} fill="currentColor" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </section>
  );
}
