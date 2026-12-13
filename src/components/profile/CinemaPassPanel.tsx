import { useRef, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, Copy, Download, Eye, EyeOff, FileUp, LockKeyhole } from "lucide-react";
import { Link } from "react-router-dom";
import { useToastStore } from "../../store/useToastStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useAppStore } from "../../store/useAppStore";
import { ChoiceGroup } from "../shared/ChoiceGroup";
import { acceptPass, MAX_CODE, openPass, sealPass, snapshot, type CinemaPass } from "../../services/cinemaPass";
import { formatPlaybackTime } from "../../services/watchProgress";
import "./pass.css";

function CodeField({ code, update, creating }: {
  code: string;
  update: (code: string) => void;
  creating: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <div className="pass-title">
        <label htmlFor="pass-code">{creating ? "Choose a private code" : "Private code"}</label>
        {creating && <button type="button" data-action="quiet" onClick={() => {
          const bytes = crypto.getRandomValues(new Uint8Array(16));
          update(Array.from(bytes, (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("").match(/.{4}/g)!.join("-"));
          setVisible(true);
        }}>Generate code</button>}
      </div>
      <div className="pass-input">
        <input id="pass-code" type={visible ? "text" : "password"} autoComplete="off" autoCorrect="off"
          autoCapitalize="none" spellCheck={false} value={code} onChange={(e) => update(e.target.value)}
          minLength={12} maxLength={128} required aria-describedby="pass-hint"
          placeholder={creating ? "At least 12 characters" : "The code from your other device"} />
        <button type="button" data-action="quiet" aria-label={visible ? "Hide code" : "Show code"}
          onClick={() => setVisible(!visible)}>
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      <p id="pass-hint">{creating
        ? "Save this code separately. Use unique words, not your account password. There’s no recovery."
        : "You need both the encrypted pass and its original code."}</p>
    </div>
  );
}

function ExportForm() {
  const [code, setCode] = useState("");
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  const push = useToastStore((s) => s.pushToast);
  const saved = useAppStore((s) => s.watchlist.length);
  const watched = useAppStore((s) => s.continueWatching.length);
  const current = useProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const sealed = await sealPass(snapshot(), code);
      setPass(sealed);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t create a pass in this browser.");
    } finally { setBusy(false); }
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pass);
      push({ title: "Encrypted pass copied", tone: "success" });
    } catch {
      box.current?.focus();
      box.current?.select();
      setError("Copy the selected text manually or save the file instead.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([pass], { type: "text/plain" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "Cryonex-" + new Date().toISOString().slice(0, 10) + ".txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  return (
    <form onSubmit={submit} className="pass-form">
      {!pass ? <>
        <div>
          <h3>Take {current?.name} with you</h3>
          <p>My List ({saved}), viewing history ({watched}), episode bookmarks and cinema preferences.
            Sources, searches, videos and wallpapers stay here.</p>
        </div>
        <CodeField creating code={code} update={setCode} />
        <div className="pass-actions">
          <button type="submit" data-action="primary" disabled={busy || code.trim().length < 12}>
            <LockKeyhole size={17} aria-hidden /> {busy ? "Encrypting…" : "Create pass"}
          </button>
        </div>
      </> : <>
        <div>
          <h3 role="status">Your pass is ready</h3>
          <p>Copy the pass or save the file. On your other device choose <strong>Import pass</strong>,
            then enter your private code. This is a snapshot, not automatic sync.</p>
        </div>
        <label>Encrypted pass<textarea ref={box} readOnly value={pass}
          onFocus={(e) => e.currentTarget.select()} spellCheck={false} /></label>
        <div className="pass-actions">
          <button type="button" data-action="primary" onClick={copy}><Copy size={17} aria-hidden />Copy pass</button>
          <button type="button" data-action="secondary" onClick={download}><Download size={17} aria-hidden />Save file</button>
          <button type="button" data-action="quiet" onClick={() => {
            setCode(""); setPass(""); setError("");
          }}>Done</button>
        </div>
        <details><summary>Check my private code</summary>
          <code>{code}</code><p>Keep the code separate from the file. Leaving this screen clears it.</p>
        </details>
      </>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

function Preview({ pass, gate, cancel }: {
  pass: CinemaPass; gate: boolean; cancel: () => void;
}) {
  const [merge, setMerge] = useState(false);
  const [copyPrefs, setCopyPrefs] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const push = useToastStore((s) => s.pushToast);
  const target = useProfileStore((s) => s.profiles.find((p) => p.id === s.activeProfileId));
  const recent = pass.continueWatching[0];
  const submit = () => {
    try {
      const id = acceptPass(pass, merge && target ? target.id : null, copyPrefs);
      const name = useProfileStore.getState().profiles.find((p) => p.id === id)?.name;
      push({ title: merge ? "Merged into " + name : "Imported " + name, tone: "success" });
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t complete import. Your original pass still works.");
    }
  };
  if (done) return <div className="pass-form">
    <h3 role="status">Import complete</h3>
    <div className="pass-actions">
      <Link to="/my-list" data-action="primary">Open My List</Link>
      <Link to="/continue" data-action="secondary">Continue Watching</Link>
    </div>
  </div>;
  return (
    <div className="pass-form">
      <div>
        <h3 role="status">Review {pass.profile.name}</h3>
        <p>Created {new Date(pass.created).toLocaleString()}</p>
        <ul className="pass-counts">
          <li><strong>{pass.watchlist.length}</strong> My List</li>
          <li><strong>{pass.continueWatching.length}</strong> History</li>
          <li><strong>{Object.keys(pass.episodeProgress).length}</strong> Playback records</li>
        </ul>
        {recent && <p>Last watched: <strong>{recent.title}</strong>
          {recent.mediaType === "tv" && " · S" + recent.season + " E" + recent.episode}
          {" · " + (recent.finished ? "Finished" : formatPlaybackTime(recent.positionSeconds))}</p>}
      </div>
      {!gate && target && <ChoiceGroup label="Import to" options={[
        { id: "new", label: "New profile" }, { id: "merge", label: "Merge here" },
      ]} value={merge ? "merge" : "new"} onChange={(value) => { setMerge(value === "merge"); setError(""); }} />}
      {merge && target ? <div>
        <p>Merge into <strong>{target.name}</strong>. Keep all titles and the newest time for each episode.
          This can update older bookmarks. Your name and sources won’t change.</p>
        <label className="pass-check"><input type="checkbox" checked={copyPrefs}
          onChange={(e) => setCopyPrefs(e.target.checked)} /> Replace my cinema preferences too</label>
      </div> : <p>Create a separate profile with these preferences. No profiles will be overwritten.</p>}
      {error && <p role="alert">{error}</p>}
      <div className="pass-actions">
        <button type="button" data-action="primary" onClick={submit}>
          {merge ? "Confirm merge" : "Import as new profile"}<ArrowRight size={17} aria-hidden />
        </button>
        <button type="button" data-action="quiet" onClick={cancel}>Cancel</button>
      </div>
    </div>
  );
}

function ImportForm({ gate }: { gate: boolean }) {
  const [code, setCode] = useState("");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<CinemaPass | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      setPreview(await openPass(body, code));
      setCode(""); setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "This pass couldn’t be read.");
    } finally { setBusy(false); }
  };
  if (preview) return <Preview pass={preview} gate={gate} cancel={() => setPreview(null)} />;
  return (
    <form onSubmit={submit} className="pass-form">
      <div>
        <div className="pass-title">
          <label htmlFor="incoming-pass">Encrypted pass</label>
          <label className="pass-file" data-action="secondary">
            <FileUp size={16} aria-hidden />Open file
            <input className="sr-only" type="file" accept="text/plain,.txt" disabled={busy}
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (!file) return;
                setError(""); setBody("");
                if (file.size > MAX_CODE) { setError("That file is too large for a Cryonex pass."); return; }
                setBusy(true);
                try { setBody(await file.text()); }
                catch { setError("Couldn’t read the file. Try pasting the pass."); }
                finally { setBusy(false); }
              }} />
          </label>
        </div>
        <textarea id="incoming-pass" value={body} autoCapitalize="none" autoCorrect="off"
          onChange={(e) => setBody(e.target.value)} required disabled={busy} maxLength={MAX_CODE}
          spellCheck={false} placeholder="Paste the pass starting with CX1." />
      </div>
      <CodeField code={code} update={setCode} creating={false} />
      <div className="pass-actions">
        <button type="submit" data-action="primary" disabled={busy || !body.trim() || code.trim().length < 12}>
          {busy ? "Unlocking…" : "Preview import"}<ArrowRight size={17} aria-hidden />
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export function CinemaPassPanel({ onBack }: { onBack?: () => void }) {
  const [mode, setMode] = useState<"export" | "import">(onBack ? "import" : "export");
  const active = useProfileStore((s) => s.activeProfileId);
  return (
    <section className="cinema-pass" aria-label="Transfer profile">
      {onBack ? <button type="button" data-action="quiet" autoFocus onClick={onBack}>
        <ArrowLeft size={17} aria-hidden />Back to profiles</button>
        : <ChoiceGroup label="Transfer direction" options={[
          { id: "export", label: "Create pass" }, { id: "import", label: "Import pass" },
        ]} value={mode} onChange={setMode} />}
      {mode === "export" ? <ExportForm key={active} /> : <ImportForm key={active} gate={!!onBack} />}
    </section>
  );
}
