import { useEffect, useState } from "react";
import {
  HOME_BACKDROP_PRESETS, WALLPAPER_KEY, useAppearanceStore, type HomeWallpaper,
} from "../../store/useAppearanceStore";
import { clearWallpaperBlob, describeLocalWallpaper, writeLocalWallpaper } from "../../services/wallpaperStore";
import "./wallpaper-controls.css";

const choices = [
  ["design", "Style default"], ["off", "No wallpaper"], ["preset", "Colour preset"],
  ["gradient", "Custom gradient"], ["upload", "Photo, GIF or video"],
] as const;

export function WallpaperControls() {
  const wallpaper = useAppearanceStore((s) => s.homeWallpaper);
  const update = useAppearanceStore((s) => s.setHomeWallpaper);
  const [kind, setKind] = useState(() => describeLocalWallpaper(WALLPAPER_KEY));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);
  useEffect(() => {
    const refresh = (event: StorageEvent) => {
      if (event.key === null || event.key === WALLPAPER_KEY) setKind(describeLocalWallpaper(WALLPAPER_KEY));
    };
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, []);
  async function upload(file: File | undefined) {
    if (!file || busy) return;
    setBusy(true);
    setError(false);
    setMessage("Checking the file…");
    try {
      const next = await writeLocalWallpaper(file, WALLPAPER_KEY);
      setKind(next);
      update({ mode: "upload" });
      setMessage("Wallpaper saved on this device.");
    } catch (err) {
      setError(true);
      setMessage(err instanceof Error ? err.message : "Could not save your wallpaper.");
    } finally { setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    setError(false);
    try {
      await clearWallpaperBlob();
      localStorage.removeItem(WALLPAPER_KEY);
      setKind(null);
      window.dispatchEvent(new StorageEvent("storage", { key: WALLPAPER_KEY }));
      setMessage("Saved wallpaper removed from this device.");
    } catch {
      setError(true);
      setMessage("Could not remove the saved file.");
    } finally { setBusy(false); }
  }

  const preset = HOME_BACKDROP_PRESETS.find(({ id }) => id === wallpaper.preset) ?? HOME_BACKDROP_PRESETS[0];
  const colors = wallpaper.mode === "preset" ? preset : wallpaper;
  return <section className="cx-wall-controls" aria-labelledby="cx-wall-heading">
    <h3 id="cx-wall-heading">Home background</h3>
    <p>Changes stay on this device. They never change the film artwork or player.</p>
    <label>Background type
      <select value={wallpaper.mode} disabled={busy} onChange={(e) => { setMessage(""); update({ mode: e.target.value as HomeWallpaper["mode"] }); }}>
        {choices.map(([id, label]) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>
    {wallpaper.mode === "preset" && <label>Colour preset
      <select value={wallpaper.preset} onChange={(e) => update({ preset: e.target.value as HomeWallpaper["preset"] })}>
      {HOME_BACKDROP_PRESETS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
    </label>}
    {wallpaper.mode === "gradient" && <div className="cx-wall-colours">
      <label>Start colour<input type="color" value={wallpaper.start} onChange={(e) => update({ start: e.target.value })} /></label>
      <label>End colour<input type="color" value={wallpaper.end} onChange={(e) => update({ end: e.target.value })} /></label>
      <label>Angle · {wallpaper.angle}°<input type="range" min="0" max="360" value={wallpaper.angle}
        onChange={(e) => update({ angle: Number(e.target.value) })} /></label>
    </div>}
    {(wallpaper.mode === "preset" || wallpaper.mode === "gradient") && <div className="cx-wall-gradient-preview"
      aria-label="Background colour preview" role="img"
      style={{ backgroundImage: `linear-gradient(rgb(5 8 15 / ${Math.max(0.18, wallpaper.shade / 100)}),rgb(5 8 15 / ${Math.max(0.18, wallpaper.shade / 100)})),linear-gradient(${wallpaper.angle}deg,${colors.start},${colors.end})` }} />}
    {wallpaper.mode === "upload" && <div className="cx-wall-file">
      <p>{kind ? "Saved on this device: " + (kind === "gif" ? "GIF" : kind) : "No wallpaper file saved yet."}</p>
      <label>Choose a background file
        <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif,video/mp4,video/webm,video/quicktime,video/ogg" disabled={busy}
          onChange={(e) => { const file = e.currentTarget.files?.[0]; e.currentTarget.value = ""; void upload(file); }} />
      </label>
      <p>Max 40 MB. GIFs and videos use a still colour with reduced motion on.</p>
      {kind && <button type="button" data-action="secondary" disabled={busy} onClick={() => void remove()}>Remove saved wallpaper</button>}
    </div>}
    {["preset", "gradient", "upload"].includes(wallpaper.mode) &&
      <label>Dim background · {wallpaper.shade}%
        <input type="range" min="0" max="80" value={wallpaper.shade} onChange={(e) => update({ shade: Number(e.target.value) })} />
      </label>}
    {message && <p role={error ? "alert" : "status"}>{message}</p>}
  </section>;
}
