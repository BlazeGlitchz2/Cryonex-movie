import { standardQueryOptions } from "../shared/catalogueUtils";
import { useQuery } from "@tanstack/react-query";
import { fetchTrendingAll } from "../../services/tmdb";

import { CinemaPassPanel } from "./CinemaPassPanel";
import { Signature } from "../shell/Signature";
import TmdbImage from "../shared/TmdbImage";
import { motion, useReducedMotion } from "framer-motion";
import { containTab } from "../search/overlays";
import "./viewerEntry.css";
import type { Variants } from "framer-motion";
import { ArrowRight, Plus, Users, UserRound } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
} from "../../services/motion";
import { readProfileStats, switchProfile } from "../../services/profileStorage";
import {
  GUEST_ID,
  profileInitial,
  profileInitialInk,
  profileTileBackground,
  useProfileStore,
} from "../../store/useProfileStore";
import { useToastStore } from "../../store/useToastStore";

// the launch moment is stage tier: one 55ms-staggered rise, then stillness
const tileStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055 } },
};

const tileRise: Variants = {
  hidden: { opacity: 0, y: 18, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.42, ease: EXPO_OUT } },
  dimmed: {
    opacity: 0.28,
    y: 0,
    scale: 0.95,
    transition: { duration: 0.22, ease: EXPO_OUT },
  },
  chosen: {
    opacity: 1,
    y: -2,
    scale: 1.06,
    transition: SPRING_CARD,
  },
};

// honest counts straight from the profile's own saved record
function TileStats({ profileId }: { profileId: string }) {
  const { saved, watching } = readProfileStats(profileId);
  const parts: string[] = [];
  if (saved > 0) {
    parts.push(`${saved} saved`);
  }
  if (watching > 0) {
    parts.push(`${watching} in progress`);
  }
  if (parts.length === 0) {
    return null;
  }
  return (
    <span className="text-xs text-ink-dim">{parts.join(" \u00b7 ")}</span>
  );
}

export function WhoIsWatchingGate() {
  const profiles = useProfileStore((state) => state.profiles);
  const setManageOpen = useProfileStore((state) => state.setManageOpen);
  const ensureGuestProfile = useProfileStore(
    (state) => state.ensureGuestProfile,
  );
  const pushToast = useToastStore((state) => state.pushToast);

  const active = useProfileStore((s) => s.activeProfileId);
  const reduce = useReducedMotion();
  const initialProfile = profiles.find((p) => p.id === active) ?? profiles[0];

  // Tab still visits every button; arrow keys move between viewer names.
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-viewer]"));
    const at = buttons.findIndex((button) => button === event.target);
    if (at < 0) return;
    let to: number;
    switch (event.key) {
      case "Home": to = 0; break;
      case "End": to = buttons.length - 1; break;
      case "ArrowUp":
      case "ArrowLeft": to = (at + buttons.length - 1) % buttons.length; break;
      case "ArrowDown":
      case "ArrowRight": to = (at + 1) % buttons.length; break;
      default: return;
    }
    event.preventDefault();
    buttons[to]?.focus();
  }
  const [importing, setImporting] = useState(false);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pickTimer = useRef<number | null>(null);
  useEffect(() => {
    const timer = pickTimer;
    return () => {
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
      }
    };
  }, []);

  const pick = (id: string, name: string, prepare: () => void) => {
    if (pickedId !== null) {
      return;
    }
    prepare();
    setPickedId(id);
    const enter = () => {
      switchProfile(id);
      pushToast({ title: `Watching as ${name}` });
    };
    if (reduce) enter();
    else pickTimer.current = window.setTimeout(enter, 165);
  };

  useEffect(() => {
    // the gate owns the screen, so lock the canvas scroller like the modals do
    const canvas = document.getElementById("canvas-scroll");
    const previousOverflow = canvas?.style.overflow ?? "";
    if (canvas) {
      canvas.style.overflow = "hidden";
    }
    return () => {
      if (canvas) {
        canvas.style.overflow = previousOverflow;
      }
    };
  }, []);

  const picked = pickedId !== null;
  const firstRun = profiles.length === 0;
  const hasGuest = profiles.some(({ id }) => id === GUEST_ID);
  const managing = useProfileStore((state) => state.manageOpen);
  const trending = useQuery({
    queryKey: ["trending"],
    queryFn: fetchTrendingAll,
    ...standardQueryOptions,
  });
  const art = trending.data?.filter((item) => item.posterPath).slice(0, 16) ?? [];

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="viewer-title"
      inert={managing}
      onKeyDown={(event) => {
        if (importing && event.key === "Escape") setImporting(false);
        else containTab(event);
      }}
      className="viewer-gate viewer-entry fixed inset-0 z-[45] isolate flex overflow-y-auto px-6 py-12"
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: reduce ? 0 : 0.2, ease: EXPO_IN } }}
      transition={{ duration: 0.32, ease: EXPO_OUT }}
    >
      <div className="viewer-art" aria-hidden="true">
        {art.map((item) => (
          <TmdbImage
            key={item.mediaType + item.id}
            path={item.posterPath}
            size="w342"
            width={342}
            height={513}
            alt=""
            fallback={<span />}
            className="size-full rounded-card object-cover"
          />
        ))}
      </div>
      {importing ? <div className="viewer-pass">
        <h1 id="viewer-title">Import pass</h1>
        <CinemaPassPanel onBack={() => setImporting(false)} />
      </div> : <div className="viewer-content">
        <div className="mb-8"><Signature /></div>
        <motion.h1
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EXPO_OUT }}
          id="viewer-title"
          className="text-balance font-display text-[clamp(2rem,5vw,4.5rem)] font-bold leading-[1.1] tracking-[-.055em] text-ink"
        >
          Who&apos;s watching?
        </motion.h1>
        <motion.p
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.38, ease: EXPO_OUT, delay: 0.08 }}
            className="mt-4 max-w-[25rem] text-pretty text-base leading-relaxed text-white/80"
          >
            {firstRun
              ? "Your list, searches and saved times stay on this device. Guest keeps a separate list, too."
              : "Choose a profile to open its own list and saved times on this device."}
        </motion.p>
        <motion.div
          variants={tileStagger}
          initial={reduce ? false : "hidden"}
          onKeyDown={move}
          animate="show"
          className="viewer-choices mt-7"
        >
          {firstRun ? (
            <motion.button
              data-action="primary"
              variants={tileRise}
              whileHover={{ y: -4, transition: SPRING_CARD }}
              whileTap={{ scale: 0.96, transition: SPRING_SNAPPY }}
              type="button"
              autoFocus
              onClick={() => setManageOpen(true)}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-ctl bg-accent px-6 text-sm font-bold text-canvas transition-colors duration-250 hover:bg-white/80"
            >
              <Plus size={18} aria-hidden="true" />
              Create profile
            </motion.button>
          ) : (
            profiles.map((profile) => (
              <motion.button
                key={profile.id}
                variants={tileRise}
                // undefined keeps the parent's staggered "show" orchestration;
                // an explicit variant only takes over once a tile is picked
                animate={
                  picked
                    ? pickedId === profile.id
                      ? "chosen"
                      : "dimmed"
                    : undefined
                }
                whileHover={{ y: -4, transition: SPRING_CARD }}
                whileTap={{ scale: 0.96, transition: SPRING_SNAPPY }}
                type="button"
                autoFocus={initialProfile?.id === profile.id}
                data-viewer=""
                disabled={picked}
                onClick={() => pick(profile.id, profile.name, () => {})}
                className="viewer-entry-row"
              >
                <span
                  aria-hidden="true"
                  className="viewer-initial"
                  style={{
                    background: profileTileBackground(profile.color),
                    color: profileInitialInk(profile.color),
                  }}
                >
                  {profileInitial(profile.name)}
                </span>
                <span className="viewer-name">
                  <strong>{profile.name}</strong>
                  <TileStats profileId={profile.id} />
                </span>
                {profile.id === active && <span className="viewer-last">Last used</span>}
                <ArrowRight size={20} aria-hidden />
              </motion.button>
            ))
          )}
        </motion.div>
        <div
          className={`mt-4 flex flex-wrap items-center gap-x-5 transition-opacity duration-300 ease-in-out ${
            picked ? "pointer-events-none opacity-30" : "opacity-100"
          }`}
        >
          {!firstRun && (
            <button
              data-action="secondary"
              disabled={picked}
              type="button"
              onClick={() => setManageOpen(true)}
              className="flex min-h-11 items-center gap-2 text-sm text-white/75 transition-colors duration-[250ms] ease-in-out hover:text-ink"
            >
              <Users size={16} aria-hidden="true" />
              Manage profiles
            </button>
          )}
          <button data-action="quiet" disabled={picked} type="button" onClick={() => setImporting(true)}>
            Import pass
          </button>
          {!hasGuest && <button data-action={firstRun ? "secondary" : "quiet"} disabled={picked}
            type="button"
            onClick={() => {
              pick(GUEST_ID, "Guest", ensureGuestProfile);
            }}
            className="flex min-h-11 items-center gap-2 text-sm text-white/80 transition-colors duration-[250ms] ease-in-out hover:text-ink"
          >
            <UserRound size={16} aria-hidden="true" />
            Continue as guest
          </button>}
        </div>
      </div>}
    </motion.div>
  );
}

export default WhoIsWatchingGate;
