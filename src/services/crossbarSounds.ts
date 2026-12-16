// An original set of short menu cues. No remote files, samples or autoplay.
import { useSyncExternalStore } from "react";

type Cue = "step" | "select" | "back";
const key = "cryonex-crossbar-key-tones";
const subscribers = new Set<() => void>();
let sessionSetting: boolean | undefined;
let context: AudioContext | undefined;
let lastTone = -Infinity;

function read() {
  if (sessionSetting !== undefined) return sessionSetting;
  try { return localStorage.getItem(key) === "on"; }
  catch { return false; }
}
function subscribe(fn: () => void) {
  subscribers.add(fn);
  return () => { subscribers.delete(fn); };
}
export function useCrossbarKeyTones() {
  return useSyncExternalStore(subscribe, read, () => false);
}
export function setCrossbarKeyTones(enabled: boolean) {
  sessionSetting = enabled;
  try { localStorage.setItem(key, enabled ? "on" : "off"); }
  catch { /* still works for this session */ }
  subscribers.forEach(fn => fn());
}

const gestures = {
  step: [735, 552, .045, .027],
  select: [662, 989, .097, .034],
  back: [515, 310, .083, .027],
} as const;
export function playCrossbarTone(cue: Cue) {
  if (!read() || typeof AudioContext !== "function" || document.hidden) return;
  try {
    context ??= new AudioContext();
    const audio = context;
    const play = () => {
      if (audio.state !== "running" || !read()) return;
      const time = audio.currentTime;
      if (time - lastTone < .031) return;
      lastTone = time;
      const [high, low, length, peak] = gestures[cue];
      const amp = audio.createGain();
      amp.gain.setValueAtTime(.0001, time);
      amp.gain.exponentialRampToValueAtTime(peak, time + .007);
      amp.gain.exponentialRampToValueAtTime(.0001, time + length);
      amp.connect(audio.destination);
      const note = audio.createOscillator();
      note.type = cue === "step" ? "triangle" : "sine";
      note.frequency.setValueAtTime(high, time);
      note.frequency.exponentialRampToValueAtTime(low, time + length * .64);
      note.connect(amp);
      note.onended = () => { note.disconnect(); amp.disconnect(); };
      note.start(time);
      note.stop(time + length + .004);
    };
    if (audio.state === "suspended") void audio.resume().then(play).catch(() => {});
    else play();
  } catch {
    // Audio unsupported or blocked. Navigation remains fully functional.
  }
}
