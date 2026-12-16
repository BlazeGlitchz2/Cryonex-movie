import { TheaterIcon } from "./TheaterIcon";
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
            disabled={pending} onClick={onReload}><TheaterIcon command="reload" size={17} /></button>
          <button type="button" className="booth-icon" aria-pressed={dimmed} aria-label="Cinema dim"
            onClick={onToggleLights} title={dimmed ? "Restore lighting" : "Dim the theater"}>
            {dimmed ? <TheaterIcon command="restore" size={18} /> : <TheaterIcon command="dim" size={18} />}
          </button>
          <button className="booth-icon booth-width" type="button" aria-pressed={wide} aria-label={widthAction}
            title={widthAction} onClick={onToggleWide}>
            {wide ? <TheaterIcon command="narrow" size={18} /> : <TheaterIcon command="wide" size={18} />}
          </button>
        </>
      )}
      {onToggleFullscreen && (
        <button className="booth-icon" type="button" aria-label={fullscreenAction} title={fullscreenAction}
          onClick={onToggleFullscreen}>
          {full ? <TheaterIcon command="collapse" size={19} /> : <TheaterIcon command="expand" size={19} />}
        </button>
      )}
    </div>
  );
}
