import { playCrossbarTone, setCrossbarKeyTones, useCrossbarKeyTones } from "../../services/crossbarSounds";
import { Check, ChevronRight, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, type ReactNode } from "react";
import { useAppStore } from "../../store/useAppStore";
import { DEFAULT_CINEMA, PALETTES, UI_STYLES, type Cinema, type UIStyle } from "../../store/cinema";
import { brandFavicon } from "../shell/brandIdentity";
import { WallpaperControls } from "./WallpaperControls";
import { ChoiceGroup } from "../shared/ChoiceGroup";
import { Switch } from "../settings/Switch";
import { useProfileStore, profileInitial, profileTileBackground, profileInitialInk } from "../../store/useProfileStore";

export function ProfileHeader() {
  const profile = useProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const manage = useProfileStore((s) => s.setManageOpen);
  if (!profile) return null;
  return <header className="studio-heading">
    <h1>Your cinema</h1>
    <button type="button" onClick={() => manage(true)} aria-label={"Manage profiles, watching as " + profile.name}>
      <span aria-hidden style={{ background: profileTileBackground(profile.color), color: profileInitialInk(profile.color) }}>
        {profileInitial(profile.name)}
      </span>
      <strong>{profile.name}</strong>
      <ChevronRight size={18} aria-hidden />
    </button>
  </header>;
}

function Screening({ cinema }: { cinema: Cinema }) {
  const tone = PALETTES.find((p) => p.id === cinema.tone);
  return <figure className="studio-proof">
    <div className="studio-frame" aria-hidden>
      <svg viewBox="0 0 540 346" fill="none" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="cx-sky" x2="0" y2="1">
            <stop stopColor="var(--scope-night)" />
            <stop offset=".58" stopColor="var(--cx-horizon)" />
            <stop offset="1" stopColor="var(--scope-ice)" />
          </linearGradient>
          <radialGradient id="cx-dawn">
            <stop stopColor="var(--scope-ice)" />
            <stop offset="1" stopColor="var(--scope-ice)" stopOpacity="0" />
          </radialGradient>
        </defs>
        <path fill="url(#cx-sky)" d="M0 0H540V346H0z" />
        <ellipse fill="url(#cx-dawn)" cx="375" cy="190" rx="215" ry="178" />
        <circle cx="374" cy="174" r="73" fill="var(--scope-ice)" />
        <path fill="#fff" opacity=".36" d="M255 128l90-1-30 2-14 2-70 1 43-2zm86 23 96-6 42 4 25-1 34 6-109-2-60 2zM26 104l121-7 82 4-38 1 117 2-74 3-137-5z"/>
        <path fill="var(--cx-horizon)" d="m0 169 78-14 27 6 26-4 70 13 40-12 33 25 33 5 18-9 33 8 17-2 19 5 84-42 70-7v95H0Z" />
        <path fill="var(--scope-night)" opacity=".55" d="m0 169 99-7 99 29 35-3 39 12 40-8 21 5 66 5 39-20 43-5 59-28v93H0z"/>
        <path fill="var(--scope-night)" d="M0 139l54 7 11 8 42 2 4 7 31 10 68 20 31 12 23-1 33 10 63 2 54-7 55-32 16-2 55-23v79H0z"/>
        <path fill="var(--cx-horizon)" d="M0 219h540v127H0z"/>
        <path fill="var(--scope-ice)" opacity=".72" d="m318 219 110 1-33 3-26 1 50 2-63 1 68 1-32 2 25 2-78 2 66 2-21 1 53 1-112 3 72 2-25 3 37 1-24 2 61 1-156 4 98 1-44 5 64 1-35 1 35 2-91 3 113 2-70 1 28 5-61 1 59 2-31 6 71 2-171 1 86-4-39-4 44-2-78-3 61-4-72-1 52-2-75-2 93-3-75-2 55-3-56-1 52-4-39-4 36-1-32-2 25-3-43-1 29-3-12-1 41-3-59-1 49-3-34-2 17-1-52-2 63-3Z"/>
        <path fill="var(--scope-night)" d="M0 191l95 9 22 13 91 10 30 7 33 2 14-3 54 8-49 4-56 2-44 14-49 15 71 3 16 7 60 2 72 10 62-5 35-22 39-9 13-24 31-14v126H0z"/>
        <g fill="var(--scope-night)">
          <path d="M288 230l3-20-2 8-3 1 1-12 4-6h7l4 8 2 10-3-1-3-9 2 22h-4l-2-13-2 12Z" />
          <circle cx="294" cy="198" r="4" />
          <path d="m469 196 13-13-7 1 11-17h-5l10-21-4 1 7-27 7 26-4-1 9 23-6-2 11 18-7-2 14 15z" />
          <path d="M492 180h5v35h-5z"/>
        </g>
      </svg>
      <div><span>Color preview</span><strong>{tone?.label}</strong></div>
    </div>
    <figcaption>
      <span>{cinema.home === "library" ? "Library first" : "Spotlight first"}</span>
      <span>{cinema.layout === "scenes" ? "Scenes" : "Posters"}</span>
      <span>{cinema.width === "auto" ? "Auto width" : cinema.width === "wide" ? "Wide" : "With guide"}</span>
    </figcaption>
  </figure>;
}

function Control({ title, hint, children }: { title: string; hint: string; children: ReactNode }) {
  return <div className="studio-control">
    <div><h3>{title}</h3><p>{hint}</p></div>{children}
  </div>;
}

export function PersonalCinema() {
  const keyTones = useCrossbarKeyTones();
  const c = useAppStore((s) => s.cinema);
  const set = useAppStore((s) => s.setCinema);
  const profile = useProfileStore((s) => s.activeProfileId);
  const [draft, setDraft] = useState<{ saved: UIStyle; chosen: UIStyle; profile: string | null }>();
  const draftStyle = draft?.saved === c.uiStyle && draft.profile === profile ? draft.chosen : c.uiStyle;
  const selected = UI_STYLES.find((style) => style.id === draftStyle) ?? UI_STYLES[0];
  const isDefault = Object.entries(DEFAULT_CINEMA).every(([key, value]) => c[key as keyof Cinema] === value);
  return <div className="studio-columns">
    <aside>
      <Screening cinema={c} />
      <div className="studio-links">
        <Link to="/" data-action="secondary">View Home<ChevronRight size={16} aria-hidden /></Link>
        <button type="button" data-action="quiet" disabled={isDefault} onClick={() => set(DEFAULT_CINEMA)}>
          <RotateCcw size={15} aria-hidden />Reset preferences
        </button>
      </div>
    </aside>
    <div className="studio-controls">
      <section>
        <h2>Interface style</h2>
        <p>Compare full-site designs, logos, and colours. Preview any look before applying it. Your library and the Anime catalogue stay the same.</p>
        <div className="studio-look-demo">
          <span className="studio-style-preview studio-preview-large" data-preview={selected.id} aria-hidden="true"><i /><i /><i /><i /></span>
          <div>
            <p className="studio-look-status">{selected.id === c.uiStyle ? "Current layout" : "Not applied"}</p>
            <h3 className="cx-look-name"><img src={brandFavicon(selected.id)} alt="" width={28} height={26} />{selected.label}</h3>
            <p>{selected.hint}</p>
            <div className="studio-preview-actions">
              <Link data-action="secondary" to={"/?uiPreview=" + selected.id}>Live preview <ChevronRight size={16} aria-hidden /></Link>
              <button type="button" data-action="primary" disabled={selected.id === c.uiStyle}
                onClick={() => set({ uiStyle: selected.id })}>Apply style</button>
            </div>
          </div>
        </div>
        <fieldset className="studio-style-list">
          <legend className="sr-only">Interface style</legend>
          {UI_STYLES.map((style) => <label key={style.id} className="studio-style-option">
            <input type="radio" name="cinema-ui-style" value={style.id}
              checked={style.id === draftStyle} onChange={() => setDraft({ saved: c.uiStyle, chosen: style.id, profile })} />
            <span className="studio-style-preview" data-preview={style.id} aria-hidden="true">
              <i /><i /><i /><i />
            </span>
            <strong>{style.label}{style.id === c.uiStyle && <small className="studio-style-current" aria-hidden>Current</small>}</strong>
            <span>{style.hint}</span>
          </label>)}
        </fieldset>
        {(c.uiStyle === "crossbar" || draftStyle === "crossbar") &&
          <Control title="Crossbar key tones" hint="Play quiet move, confirm and back sounds on this device.">
            <Switch label="Crossbar key tones" checked={keyTones} onToggle={() => {
              setCrossbarKeyTones(!keyTones);
              if (!keyTones) playCrossbarTone("select");
            }} />
          </Control>}
      </section>
      <section>
        <h2>Color grade</h2>
        <p>Changes apply to this profile as you go. Your video stays untouched.</p>
        <div className="studio-swatches" role="group" aria-label="Color grade">
          {PALETTES.map((p) => <button data-tone={p.id} type="button" key={p.id}
            aria-pressed={p.id === c.tone} onClick={() => set({ tone: p.id })}>
            <span>{p.id === c.tone && <Check size={18} aria-hidden />}</span>{p.label}
          </button>)}
        </div>
      </section>
      <WallpaperControls />
      <section>
        <h2>Browsing</h2>
        <Control title="First on Home" hint="Put your list and progress above recommendations.">
          <ChoiceGroup label="First on Home" options={[
            { id: "spotlight", label: "Spotlight" }, { id: "library", label: "Library" },
          ]} value={c.home} onChange={(home) => set({ home })} />
        </Control>
        <Control title="Catalogue artwork" hint="Scenes forces a widescreen grid. Posters uses the selected theme’s default unless you choose Poster view on a page.">
          <ChoiceGroup label="Catalogue artwork" options={[
            { id: "posters", label: "Posters" }, { id: "scenes", label: "Scenes" },
          ]} value={c.layout} onChange={(layout) => set({ layout })} />
        </Control>
        <Control title="Compact grid" hint="Fit more titles in each row.">
          <Switch label="Compact grid" checked={c.compact} onToggle={() => set({ compact: !c.compact })} />
        </Control>
        <Control title="Resume dock" hint="Keep your last title handy while browsing.">
          <Switch label="Resume dock" checked={c.dock} onToggle={() => set({ dock: !c.dock })} />
        </Control>
        <Control title="Reduce motion" hint="Stop moving backdrops and poster zoom.">
          <Switch label="Reduce motion" checked={c.still} onToggle={() => set({ still: !c.still })} />
        </Control>
      </section>
      <section>
        <h2>Theater</h2>
        <Control title="Desktop player" hint="Auto expands on playback. Guide keeps details beside the picture.">
          <ChoiceGroup label="Desktop player" options={[
            { id: "auto", label: "Auto" }, { id: "guide", label: "Guide" }, { id: "wide", label: "Wide" },
          ]} value={c.width} onChange={(width) => set({ width })} />
        </Control>
        <Control title="Start with lights down" hint="Darken the room when you open the theater.">
          <Switch label="Start with lights down" checked={c.dim} onToggle={() => set({ dim: !c.dim })} />
        </Control>
      </section>
    </div>
  </div>;
}
