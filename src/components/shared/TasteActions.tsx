import { ThumbsUp, ThumbsDown } from "lucide-react";
import { sameTitle, type Taste } from "../../store/taste";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import type { MediaItem } from "../../types/media";

export function TasteActions({ item, onRate, compact }: {
  item: MediaItem;
  compact?: boolean;
  onRate?: (item: MediaItem, vote: keyof Taste) => void;
}) {
  const taste = useAppStore((s) => s.taste);
  const setTaste = useAppStore((s) => s.setTaste);
  const toast = useToastStore((s) => s.pushToast);
  function rate(vote: keyof Taste, selected: boolean) {
    try {
      setTaste(item, selected ? null : vote);
      if (onRate && !selected) onRate(item, vote);
      else toast({ title: selected ? "Preference removed" : vote === "liked"
        ? "Liked for future picks" : "Hidden from suggestions" });
    } catch {
      toast({ title: "Couldn’t save this preference. Check device storage." });
    }
  }
  return (
    <div role="group" aria-label={"Recommendations for " + item.title}
      className="taste-actions flex flex-wrap items-center gap-2">
      {(["liked", "hidden"] as const).map((vote) => {
        const positive = vote === "liked";
        const Icon = positive ? ThumbsUp : ThumbsDown;
        const selected = taste[vote].some((t) => sameTitle(t, item));
        const title = positive ? "More like " + item.title : "Hide " + item.title + " from suggestions";
        return <button type="button" data-action={compact ? "icon" : "choice"} data-vote={vote} key={vote}
          aria-pressed={selected} aria-label={title} title={selected ? "Undo" : title}
          onClick={() => rate(vote, selected)}>
          <Icon size={16} aria-hidden fill={selected ? "currentColor" : "none"} />
          {!compact && (selected ? (positive ? "Liked" : "Hidden") : (positive ? "More like this" : "Not for me"))}
        </button>;
      })}
    </div>
  );
}
