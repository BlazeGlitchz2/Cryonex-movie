import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useProfileStore } from "../../store/useProfileStore";
import { useUIStore } from "../../store/useUIStore";

const RELEASE = "redline-softform";

export function ReleaseNotice() {
  const { pathname, search } = useLocation();
  const profile = useProfileStore(s => s.activeProfileId);
  const overlay = useUIStore(s => s.commandOpen || s.detail || s.sourcesOpen);
  const pickerOpen = useProfileStore(s => s.pickerOpen || s.manageOpen);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const key = "cryonex-release:" + RELEASE + ":" + (profile ?? "guest-device");
  function mark() {
    setDismissed(keys => [...keys, key]);
    try { localStorage.setItem(key, "1"); } catch { /* Private windows may only retain this session. */ }
  }
  if (overlay || pickerOpen || dismissed.includes(key) || pathname.startsWith("/watch/") ||
      new URLSearchParams(search).has("uiPreview")) return null;
  try { if (localStorage.getItem(key) === "1") return null; } catch { /* Use the in-memory dismissal. */ }
  return <aside className="cx-release-note" aria-label="Cryonex update">
    <strong>New in Cryonex</strong>
    <p>Redline’s bold command menu and Softform’s tactile cinema deck are ready to try.</p>
    <div>
      <Link to="/settings?section=updates" onClick={mark}>Patch notes</Link>
      <button type="button" data-action="primary" onClick={mark}>Got it</button>
    </div>
  </aside>;
}
