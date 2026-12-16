import { Check, Info, Play, Plus, type LucideIcon } from "lucide-react";
import { MediaGlyph } from "../shell/MediaGlyph";
import { useSiteStyle } from "../shell/siteStyleContext";

type Action = "play" | "details" | "save" | "saved";
const defaults: Record<Action, LucideIcon> = { play: Play, details: Info, save: Plus, saved: Check };

export function FilmActionIcon({ action, size, className }: {
  action: Action; size: number; className?: string;
}) {
  const style = useSiteStyle();
  const Icon = defaults[action];
  return style === "y2k"
    ? <MediaGlyph name={action} size={size} className={className} />
    : <Icon size={size} className={className} fill={action === "play" ? "currentColor" : undefined} aria-hidden="true" />;
}
