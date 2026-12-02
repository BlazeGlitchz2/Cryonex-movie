import type { ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Maximize2,
  Minimize2,
  Moon,
  RotateCcw,
  Sun,
} from "lucide-react";
import { Link } from "react-router-dom";
import { SPRING_SNAPPY } from "../../services/motion";
import { ServerDropdown } from "../shared/ServerDropdown";

interface ServerBarProps {
  title: string | null;
  episodeLabel: string | null;
  cinemaDim: boolean;
  onToggleCinemaDim: () => void;
  wideTheater: boolean;
  onToggleWideTheater: () => void;
  onReloadStream?: () => void;
  extra?: ReactNode;
}

export default function ServerBar({
  title,
  episodeLabel,
  cinemaDim,
  onToggleCinemaDim,
  wideTheater,
  onToggleWideTheater,
  onReloadStream,
  extra,
}: ServerBarProps) {
  return (
    <div className="material-dock relative flex min-w-0 max-w-full flex-wrap items-center justify-between gap-x-3 gap-y-2 rounded-hero px-3 py-2">
      <div className="flex min-w-0 flex-1 basis-64 items-center gap-2.5">
        <Link
          to="/"
          aria-label="Back to browse"
          title="Back to browse"
          className="flex size-10 shrink-0 items-center justify-center rounded-full border-2 border-white/50 bg-white/5 text-ink transition-colors duration-[250ms] ease-smooth hover:border-white [@media(any-pointer:coarse)]:size-11"
        >
          <ArrowLeft size={19} aria-hidden="true" />
        </Link>

        {(title !== null || episodeLabel !== null) && (
          <div className="flex min-w-0 items-center gap-2">
            {title !== null && (
              <p className="min-w-0 truncate font-display text-sm font-semibold text-ink sm:text-base">
                {title}
              </p>
            )}
            {episodeLabel !== null && (
              <span className="shrink-0 rounded-full bg-white/[0.08] px-2.5 py-0.5 font-display text-[11px] font-semibold text-ink-dim">
                {episodeLabel}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="ml-auto flex min-w-0 max-w-full flex-wrap items-center justify-end gap-1.5 sm:gap-2">
        <ServerDropdown align="end" showCycleButtons />

        {onReloadStream && (
          <motion.button
            type="button"
            onClick={onReloadStream}
            aria-label="Reload stream"
            title="Reload stream"
            whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
            className="grid size-9 shrink-0 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink [@media(any-pointer:coarse)]:size-11"
          >
            <RotateCcw size={15} aria-hidden="true" />
          </motion.button>
        )}

        <motion.button
          type="button"
          onClick={onToggleWideTheater}
          aria-pressed={wideTheater}
          aria-label={
            wideTheater ? "Standard theater width" : "Wide theater width"
          }
          title={wideTheater ? "Standard theater width" : "Wide theater width"}
          whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
          className={`hidden size-9 shrink-0 place-items-center rounded-full border transition-colors duration-[250ms] ease-smooth md:grid [@media(any-pointer:coarse)]:size-11 ${
            wideTheater
              ? "border-white/30 bg-white/[0.14] text-ink"
              : "border-hairline bg-white/[0.06] text-ink-dim hover:border-white/20 hover:bg-white/[0.1] hover:text-ink"
          }`}
        >
          {wideTheater ? (
            <Minimize2 size={15} aria-hidden="true" />
          ) : (
            <Maximize2 size={15} aria-hidden="true" />
          )}
        </motion.button>

        <motion.button
          type="button"
          onClick={onToggleCinemaDim}
          aria-pressed={cinemaDim}
          aria-label="Cinema dim"
          title={cinemaDim ? "Turn cinema dim off" : "Turn cinema dim on"}
          whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
          className={`flex min-h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-[250ms] ease-smooth [@media(any-pointer:coarse)]:min-h-11 [@media(any-pointer:coarse)]:min-w-11 [@media(any-pointer:coarse)]:justify-center [@media(any-pointer:coarse)]:px-3.5 ${
            cinemaDim
              ? "border-white/30 bg-white/[0.14] text-ink"
              : "border-hairline bg-white/[0.06] text-ink-dim hover:border-white/20 hover:bg-white/[0.1] hover:text-ink"
          }`}
        >
          {cinemaDim ? (
            <Sun size={15} aria-hidden="true" />
          ) : (
            <Moon size={15} aria-hidden="true" />
          )}
          <span className="hidden xl:inline">Cinema Dim</span>
        </motion.button>

        {extra}
      </div>
    </div>
  );
}
