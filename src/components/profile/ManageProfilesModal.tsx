import { AnimatePresence, motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { Pencil, Plus, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  BACKDROP_FADE,
  EXPO_IN,
  EXPO_OUT,
  dialogVariants,
} from "../../services/motion";
import {
  readProfileStats,
  rehydrateForActiveProfile,
  switchProfile,
} from "../../services/profileStorage";
import {
  PROFILE_COLORS,
  profileInitial,
  profileInitialInk,
  profileTileBackground,
  useProfileStore,
  type ProfileColor,
} from "../../store/useProfileStore";
import { useToastStore } from "../../store/useToastStore";

// AppShell owns the same query; matching it keeps one nav/chrome breakpoint contract
const DESKTOP_QUERY = window.matchMedia("(min-width: 1024px)");

function subscribeDesktop(onChange: () => void) {
  DESKTOP_QUERY.addEventListener("change", onChange);
  return () => DESKTOP_QUERY.removeEventListener("change", onChange);
}

const gridStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.055 } },
};

const tileRise: Variants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.32, ease: EXPO_OUT } },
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
  return <span className="text-xs text-ink-dim">{parts.join(" \u00b7 ")}</span>;
}

type Editing = { id: string } | "new" | null;

function ProfileEditor({
  initialName,
  initialColor,
  isNew,
  isLast,
  onSubmit,
  onDelete,
  onBack,
}: {
  initialName: string;
  initialColor: ProfileColor;
  isNew: boolean;
  isLast: boolean;
  onSubmit: (name: string, color: ProfileColor) => void;
  onDelete: () => void;
  onBack: () => void;
}) {
  const formId = useId();
  const [name, setName] = useState(initialName);
  const [color, setColor] = useState<ProfileColor>(initialColor);
  const [touchedName, setTouchedName] = useState(false);
  const [armed, setArmed] = useState(false);

  useEffect(() => {
    if (!armed) {
      return;
    }
    // armed delete is destructive intent, it expires on its own
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);

  const trimmed = name.trim();
  const valid = trimmed.length > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) {
      setTouchedName(true);
      return;
    }
    onSubmit(trimmed, color);
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      {/* the tile previews live, so the owner sees exactly what ships */}
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-20 shrink-0 place-items-center rounded-ctl font-display text-3xl font-bold shadow-[inset_0_2px_18px_rgba(0,0,0,0.22)]"
          style={{
            background: profileTileBackground(color),
            color: profileInitialInk(color),
          }}
        >
          {profileInitial(trimmed || name)}
        </span>
        <div className="min-w-0">
          <p className="truncate font-display text-sm font-semibold text-ink">
            {trimmed || "New profile"}
          </p>
          <p className="mt-0.5 text-xs text-ink-dim">
            Profile preview
          </p>
        </div>
      </div>
      <div>
        <label htmlFor={`${formId}-name`} className="block text-xs text-ink-dim">
          Name
        </label>
        <input
          id={`${formId}-name`}
          type="text"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setTouchedName(true)}
          autoFocus
          maxLength={120}
          placeholder="Your name"
          className="mt-1 w-full rounded-ctl border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-dim max-lg:min-h-11 max-lg:text-base"
        />
        {touchedName && !valid && (
          <p className="mt-1 text-xs text-red-400" aria-live="polite">
            Name is required.
          </p>
        )}
      </div>
      <fieldset>
        <legend className="text-xs text-ink-dim">Tile color</legend>
        <div className="mt-2 flex items-center gap-2.5">
          {PROFILE_COLORS.map((entry) => (
            <button
              key={entry.id}
              type="button"
              aria-pressed={color === entry.id}
              aria-label={`Set tile color to ${entry.label}`}
              title={entry.label}
              onClick={() => setColor(entry.id)}
              className={`size-8 max-lg:size-11 rounded-[10px] border-2 transition-colors duration-[250ms] ease-in-out active:scale-[0.96] ${
                color === entry.id
                  ? "border-white"
                  : "border-transparent hover:border-white/30"
              }`}
              style={{ backgroundColor: entry.hex }}
            />
          ))}
        </div>
      </fieldset>
      <div className="flex flex-wrap items-center gap-2">
        <button
          data-action="primary"
          type="submit"
          disabled={!valid}
          className="flex h-11 items-center rounded-ctl bg-accent px-7 text-sm font-bold text-canvas transition duration-[250ms] ease-in-out hover:bg-white/80 active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100"
        >
          {isNew ? "Add profile" : "Save"}
        </button>
        {!isNew && (
          <button
            data-action={armed ? "danger" : "secondary"}
            type="button"
            disabled={isLast}
            title={isLast ? "The last profile cannot be deleted." : undefined}
            aria-label={armed ? "Confirm delete profile" : "Delete profile"}
            onClick={() => {
              if (isLast) {
                return;
              }
              if (armed) {
                onDelete();
                return;
              }
              setArmed(true);
            }}
            className={`rounded-ctl border px-4 py-2 text-sm transition duration-[250ms] ease-in-out active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-40 disabled:active:scale-100 max-lg:min-h-11 ${
              armed
                ? "border-red-400/40 bg-red-400/10 text-red-400"
                : "border-hairline text-ink-dim hover:bg-surface-2 hover:text-ink"
            }`}
          >
            {armed ? "Confirm delete" : "Delete profile"}
          </button>
        )}
        <button
          data-action="quiet"
          type="button"
          onClick={onBack}
          className="rounded-ctl border border-hairline px-4 py-2 text-sm text-ink-dim transition duration-[250ms] ease-in-out hover:bg-surface-2 active:scale-[0.96] max-lg:min-h-11"
        >
          Back
        </button>
      </div>
      {!isNew && isLast && (
        <p className="text-xs text-ink-dim">
          The last profile cannot be deleted.
        </p>
      )}
      <div aria-live="polite">
        {armed && (
          <p className="text-xs leading-relaxed text-red-400">
            Deleting removes this profile&apos;s watchlist, continue watching
            and search history from this device.
          </p>
        )}
      </div>
    </form>
  );
}

function ManageProfilesPanel({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    () => DESKTOP_QUERY.matches,
  );

  const profiles = useProfileStore((state) => state.profiles);
  const addProfile = useProfileStore((state) => state.addProfile);
  const renameProfile = useProfileStore((state) => state.renameProfile);
  const setProfileColor = useProfileStore((state) => state.setProfileColor);
  const deleteProfile = useProfileStore((state) => state.deleteProfile);
  const pushToast = useToastStore((state) => state.pushToast);

  const [editing, setEditing] = useState<Editing>(profiles.length ? null : "new");

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    // the shell owns scrolling, so lock the canvas scroller, not the body
    const canvas = document.getElementById("canvas-scroll");
    const previousOverflow = canvas?.style.overflow ?? "";
    if (canvas) {
      canvas.style.overflow = "hidden";
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }
      event.preventDefault();
      // editing first: Escape backs out to the grid, then closes the modal
      if (editing !== null && profiles.length > 0) {
        setEditing(null);
        closeRef.current?.focus();
        return;
      }
      onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (canvas) {
        canvas.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus();
    };
  }, [onClose, editing, profiles.length]);

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Tab") {
      return;
    }
    event.preventDefault();
    const focusables = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        "button, input, select, [href]",
      ) ?? [],
    ).filter((el) => !el.hasAttribute("disabled"));
    if (focusables.length === 0) {
      return;
    }
    const current = focusables.indexOf(
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : focusables[0],
    );
    const next = event.shiftKey
      ? current <= 0
        ? focusables.length - 1
        : current - 1
      : current === -1 || current === focusables.length - 1
        ? 0
        : current + 1;
    focusables[next]?.focus();
  };

  const editingProfile =
    editing !== null && editing !== "new"
      ? profiles.find((profile) => profile.id === editing.id) ?? null
      : null;

  const isNew = editing === "new";

  // keep keyboard focus inside the dialog after every view switch
  const finishEditing = () => {
    setEditing(null);
    closeRef.current?.focus();
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md max-lg:items-end max-lg:p-0"
      variants={BACKDROP_FADE}
      initial="initial"
      animate="animate"
      exit="exit"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <motion.div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="Manage profiles"
        className="flex max-h-[80vh] w-[560px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-[24px] material-modal max-lg:max-h-[85dvh] max-lg:w-full max-lg:max-w-none max-lg:rounded-t-[24px] max-lg:rounded-b-none"
        variants={dialogVariants(isDesktop)}
        initial="initial"
        animate="animate"
        exit="exit"
        onKeyDown={onPanelKeyDown}
      >
        <div className="flex items-start justify-between gap-3 border-b border-hairline px-5 pb-4 pt-5">
          <div>
            <h2 className="font-display text-lg text-ink">
              {editing === null
                ? "Manage profiles"
                : isNew
                  ? "Add profile"
                  : "Edit profile"}
            </h2>
            {editing === null && (
              <p className="mt-1 max-w-90 text-sm text-ink-dim">
                Each profile keeps its own watchlist, continue watching,
                search history and servers.
              </p>
            )}
          </div>
          <button
            data-action="icon"
            ref={closeRef}
            type="button"
            autoFocus
            aria-label="Close manage profiles"
            onClick={onClose}
            className="rounded-ctl p-1.5 text-ink-dim transition-colors duration-[250ms] ease-in-out hover:bg-surface-2 hover:text-ink max-lg:size-11"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 max-lg:pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          <AnimatePresence mode="wait" initial={false}>
            {editing === null ? (
              <motion.div
                key="grid"
                variants={gridStagger}
                initial="hidden"
                animate="show"
                exit={{
                  opacity: 0,
                  y: -6,
                  transition: { duration: 0.16, ease: EXPO_IN },
                }}
                className="flex flex-wrap gap-x-6 gap-y-6 pt-5"
              >
                {profiles.map((profile) => (
                  <motion.button
                    key={profile.id}
                    variants={tileRise}
                    type="button"
                    aria-label={`Edit ${profile.name}`}
                    onClick={() => setEditing({ id: profile.id })}
                    className="group flex w-[120px] flex-col items-center gap-3"
                  >
                    <span
                      aria-hidden="true"
                      className="relative grid size-[120px] place-items-center overflow-hidden rounded-ctl font-display text-4xl font-bold shadow-[inset_0_2px_18px_rgba(0,0,0,0.22)]"
                      style={{
                        background: profileTileBackground(profile.color),
                        color: profileInitialInk(profile.color),
                      }}
                    >
                      {profileInitial(profile.name)}
                      <span className="absolute inset-0 grid place-items-center bg-black/40 opacity-0 transition-opacity duration-[250ms] ease-in-out group-hover:opacity-100">
                        <Pencil size={22} aria-hidden="true" />
                      </span>
                    </span>
                    <span className="text-sm text-ink">{profile.name}</span>
                    <TileStats profileId={profile.id} />
                  </motion.button>
                ))}
                <motion.button
                  key="add-profile"
                  variants={tileRise}
                  type="button"
                  onClick={() => setEditing("new")}
                  className="group flex w-[120px] flex-col items-center gap-3"
                >
                  <span
                    aria-hidden="true"
                    className="grid size-[120px] place-items-center rounded-ctl border-2 border-dashed border-white/25 text-ink-dim transition-colors duration-[250ms] ease-in-out group-hover:border-white/60 group-hover:text-ink"
                  >
                    <Plus size={28} aria-hidden="true" />
                  </span>
                  <span className="text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out group-hover:text-ink">
                    Add profile
                  </span>
                </motion.button>
              </motion.div>
            ) : (
              <motion.div
                key="editor"
                initial={{ opacity: 0, y: 8 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.28, ease: EXPO_OUT },
                }}
                exit={{
                  opacity: 0,
                  y: -6,
                  transition: { duration: 0.16, ease: EXPO_IN },
                }}
                className="pt-5"
              >
                <ProfileEditor
                  initialName={editingProfile?.name ?? ""}
                  initialColor={editingProfile?.color ?? "crimson"}
                  isNew={isNew}
                  isLast={profiles.length <= 1}
                  onBack={profiles.length ? finishEditing : onClose}
                  onSubmit={(name, color) => {
                    if (editingProfile) {
                      renameProfile(editingProfile.id, name);
                      setProfileColor(editingProfile.id, color);
                    } else {
                      // the very first profile drops straight into the app:
                      // there is nobody else it could be watching for
                      const isFirst = profiles.length === 0;
                      const newId = addProfile(name, color);
                      if (isFirst) {
                        switchProfile(newId);
                        useProfileStore.getState().setManageOpen(false);
                        pushToast({ title: `Watching as ${name}` });
                      } else {
                        pushToast({ title: "Profile added", tone: "success" });
                      }
                    }
                    finishEditing();
                  }}
                  onDelete={() => {
                    if (!editingProfile) {
                      return;
                    }
                    const deletedId = editingProfile.id;
                    const wasActive =
                      useProfileStore.getState().activeProfileId === deletedId;
                    deleteProfile(deletedId);
                    if (wasActive) {
                      rehydrateForActiveProfile();
                    }
                    pushToast({ title: "Profile deleted" });
                    finishEditing();
                  }}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function ManageProfilesModal() {
  const manageOpen = useProfileStore((state) => state.manageOpen);
  const setManageOpen = useProfileStore((state) => state.setManageOpen);

  return (
    <AnimatePresence>
      {manageOpen && (
        <ManageProfilesPanel
          key="manage-profiles"
          onClose={() => setManageOpen(false)}
        />
      )}
    </AnimatePresence>
  );
}
