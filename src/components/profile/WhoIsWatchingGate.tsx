import { motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { Plus, Users, UserRound } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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

  // the chosen tile holds its pose briefly before the gate unmounts,
  // so picking reads as a transition instead of an instant cut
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
    pickTimer.current = window.setTimeout(() => {
      switchProfile(id);
      pushToast({ title: `Watching as ${name}` });
    }, 320);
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

  return (
    <motion.div
      className="fixed inset-0 z-[45] flex overflow-y-auto bg-canvas px-6 py-10"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.2, ease: EXPO_IN } }}
      transition={{ duration: 0.32, ease: EXPO_OUT }}
    >
      <div className="m-auto flex w-full flex-col items-center">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: EXPO_OUT }}
          className="font-display text-2xl font-bold text-ink"
        >
          Who&apos;s watching?
        </motion.h1>
        {profiles.length === 0 && (
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.38, ease: EXPO_OUT, delay: 0.08 }}
            className="mt-2 text-sm text-ink-dim"
          >
            Create a profile to make this cinema yours
          </motion.p>
        )}
        <motion.div
          variants={tileStagger}
          initial="hidden"
          animate="show"
          className="mt-10 flex flex-wrap items-start justify-center gap-8"
        >
          {profiles.length === 0 ? (
            <motion.button
              variants={tileRise}
              whileHover={{ y: -4, transition: SPRING_CARD }}
              whileTap={{ scale: 0.96, transition: SPRING_SNAPPY }}
              type="button"
              autoFocus
              onClick={() => setManageOpen(true)}
              className="group flex w-[120px] flex-col items-center gap-3"
            >
              <span
                aria-hidden="true"
                className="grid size-[120px] place-items-center rounded-ctl border-2 border-dashed border-white/25 text-ink-dim transition-colors duration-[250ms] ease-in-out group-hover:border-white/60 group-hover:text-ink"
              >
                <Plus size={28} aria-hidden="true" />
              </span>
              <span className="text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out group-hover:text-ink">
                Create profile
              </span>
            </motion.button>
          ) : (
            profiles.map((profile, index) => (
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
                autoFocus={index === 0}
                onClick={() => pick(profile.id, profile.name, () => {})}
                className={`group flex w-[120px] flex-col items-center gap-3 ${
                  picked ? "pointer-events-none" : ""
                }`}
              >
                <span
                  aria-hidden="true"
                  className="grid size-[120px] place-items-center rounded-ctl border-2 border-transparent font-display text-4xl font-bold shadow-[inset_0_2px_18px_rgba(0,0,0,0.22)] transition-colors duration-[250ms] ease-in-out group-hover:border-white"
                  style={{
                    background: profileTileBackground(profile.color),
                    color: profileInitialInk(profile.color),
                  }}
                >
                  {profileInitial(profile.name)}
                </span>
                <span className="text-sm text-ink">{profile.name}</span>
                <TileStats profileId={profile.id} />
              </motion.button>
            ))
          )}
        </motion.div>
        <div
          className={`transition-opacity duration-300 ease-in-out ${
            picked ? "pointer-events-none opacity-30" : "opacity-100"
          }`}
        >
          {profiles.length > 0 && (
            <button
              type="button"
              onClick={() => setManageOpen(true)}
              className="mt-12 flex min-h-11 items-center gap-2 px-2 text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out hover:text-ink"
            >
              <Users size={16} aria-hidden="true" />
              Manage profiles
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              pick(GUEST_ID, "Guest", ensureGuestProfile);
            }}
            className="mt-5 flex min-h-11 items-center gap-2 px-2 text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out hover:text-ink"
          >
            <UserRound size={16} aria-hidden="true" />
            Continue as guest
          </button>
        </div>
      </div>
    </motion.div>
  );
}

export default WhoIsWatchingGate;
