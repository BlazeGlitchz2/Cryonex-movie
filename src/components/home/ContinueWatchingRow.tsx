import { useState } from "react";
import { ChevronRight, Play, X } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import {
  formatPlaybackTime, formatTimeLeft, formatWatchedAgo, progressFraction, RESUME_MIN_SECONDS,
} from "../../services/watchProgress";
import { useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import type { ContinueWatchingEntry } from "../../types/media";
import { buildWatchPath } from "../shared/catalogueUtils";
import TmdbImage from "../shared/TmdbImage";
import { queueFor, queueKey } from "./queue";
import "./library.css";

export function QueueLink({ entry }: { entry: ContinueWatchingEntry }) {
  const { pathname, search } = useLocation();
  const { mediaType, id, title, season, episode, positionSeconds, durationSeconds, finished } = entry;
  const fraction = progressFraction(positionSeconds, durationSeconds);
  const resume = !finished && (positionSeconds ?? 0) >= RESUME_MIN_SECONDS;
  const detail = mediaType === "movie" ? "Movie"
    : season != null && episode != null ? "S" + season + " E" + episode : "Series";
  const status = finished ? "Finished" : resume ? "Resume at " + formatPlaybackTime(positionSeconds) : "Play";
  const left = resume && formatTimeLeft(positionSeconds, durationSeconds);
  return (
    <Link className="queue-link" to={buildWatchPath(mediaType, id, season, episode)}
      state={{ from: pathname + search }}
      aria-label={(finished ? "Play again" : "Continue") + " " + title + ". " + detail + ". " + status}>
      <span className="queue-still">
        <TmdbImage path={entry.backdropPath || entry.posterPath} width={342} height={192}
          className="size-full object-cover" alt="" size="w342" />
        <Play size={16} fill="currentColor" aria-hidden />
        {fraction !== null && <span aria-hidden className="queue-track"><span style={{ width: (finished ? 100 : fraction * 100) + "%" }} /></span>}
      </span>
      <span className="queue-label">
        <strong>{title}</strong>
        <span>{detail} · {status}</span>
        <small>{left ? left + " · " : ""}{formatWatchedAgo(entry.lastWatchedAt)}</small>
      </span>
    </Link>
  );
}

export function LibraryNav() {
  const { pathname } = useLocation();
  return (
    <nav aria-label="Library" className="queue-nav">
      <Link to="/my-list" aria-current={pathname === "/my-list" ? "page" : undefined}>My List</Link>
      <Link to="/continue" aria-current={pathname === "/continue" ? "page" : undefined}>Continue Watching</Link>
    </nav>
  );
}

function readHidden(key: string): Record<string, number> {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || "{}");
    if (value && typeof value === "object" && !Array.isArray(value)) return value;
  } catch { /* Session storage is optional. */ }
  return {};
}

export function ContinueWatchingRow() {
  const profile = useProfileStore((s) => s.activeProfileId);
  // The same show can exist on two profiles. Reset the local tab's hidden
  // state when switching viewers without requiring a page reload.
  return <ProfileQueue key={profile} profile={profile} />;
}

// Do not cover the in-page resume controls with a floating copy on small screens.
function observeQueue(row: HTMLElement | null) {
  if (!row || !("IntersectionObserver" in window)) return;
  const observer = new IntersectionObserver(([entry]) => {
    row.toggleAttribute("data-in-view", entry.isIntersecting);
  }, { root: document.getElementById("canvas-scroll"), rootMargin: "-68px 0px -72px 0px" });
  observer.observe(row);
  return () => observer.disconnect();
}

function ProfileQueue({ profile }: { profile: string | null }) {
  const history = useAppStore((s) => s.continueWatching);
  const saved = useAppStore((s) => s.episodeProgress);
  const key = "cryonex-hidden-home::" + profile;
  const [hidden, setHidden] = useState(() => readHidden(key));
  const entries = queueFor(history, saved, "progress");
  const visible = entries.filter((e) => hidden[queueKey(e)] !== e.lastWatchedAt);
  const count = entries.length - visible.length;
  function update(next: Record<string, number>) {
    setHidden(next);
    try { sessionStorage.setItem(key, JSON.stringify(next)); } catch { /* Keep in memory. */ }
  }

  if (!entries.length) return null;
  return (
    <section ref={observeQueue} className="queue-home" aria-label="Continue Watching">
      <div className="queue-heading">
        <h2><Link to="/continue">Continue Watching<ChevronRight size={17} aria-hidden /></Link></h2>
        <Link data-action="quiet" to="/continue?view=progress">See all ({entries.length})</Link>
      </div>
      <div className="queue-row">
        {visible.slice(0, 3).map((entry) => (
          <div key={queueKey(entry)}>
            <QueueLink entry={entry} />
            <button type="button" data-action="quiet" title="Hide from this row for this tab"
              aria-label={"Hide " + entry.title + " from this row"}
              onClick={() => update({ ...hidden, [queueKey(entry)]: entry.lastWatchedAt })}>
              <X size={17} aria-hidden />
            </button>
          </div>
        ))}
      </div>
      {count > 0 && <p role="status" className="text-sm text-ink-dim">
        {count} hidden from this row for this tab. Saved times are unchanged.
        <button type="button" data-action="quiet" onClick={() => update({})}>Undo {count > 1 ? "all" : ""}</button>
      </p>}
    </section>
  );
}

export default ContinueWatchingRow;
