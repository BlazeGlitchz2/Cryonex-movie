import { Maximize, Minimize, Moon, PanelRightClose, PanelRightOpen, RefreshCw, Sun } from "lucide-react";
import { ServerDropdown } from "../shared/ServerDropdown";

interface ServerBarProps {
  dimmed: boolean;
  wide: boolean;
  full: boolean;
  onToggleFullscreen?: () => void;
  onToggleLights: () => void;
  onToggleWide: () => void;
  onReload: () => void;
  onSelect: (id: string) => void;
  pending: boolean;
  activeProviderId: string;
  eligibleProviderIds: string[];
}

export default function ServerBar({
  dimmed, wide, full, onToggleFullscreen, onToggleLights, onToggleWide, onReload, onSelect, pending, activeProviderId, eligibleProviderIds,
}: ServerBarProps) {
  const widthAction = wide ? "Standard theater width" : "Wide theater width";
  const fullscreenAction = full ? "Exit fullscreen" : "Enter fullscreen";
  return (
    <div role="group" className="booth-tools" aria-label="Player controls">
      {!full && (
        <>
          <div className="booth-source">
            <ServerDropdown align="start" side="bottom" onSelectProvider={onSelect} activeOverrideId={activeProviderId} eligibleProviderIds={eligibleProviderIds} showCycleButtons />
          </div>
          <button className="booth-icon" type="button" aria-label="Reload frame" title="Reload frame"
            disabled={pending} onClick={onReload}><RefreshCw size={17} aria-hidden /></button>
          <button type="button" className="booth-icon" aria-pressed={dimmed} aria-label="Cinema dim"
            onClick={onToggleLights} title={dimmed ? "Restore lighting" : "Dim the theater"}>
            {dimmed ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
          </button>
          <button className="booth-icon booth-width" type="button" aria-pressed={wide} aria-label={widthAction}
            title={widthAction} onClick={onToggleWide}>
            {wide ? <PanelRightOpen size={18} aria-hidden /> : <PanelRightClose size={18} aria-hidden />}
          </button>
        </>
      )}
      {onToggleFullscreen && (
        <button className="booth-icon" type="button" aria-label={fullscreenAction} title={fullscreenAction}
          onClick={onToggleFullscreen}>
          {full ? <Minimize size={19} aria-hidden /> : <Maximize size={19} aria-hidden />}
        </button>
      )}
    </div>
  );
}
