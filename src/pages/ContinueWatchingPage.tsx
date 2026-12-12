import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { LibraryNav, QueueLink } from "../components/home/ContinueWatchingRow";
import { queueFor, queueKey, type QueueView } from "../components/home/queue";
import { buildWatchPath } from "../components/shared/catalogueUtils";
import { SavedEpisodes } from "../components/shared/SavedEpisodes";
import { useAppStore } from "../store/useAppStore";
import { useProfileStore } from "../store/useProfileStore";
import { useToastStore } from "../store/useToastStore";
import { RESUME_MIN_SECONDS } from "../services/watchProgress";
import type { ContinueWatchingEntry } from "../types/media";

function QueueEntry({ entry, from }: { entry: ContinueWatchingEntry; from: string }) {
  const navigate = useNavigate();
  const remove = useAppStore((s) => s.removeFromContinueWatching);
  const reset = useAppStore((s) => s.clearEpisodeProgress);
  const provider = useAppStore((s) => s.providers.find((p) => p.id === entry.providerId)?.name);
  const toast = useToastStore((s) => s.pushToast);
  const [confirm, setConfirm] = useState<"restart" | "remove" | null>(null);
  const { id, title, mediaType, season, episode } = entry;
  const hasTime = (entry.positionSeconds ?? 0) >= RESUME_MIN_SECONDS || entry.finished;
  return (
    <article className="queue-entry">
      <div className="queue-main">
        <QueueLink entry={entry} />
        {provider && <span className="text-sm text-ink-dim">{provider}</span>}
        <div className="queue-controls">
          {hasTime && <button data-action="secondary" type="button" onClick={() => setConfirm("restart")}
            aria-label={"Restart " + title + " from the beginning"}>Restart</button>}
          <button data-action="quiet" type="button" onClick={() => setConfirm("remove")}
            aria-label={"Remove " + title + " from continue watching"}>Remove</button>
        </div>
      </div>
      {confirm && <div className="queue-confirm" role="group" aria-label="Confirm history change">
        <p>{confirm === "restart"
          ? "Clear the saved time for " + title + (mediaType === "tv" ? " S" + season + " E" + episode : "") + "?"
          : "Remove " + title + " and delete " + (mediaType === "tv" ? "all its saved episodes" : "its saved time") + "?"}</p>
        <button data-action="secondary" type="button" onClick={() => setConfirm(null)}>Cancel</button>
        <button data-action="danger" type="button" onClick={() => {
          if (confirm === "restart") reset(id, mediaType, season, episode);
          else remove(id, mediaType);
          toast({ title: confirm === "restart" ? "Saved time cleared" : "Removed from history" });
          setConfirm(null);
        }}>{confirm === "restart" ? "Clear time" : "Delete progress"}</button>
      </div>}
      {mediaType === "tv" && <SavedEpisodes tvId={id} title={title}
        onResume={(s, e) => navigate(buildWatchPath("tv", id, s, e), { state: { from } })} />}
    </article>
  );
}

const views: { key: QueueView; name: string }[] = [
  { key: "all", name: "All" }, { key: "progress", name: "In progress" }, { key: "finished", name: "Finished" },
];

export function ContinueWatchingPage() {
  const profileId = useProfileStore((s) => s.activeProfileId);
  const history = useAppStore((s) => s.continueWatching);
  const saved = useAppStore((s) => s.episodeProgress);
  const [params, setParams] = useSearchParams();
  const view = views.find((item) => item.key === params.get("view"))?.key ?? "all";
  const entries = queueFor(history, saved, view);
  const from = "/continue" + (view === "all" ? "" : "?view=" + view);

  return (
    <div className="scope-catalogue queue-page">
      <LibraryNav />
      <h1 className="catalogue-title">Continue Watching</h1>
      {!history.length ? (
        <div className="queue-empty">
          <p>No viewing history yet. Play a movie or episode to find it here.</p>
          <Link data-action="primary" to="/">Find something to play</Link>
        </div>
      ) : (
        <>
          <div className="queue-heading">
            <div className="catalogue-tabs" role="group" aria-label="Viewing status">
              {views.map(({ name, key }) => (
                <button key={key} type="button" aria-pressed={view === key}
                  onClick={() => setParams(key === "all" ? {} : { view: key }, { replace: true })}>{name}</button>
              ))}
            </div>
            <span role="status">{entries.length} {entries.length === 1 ? "title" : "titles"}</span>
          </div>
          <p className="queue-hint">Shows display the latest matching episode. If playback starts over, skip to the saved time.</p>
          {!entries.length && <div className="queue-empty">
            <p>{view === "finished" ? "No finished movies or episodes yet." : "No unfinished titles with a saved time."}</p>
            <button type="button" data-action="secondary" onClick={() => setParams({})}>Show all</button>
          </div>}
          {entries.map((entry) => <QueueEntry entry={entry} key={profileId + ":" + queueKey(entry)} from={from} />)}
        </>
      )}
    </div>
  );
}

export default ContinueWatchingPage;
