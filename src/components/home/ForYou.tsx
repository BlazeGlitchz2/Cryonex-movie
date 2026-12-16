import { SlidersHorizontal, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { useRef, useState } from "react";
import { useRecommendations } from "../../services/useRecommendations";
import { sameTitle, type Taste } from "../../store/taste";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import type { MediaItem } from "../../types/media";
import { ChoiceGroup } from "../shared/ChoiceGroup";
import { SceneRail } from "../shared/SceneRail";
import { titleKey } from "./tonight";
import "./for-you.css";

const formats = [{ id: "all", label: "All" }, { id: "movie", label: "Movies" }, { id: "tv", label: "Series" }] as const;
type Format = typeof formats[number]["id"];
type Vote = { item: MediaItem; vote: keyof Taste };

export function ForYou() {
  const [format, setFormat] = useState<Format>("all");
  const [tuning, setTuning] = useState(false);
  const [recent, setRecent] = useState<Vote>();
  const taste = useAppStore((s) => s.taste);
  const setTaste = useAppStore((s) => s.setTaste);
  const toast = useToastStore((s) => s.pushToast);
  const tune = useRef<HTMLButtonElement>(null);
  const undo = useRef<HTMLButtonElement>(null);
  const { picks, isLoading, hasSignals, error, retry } = useRecommendations({
    ...taste, limit: 12, mediaType: format === "all" ? undefined : format,
  });
  const canUndo = recent && taste[recent.vote].some((item) => sameTitle(item, recent.item));

  function rated(item: MediaItem, vote: keyof Taste) {
    setRecent({ item, vote });
    requestAnimationFrame(() => undo.current?.focus({ preventScroll: true }));
  }
  function remove(item: MediaItem) {
    try {
      setTaste(item, null);
      if (recent && sameTitle(item, recent.item)) setRecent(undefined);
      tune.current?.focus({ preventScroll: true });
    } catch {
      toast({ title: "Couldn’t save this preference. Check device storage." });
    }
  }

  const intro = <>
    {tuning && <div className="pick-tuning" id="pick-settings">
      <p>We use TMDB recommendations, directors and shared genres from titles you like, watch or save. Hidden titles stay out of suggestions, not search or your library.
        These choices stay on this device for this profile.</p>
      {(["liked", "hidden"] as const).map((vote) => {
        const Icon = vote === "liked" ? ThumbsUp : ThumbsDown;
        const label = vote === "liked" ? "Liked" : "Hidden";
        return <div key={vote} role="group" aria-label={label}>
          <b><Icon size={16} aria-hidden />{label} ({taste[vote].length})</b>
          {taste[vote].length > 0 && <div className="pick-titles">
            {taste[vote].map((item) => <button type="button" data-action="choice" key={titleKey(item)}
              onClick={() => remove(item)}
              aria-label={"Remove " + item.title + " from " + label}>
              <span>{item.title} · {item.mediaType === "movie" ? "Movie" : "Series"} {item.releaseYear}</span>
              <X size={16} aria-hidden />
            </button>)}
          </div>}
        </div>;
      })}
    </div>}
    <div className="pick-hint" role="status">
      {canUndo ? <>
        <span>{recent.vote === "liked" ? "Liked" : "Hidden from suggestions:"} <strong>{recent.item.title}</strong></span>
        <button type="button" data-action="quiet" ref={undo} onClick={() => remove(recent.item)}>Undo</button>
      </> : !tuning && !isLoading && picks.length > 0 &&
        <span>{picks.some((p) => p.personalized)
          ? "Like or hide a title to fine-tune your picks."
          : hasSignals ? "No close matches yet. Showing TMDB picks instead."
          : "Popular picks to start. Like a title to personalize this row."}</span>}
    </div>
  </>;
  return (
    <div className="for-you">
      <SceneRail resetKey={format} title="For you" items={picks.map((p) => p.item)} loading={isLoading}
        error={error ? "Your picks couldn’t load." : null} onRetry={retry} intro={intro}
        empty={<p role="status" className="py-4 text-sm text-ink-dim">
          No new picks here. Try another format or review your hidden titles.
        </p>}
        feedback={(i) => ({ reason: picks[i].reason, onRate: rated })}>
        <ChoiceGroup label="Recommendation format" value={format} options={formats} onChange={setFormat} />
        <button type="button" ref={tune} className="pick-toggle" data-action="quiet"
          aria-expanded={tuning} aria-controls={tuning ? "pick-settings" : undefined}
          aria-label="Tune picks" onClick={() => setTuning(!tuning)}>
          <SlidersHorizontal size={17} aria-hidden /><span>Tune picks</span>
        </button>
      </SceneRail>
    </div>
  );
}
