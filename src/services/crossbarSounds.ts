// An original set of short menu cues. No remote files, samples or autoplay.
import { useSyncExternalStore } from "react";

type Cue = "step" | "select" | "back";
const key = "cryonex-crossbar-key-tones";
const subscribers = new Set<() => void>();
let sessionSetting: boolean | undefined;
let context: AudioContext | undefined;
let lastTone = -Infinity;
let clickBuffer: AudioBuffer | undefined;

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
  step: [870, 555, .043, .022],
  select: [710, 1060, .083, .035],
  back: [540, 355, .072, .027],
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
      amp.gain.exponentialRampToValueAtTime(peak, time + (cue === "step" ? .003 : .006));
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
      if (cue === "step") {
        // A tiny frosted-button transient above the short pitched body.
        if (!clickBuffer) {
          clickBuffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .016), audio.sampleRate);
          const wave = clickBuffer.getChannelData(0);
          let seed = 51781;
          for (let i = 0; i < wave.length; i++) {
            seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
            wave[i] = (seed / 2147483648 - 1) * Math.exp(-7 * i / wave.length);
          }
        }
        const click = audio.createBufferSource();
        click.buffer = clickBuffer;
        const soft = audio.createBiquadFilter();
        soft.type = "bandpass"; soft.frequency.value = 2050; soft.Q.value = .75;
        const level = audio.createGain();
        level.gain.value = .022;
        click.connect(soft).connect(level).connect(audio.destination);
        click.onended = () => { click.disconnect(); soft.disconnect(); level.disconnect(); };
        click.start(time);
      }
    };
    if (audio.state === "suspended") void audio.resume().then(play).catch(() => {});
    else play();
  } catch {
    // Audio unsupported or blocked. Navigation remains fully functional.
  }
}
