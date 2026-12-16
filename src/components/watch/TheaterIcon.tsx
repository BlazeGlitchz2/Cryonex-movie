import { useId } from "react";
import {
  ArrowLeft, Bookmark, Check, ChevronDown, ChevronLeft, ChevronRight, Maximize,
  Minimize, Moon, PanelRightClose, PanelRightOpen, Pause, Play, Plus, RefreshCw,
  RotateCcw, RotateCw, Search, Settings2, SkipBack, SkipForward, Sun, UsersRound,
  Volume2, VolumeX,
} from "lucide-react";
import { useSiteStyle } from "../shell/siteStyleContext";

// Original 24-unit silhouettes. Keep the conventional transport shapes and
// give them a dark enamel edge and a reflected light band in the hardware skin.
const controls = {
  back: [ArrowLeft, "M2 12 12 2v6h10v8H12v6Z"],
  add: [Plus, "M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"],
  saved: [Check, "M2 13 6 9l4 4 8-10 4 4-12 14Z"],
  search: [Search, "M10 1.5a8.5 8.5 0 1 0 4 16L19 23l4-4-5.5-5a8.5 8.5 0 0 0-7.5-12.5Zm0 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z"],
  settings: [Settings2, "M2 5h4V3h5v2h11v4H11v2H6V9H2ZM2 15h11v-2h5v2h4v4h-4v2h-5v-2H2Z"],
  previous: [SkipBack, "M2.5 4h4v16h-4ZM7 12l14-9v18Z"],
  next: [SkipForward, "M17.5 4h4v16h-4ZM17 12 3 3v18Z"],
  play: [Play, "M4.5 2.5 22 12 4.5 21.5Z"],
  pause: [Pause, "M4 3h6v18H4Zm10 0h6v18h-6Z"],
  rewind: [RotateCcw, "M2 1v8h8L7.2 6.2a7.5 7.5 0 1 1-2.3 8L2 15a10.5 10.5 0 1 0 3-11Z"],
  forward: [RotateCw, "M22 1v8h-8l2.8-2.8a7.5 7.5 0 1 0 2.3 8l2.9.8a10.5 10.5 0 1 1-3-11Z"],
  mute: [Volume2, "M1 8h5l6-5v18l-6-5H1Zm14-1q5 5 0 10l-2-2q3-3 0-6Zm4-4q8 9 0 18l-2-2q6-7 0-14Z"],
  unmute: [VolumeX, "M1 8h5l6-5v18l-6-5H1Zm14-1 3.5 3L22 7l1.5 2-3 3 3 3-1.5 2-3.5-3-3.5 3-1.5-2 3-3-3-3Z"],
  reload: [RefreshCw, "M22 1v10H12l3.5-3.5a6 6 0 1 0 2 7H22A10 10 0 1 1 18.4 4.6Z"],
  dim: [Moon, "M15 2a10.2 10.2 0 1 0 7 14A10 10 0 0 1 15 2Z"],
  restore: [Sun, "M12 1l2.4 4.9L20 4l-1.8 5.5L23 12l-4.8 2.5L20 20l-5.6-1.9L12 23l-2.4-4.9L4 20l1.8-5.5L1 12l4.8-2.5L4 4l5.6 1.9Zm0 7a4 4 0 1 0 0 8 4 4 0 1 0 0-8Z"],
  wide: [PanelRightClose, "M1 5h22v14H1Zm3 3v8h16V8Z"],
  narrow: [PanelRightOpen, "M1 4h22v16H1Zm3 3v10h9V7Zm12 0v10h4V7Z"],
  expand: [Maximize, "M1 2h9v3H5v5H1Zm22 0h-9v3h5v5h4ZM1 22h9v-3H5v-5H1Zm22 0h-9v-3h5v-5h4Z"],
  collapse: [Minimize, "M10 10H1V7h5V2h4Zm4 0h9V7h-5V2h-4ZM10 14H1v3h5v5h4Zm4 0h9v3h-5v5h-4Z"],
  bookmark: [Bookmark, "M5 2h14v20l-7-5-7 5Z"],
  party: [UsersRound, "M8 3a4 4 0 1 0 0 8 4 4 0 1 0 0-8ZM1 21v-2a7 6 0 1 1 14 0v2Zm14-16a3 3 0 1 1 0 6 6 6 0 0 0 0-6Zm0 8q8-1 8 8h-5q0-6-3-8Z"],
  down: [ChevronDown, "M2 7h20L12 18Z"],
  left: [ChevronLeft, "M17 2v20L6 12Z"],
  right: [ChevronRight, "M7 2v20l11-10Z"],
} as const;

type Command = keyof typeof controls;

export function TheaterIcon({ command, size = 19, solid }: {
  command: Command; size?: number; solid?: boolean;
}) {
  const style = useSiteStyle();
  const id = useId();
  const [Icon, d] = controls[command];
  if (style !== "y2k") {
    return <Icon size={size} aria-hidden fill={solid ? "currentColor" : undefined} />;
  }

  return (
    <svg className="deck-glyph" width={size + 2} height={size + 2} viewBox="0 0 24 24"
      data-command={command} focusable="false" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0%" y1="0%" x2="5%" y2="100%">
          <stop stopColor="#f7ffff" />
          <stop offset=".42" stopColor="#98ffff" />
          <stop offset=".52" stopColor="#36b2dc" />
          <stop offset=".9" stopColor="#0a639f" />
          <stop offset="1" stopColor="#9edcff" />
        </linearGradient>
      </defs>
      <path d={d} fill={`url(#${id})`} fillRule="evenodd" stroke="#05213d" strokeWidth="1.2" strokeLinejoin="round" />
    </svg>
  );
}
