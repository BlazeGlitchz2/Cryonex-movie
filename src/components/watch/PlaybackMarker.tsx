import { Bookmark, RotateCcw, Play } from "lucide-react";
import { useId, useRef, useState } from "react";
import { formatTimeLeft, progressFraction, formatPlaybackTime, MAX_PLAYBACK_SECONDS, RESUME_MIN_SECONDS } from "../../services/watchProgress";

interface PlaybackMarkerProps {
  requested: number;
  restart: () => void;
  reload: () => void;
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

export function PlaybackMarker({ requested, restart, reload, status, saved, duration, save }: PlaybackMarkerProps) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const toggle = useRef<HTMLButtonElement>(null);
  const id = useId();
  const time = formatPlaybackTime(saved);
  const left = formatTimeLeft(saved, duration);
  const finished = status === "finished";
  const hasTime = saved >= RESUME_MIN_SECONDS && status !== "error" && !finished;
  const fraction = finished ? 1 : hasTime ? progressFraction(saved, duration) : null;
  const feedback = status === "error"
    ? "Couldn't save on this device. Check available storage."
    : finished
      ? "Saved as watched on this profile."
      : status === "manual"
        ? "Time saved. Replay from here to request a seek."
        : status === "tracking"
          ? "Auto-save on. The player reports your position."
          : requested >= RESUME_MIN_SECONDS
            ? "Resume requested. If playback starts over, skip to your saved time."
            : "Use the player’s own controls. If progress doesn’t update, save your time here.";

  function close() {
    setEditing(false);
    toggle.current?.focus();
  }

  return (
    <section className="booth-bookmark" aria-label="Watch progress">
      {fraction !== null && <div className="booth-meter" role="progressbar" aria-label="Saved progress"
        aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(fraction * 100)}>
        <span style={{ width: `${fraction * 100}%` }} />
      </div>}
      <div className="booth-saved">
        <div>
          <strong>{finished ? "Finished" : hasTime ? `Saved at ${time}` : "Watch progress"}</strong>
          {hasTime && left && <span>{left}</span>}
          <p role="status">{feedback}</p>
        </div>
        <div className="booth-marker-actions">
          {status === "manual" && <button type="button" className="booth-ctl" onClick={reload}>
            <Play size={15} aria-hidden />Replay from here
          </button>}
          {(finished || hasTime) && (
            <button type="button" className="booth-ctl" onClick={restart}
              aria-label={finished ? "Watch again" : "Restart from beginning"} title={finished ? "Watch again" : "Restart from beginning"}>
              <RotateCcw size={15} aria-hidden />{finished ? "Watch again" : "Restart"}
            </button>
          )}
          <button type="button" className="booth-ctl" ref={toggle} aria-expanded={editing} aria-controls={editing ? id + "-form" : undefined}
            onClick={() => {
              if (editing) return close();
              setValue(hasTime ? time : "");
              setError("");
              setEditing(true);
            }}>
            <Bookmark size={16} aria-hidden />{editing ? "Cancel" : "Save time"}
          </button>
        </div>
      </div>
      {editing && (
        <form id={id + "-form"}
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
              aria-describedby={error ? id + "-error" : id + "-hint"}
              onChange={(e) => { setValue(e.target.value); setError(""); }}
              placeholder="mm:ss"
              className="h-11 w-36 rounded-lg border border-rim bg-canvas px-3 text-base tabular-nums"
            />
            <button className="h-11 rounded-lg bg-accent px-5 text-sm font-bold text-canvas hover:bg-white/85" type="submit">Save</button>
          </div>
          {error && <p role="alert" id={id + "-error"} className="mt-2 text-sm text-red-300">{error}</p>}
        </form>
      )}
    </section>
  );
}
