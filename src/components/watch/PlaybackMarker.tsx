import { Bookmark } from "lucide-react";
import { useId, useRef, useState } from "react";
import { formatPlaybackTime, MAX_PLAYBACK_SECONDS, RESUME_MIN_SECONDS } from "../../services/watchProgress";

interface PlaybackMarkerProps {
  episode: string | null;
  status: "waiting" | "tracking" | "manual" | "finished" | "error";
  saved: number;
  duration: number | null;
  save: (seconds: number) => boolean;
}

function parseTime(text: string): number | null {
  const value = text.trim();
  if (!/^(?:\d{1,2}:)?\d{1,3}:[0-5]\d$/.test(value)) return null;
  const parts = value.split(":").map(Number);
  if (parts.length === 3 && parts[1] > 59) return null;
  return parts.reduce((sum, part) => sum * 60 + part, 0);
}

export function PlaybackMarker({ episode, status, saved, duration, save }: PlaybackMarkerProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const label = episode ?? "Movie";
  const time = formatPlaybackTime(saved);
  const feedback = status === "error"
    ? "Couldn't save on this device. Check available storage."
    : status === "finished"
      ? "Finished"
      : status === "manual"
        ? "Bookmark saved"
        : status === "tracking"
          ? "Player reports progress"
          : "Waiting for playback time. You can save it yourself.";

  function close() {
    setEditing(false);
    toggle.current?.focus();
  }

  return (
    <div className="mt-3 rounded-card border border-hairline bg-white/[.025] px-3.5 py-2.5 sm:px-4">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <div className="min-w-[9rem] flex-1">
          <p className="text-sm font-semibold tabular-nums">
            {label}{saved >= RESUME_MIN_SECONDS && status !== "error" && status !== "finished" && ` · Saved at ${time}`}
          </p>
          <p className="mt-1 text-xs leading-relaxed text-ink-dim" role="status">{feedback}</p>
        </div>
        <button
          ref={toggle}
          type="button"
          aria-expanded={editing}
          onClick={() => {
            if (editing) return close();
            setValue(saved >= RESUME_MIN_SECONDS ? time : "");
            setError("");
            setEditing(true);
          }}
          className="inline-flex min-h-11 items-center gap-2 rounded-ctl bg-white/10 px-3.5 text-sm font-medium transition-colors duration-250 hover:bg-white/15"
        >
          <Bookmark size={16} aria-hidden />{editing ? "Cancel" : "Save time"}
        </button>
      </div>
      {editing && (
        <form
          className="mt-3 border-t border-hairline py-3"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              close();
            }
          }}
          onSubmit={(event) => {
            event.preventDefault();
            const seconds = parseTime(value);
            if (seconds === null || seconds < RESUME_MIN_SECONDS) {
              setError(`Enter a time like 12:45 or 1:02:15, starting at ${formatPlaybackTime(RESUME_MIN_SECONDS)}.`);
            } else if (seconds > MAX_PLAYBACK_SECONDS || (duration && seconds > duration)) {
              setError(duration ? `Enter a time up to ${formatPlaybackTime(duration)}.` : "Enter a time under 12 hours.");
            } else if (!save(seconds)) {
              setError("Couldn't save this time. Check storage and try again.");
            } else close();
          }}
        >
          <label htmlFor={id} className="text-sm font-semibold">Where did you pause?</label>
          <p id={id + "-hint"} className="mt-1 text-sm leading-relaxed text-ink-dim">
            Enter the time on the player, like 12:45. This saves your place without moving the video.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <input
              autoFocus
              id={id}
              value={value}
              aria-invalid={!!error}
              aria-describedby={id + "-hint"}
              onChange={(e) => { setValue(e.target.value); setError(""); }}
              placeholder="mm:ss"
              className="h-11 w-36 rounded-lg border border-rim bg-canvas px-3 text-base tabular-nums"
            />
            <button className="h-11 rounded-lg bg-accent px-5 text-sm font-bold text-canvas hover:bg-white/85" type="submit">Save</button>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-300">{error}</p>}
        </form>
      )}
    </div>
  );
}
