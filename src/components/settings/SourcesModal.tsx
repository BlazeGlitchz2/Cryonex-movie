import { AnimatePresence, motion } from "framer-motion";
import type { Variants } from "framer-motion";
import {
  ChevronDown,
  ChevronUp,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ChangeEvent,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import {
  BACKDROP_FADE,
  EXPO_OUT,
  SPRING_SNAPPY,
  dialogVariants,
} from "../../services/motion";
import { useAppStore } from "../../store/useAppStore";
import { useToastStore } from "../../store/useToastStore";
import { useUIStore } from "../../store/useUIStore";
import type { StreamProvider } from "../../types/media";
import Switch from "./Switch";

// AppShell owns the same query; matching it keeps one nav/chrome breakpoint contract
const DESKTOP_QUERY = window.matchMedia("(min-width: 1024px)");

function subscribeDesktop(onChange: () => void) {
  DESKTOP_QUERY.addEventListener("change", onChange);
  return () => DESKTOP_QUERY.removeEventListener("change", onChange);
}

const rowStagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.035 } },
};

const rowRise: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.28, ease: EXPO_OUT } },
};

// touch needs 44px targets, so the compact desktop icon buttons grow on coarse pointers
const iconButtonClass =
  "grid place-items-center rounded-ctl p-1.5 text-ink-dim transition-colors duration-[250ms] ease-in-out hover:bg-surface-2 hover:text-ink disabled:opacity-40 [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11";

// Switch.tsx belongs to the settings owner; coarse sizing is scoped from here
const SWITCH_TOUCH =
  "[@media(pointer:coarse)]:[&_[role=switch]]:h-11 [@media(pointer:coarse)]:[&_[role=switch]]:w-16 [@media(pointer:coarse)]:[&_[role=switch]>span]:h-9 [@media(pointer:coarse)]:[&_[role=switch]>span]:w-9 [@media(pointer:coarse)]:[&_[role=switch][aria-checked=true]>span]:translate-x-6";

interface ProviderFormValues {
  name: string;
  badge: string;
  movieTemplate: string;
  tvTemplate: string;
  sandboxBypass: boolean;
}

function validate(values: ProviderFormValues) {
  const name = values.name.trim();
  const movieTemplate = values.movieTemplate.trim();
  const tvTemplate = values.tvTemplate.trim();
  return {
    name: name ? null : "Name is required.",
    movieTemplate:
      movieTemplate.startsWith("https://") && movieTemplate.includes("{id}")
        ? null
        : "Movie template must start with https:// and contain {id}.",
    tvTemplate:
      tvTemplate.startsWith("https://") &&
      ["{id}", "{season}", "{episode}"].every((token) =>
        tvTemplate.includes(token),
      )
        ? null
        : "TV template must start with https:// and contain {id}, {season} and {episode}.",
  };
}

function ProviderForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial: ProviderFormValues;
  submitLabel: string;
  onSubmit: (values: ProviderFormValues) => void;
  onCancel?: () => void;
}) {
  const formId = useId();
  const [values, setValues] = useState(initial);
  const [touched, setTouched] = useState({
    name: false,
    badge: false,
    movieTemplate: false,
    tvTemplate: false,
  });

  const errors = validate(values);
  const valid = !errors.name && !errors.movieTemplate && !errors.tvTemplate;

  const setField =
    (field: keyof ProviderFormValues) =>
    (event: ChangeEvent<HTMLInputElement>) => {
      setValues((prev) => ({ ...prev, [field]: event.target.value }));
    };

  const blurField = (field: keyof ProviderFormValues) => () => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) {
      return;
    }
    onSubmit({
      name: values.name.trim(),
      badge: values.badge.trim(),
      movieTemplate: values.movieTemplate.trim(),
      tvTemplate: values.tvTemplate.trim(),
      sandboxBypass: values.sandboxBypass,
    });
  };

  // iOS zooms any focused input under 16px, so touch fields run 16px text in 44px fields
  const inputClass =
    "mt-1 w-full rounded-ctl border border-hairline bg-canvas px-3 py-2 text-sm text-ink placeholder:text-ink-dim [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base";

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div>
        <label htmlFor={`${formId}-name`} className="block text-xs text-ink-dim">
          Name
        </label>
        <input
          id={`${formId}-name`}
          type="text"
          value={values.name}
          onChange={setField("name")}
          onBlur={blurField("name")}
          placeholder="Example: Vidora"
          className={inputClass}
        />
        {touched.name && errors.name && (
          <p className="mt-1 text-xs text-ink">{errors.name}</p>
        )}
      </div>
      <div>
        <label
          htmlFor={`${formId}-badge`}
          className="block text-xs text-ink-dim"
        >
          Badge (optional)
        </label>
        <input
          id={`${formId}-badge`}
          type="text"
          value={values.badge}
          onChange={setField("badge")}
          onBlur={blurField("badge")}
          placeholder="Example: 4K with subtitles"
          className={inputClass}
        />
      </div>
      <div>
        <label
          htmlFor={`${formId}-movie`}
          className="block text-xs text-ink-dim"
        >
          Movie template
        </label>
        <input
          id={`${formId}-movie`}
          type="text"
          value={values.movieTemplate}
          onChange={setField("movieTemplate")}
          onBlur={blurField("movieTemplate")}
          placeholder="https://example.com/movie/{id}"
          className={inputClass}
        />
        {touched.movieTemplate && errors.movieTemplate && (
          <p className="mt-1 text-xs text-ink">{errors.movieTemplate}</p>
        )}
      </div>
      <div>
        <label htmlFor={`${formId}-tv`} className="block text-xs text-ink-dim">
          TV template
        </label>
        <input
          id={`${formId}-tv`}
          type="text"
          value={values.tvTemplate}
          onChange={setField("tvTemplate")}
          onBlur={blurField("tvTemplate")}
          placeholder="https://example.com/tv/{id}/{season}/{episode}"
          className={inputClass}
        />
        {touched.tvTemplate && errors.tvTemplate && (
          <p className="mt-1 text-xs text-ink">{errors.tvTemplate}</p>
        )}
      </div>
      <div className="rounded-ctl border border-hairline bg-surface/50 p-3">
        <div className={`flex items-center justify-between gap-3 ${SWITCH_TOUCH}`}>
          <span className="text-xs text-ink-dim">Run without sandbox</span>
          <Switch
            checked={values.sandboxBypass}
            label="Run without sandbox"
            onToggle={() =>
              setValues((prev) => ({
                ...prev,
                sandboxBypass: !prev.sandboxBypass,
              }))
            }
          />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-ink-dim">
          Only for sources that refuse to play. Popups and redirects become
          possible while this is on.
        </p>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="submit"
          data-action="primary"
          disabled={!valid}
          className="flex items-center gap-1.5 rounded-ctl bg-accent px-3 py-2 text-sm font-medium text-canvas transition-colors duration-[250ms] ease-in-out disabled:opacity-40 [@media(pointer:coarse)]:min-h-11"
        >
          <Plus size={14} aria-hidden="true" />
          {submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            data-action="secondary"
            onClick={onCancel}
            className="rounded-ctl border border-hairline px-3 py-2 text-sm text-ink-dim transition-colors duration-[250ms] ease-in-out hover:bg-surface-2 [@media(pointer:coarse)]:min-h-11"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function ProviderRow({
  provider,
  index,
  total,
  canReorder,
  isDefault,
  isEditing,
  isArmedForRemove,
  onEdit,
  onCancelEdit,
  onRemoveClick,
  onToggle,
  onMove,
  onSetDefault,
  onSave,
}: {
  provider: StreamProvider;
  index: number;
  total: number;
  canReorder: boolean;
  isDefault: boolean;
  isEditing: boolean;
  isArmedForRemove: boolean;
  onEdit: (id: string) => void;
  onCancelEdit: () => void;
  onRemoveClick: (id: string) => void;
  onToggle: (id: string) => void;
  onMove: (id: string, direction: -1 | 1) => void;
  onSetDefault: (id: string) => void;
  onSave: (id: string, values: ProviderFormValues) => void;
}) {
  const dimInfo = provider.enabled ? "" : "opacity-60";

  return (
    <motion.div
      variants={rowRise}
      layout
      transition={SPRING_SNAPPY}
      className="material-card rounded-card p-3"
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 [overflow-wrap:anywhere]">
            {/* the dot is the real live-status marker: emerald only when this source is enabled */}
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${
                provider.enabled ? "bg-emerald" : "bg-white/25"
              }`}
            />
            <span
              className={`font-display text-sm ${
                provider.enabled ? "text-ink" : "text-ink-dim"
              }`}
            >
              {provider.name}
            </span>
            {provider.badge && (
              <span className="rounded-full bg-white/[0.07] px-2 py-0.5 text-[11px] text-ink-dim">
                {provider.badge}
              </span>
            )}
            {provider.sandboxBypass && (
              // honest marker: this source opted out of the popup shield
              <span className="rounded-full border border-hairline px-2 py-0.5 text-[11px] text-ink-dim">
                no sandbox
              </span>
            )}
          </div>
          <p
            title={provider.movieTemplate}
            className={`mt-1 truncate text-xs text-ink-dim ${dimInfo}`}
          >
            {provider.movieTemplate}
          </p>
          <p
            title={provider.tvTemplate}
            className={`truncate text-xs text-ink-dim ${dimInfo}`}
          >
            {provider.tvTemplate}
          </p>
        </div>
        <Switch
          checked={provider.enabled}
          label={`${provider.name} enabled`}
          onToggle={() => onToggle(provider.id)}
        />
        <div className="cx-source-actions col-span-2 flex flex-wrap items-center gap-0.5">
          <label>
            <input
              type="radio"
              name="default-source"
              checked={isDefault}
              onChange={() => onSetDefault(provider.id)}
              disabled={!provider.enabled}
              aria-label={`Set ${provider.name} as default`}
            />
            Default
          </label>
          <motion.button
            type="button"
            aria-label={`Move ${provider.name} up`}
            title={
              canReorder ? `Move ${provider.name} up` : "Clear filter to reorder"
            }
            disabled={!canReorder || index === 0}
            onClick={() => onMove(provider.id, -1)}
            whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
            className={iconButtonClass}
          >
            <ChevronUp size={16} aria-hidden="true" />
          </motion.button>
          <motion.button
            type="button"
            aria-label={`Move ${provider.name} down`}
            title={
              canReorder
                ? `Move ${provider.name} down`
                : "Clear filter to reorder"
            }
            disabled={!canReorder || index === total - 1}
            onClick={() => onMove(provider.id, 1)}
            whileTap={{ scale: 0.94, transition: SPRING_SNAPPY }}
            className={iconButtonClass}
          >
            <ChevronDown size={16} aria-hidden="true" />
          </motion.button>
          <button
            type="button"
            aria-label={isEditing ? `Cancel editing ${provider.name}` : `Edit ${provider.name}`}
            aria-expanded={isEditing}
            onClick={() =>
              isEditing ? onCancelEdit() : onEdit(provider.id)
            }
            className={iconButtonClass}
          >
            <Pencil size={16} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={
              isArmedForRemove
                ? `Confirm removing ${provider.name}`
                : `Remove ${provider.name}`
            }
            data-armed={isArmedForRemove}
            onClick={() => onRemoveClick(provider.id)}
            className={iconButtonClass}
          >
            {isArmedForRemove ? (
              <span className="px-1 text-xs text-ink">Remove?</span>
            ) : (
              <X size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {isEditing && (
        <div className="mt-3 rounded-card border border-hairline bg-surface-2 p-3">
          <ProviderForm
            key={provider.id}
            initial={{
              name: provider.name,
              badge: provider.badge ?? "",
              movieTemplate: provider.movieTemplate,
              tvTemplate: provider.tvTemplate,
              sandboxBypass: provider.sandboxBypass ?? false,
            }}
            submitLabel="Save"
            onSubmit={(values) => onSave(provider.id, values)}
            onCancel={onCancelEdit}
          />
        </div>
      )}
    </motion.div>
  );
}

function SourcesPanel({ onClose }: { onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const isDesktop = useSyncExternalStore(
    subscribeDesktop,
    () => DESKTOP_QUERY.matches,
  );

  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const addProvider = useAppStore((state) => state.addProvider);
  const updateProvider = useAppStore((state) => state.updateProvider);
  const removeProvider = useAppStore((state) => state.removeProvider);
  const toggleProviderEnabled = useAppStore(
    (state) => state.toggleProviderEnabled,
  );
  const moveProvider = useAppStore((state) => state.moveProvider);
  const resetProviders = useAppStore((state) => state.resetProviders);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const pushToast = useToastStore((state) => state.pushToast);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [armedRemoveId, setArmedRemoveId] = useState<string | null>(null);
  const [armedReset, setArmedReset] = useState(false);
  const [search, setSearch] = useState("");
  const [addFormKey, setAddFormKey] = useState(0);

  const trimmed = search.trim().toLowerCase();
  const filteredProviders = useMemo(() => {
    if (!trimmed) {
      return providers;
    }
    return providers.filter(
      (provider) =>
        provider.name.toLowerCase().includes(trimmed) ||
        (provider.badge?.toLowerCase().includes(trimmed) ?? false) ||
        provider.movieTemplate.toLowerCase().includes(trimmed) ||
        provider.tvTemplate.toLowerCase().includes(trimmed),
    );
  }, [providers, trimmed]);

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
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (canvas) {
        canvas.style.overflow = previousOverflow;
      }
      previouslyFocused?.focus();
    };
  }, [onClose]);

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

  const submitAdd = (values: ProviderFormValues) => {
    addProvider({
      id: crypto.randomUUID(),
      name: values.name,
      badge: values.badge || null,
      movieTemplate: values.movieTemplate,
      tvTemplate: values.tvTemplate,
      enabled: true,
      sandboxBypass: values.sandboxBypass,
    });
    setAddFormKey((key) => key + 1);
  };

  const submitEdit = (id: string, values: ProviderFormValues) => {
    updateProvider(id, {
      name: values.name,
      badge: values.badge || null,
      movieTemplate: values.movieTemplate,
      tvTemplate: values.tvTemplate,
      sandboxBypass: values.sandboxBypass,
    });
    setEditingId(null);
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center bg-canvas/70 p-4 max-lg:items-end max-lg:p-0"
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
        aria-label="Streaming sources"
        className="cx-sources material-modal flex max-h-[80vh] w-[560px] max-w-[calc(100vw-3rem)] flex-col overflow-hidden rounded-[24px] max-lg:h-[92dvh] max-lg:max-h-[92dvh] max-lg:w-full max-lg:max-w-none max-lg:rounded-t-[24px] max-lg:rounded-b-none"
        variants={dialogVariants(isDesktop)}
        initial="initial"
        animate="animate"
        exit="exit"
        onKeyDown={onPanelKeyDown}
      >
        <div className="shrink-0 border-b border-hairline px-5 pb-4 pt-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-ink">
                Streaming sources
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-2.5">
                <p className="text-xs text-ink-dim [@media(pointer:coarse)]:hidden">
                  {providers.filter((provider) => provider.enabled).length} of{" "}
                  {providers.length} enabled. Order sets the bar sequence.
                </p>
                <button
                  type="button"
                  data-action={armedReset ? "danger" : "secondary"}
                  onClick={() => {
                    if (armedReset) {
                      resetProviders();
                      setArmedReset(false);
                      setEditingId(null);
                      setArmedRemoveId(null);
                      pushToast({
                        title: "Sources reset to defaults",
                        tone: "success",
                      });
                    } else {
                      setArmedReset(true);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-ctl border px-2.5 py-1 text-xs font-medium transition-colors duration-[250ms] ease-in-out [@media(pointer:coarse)]:min-h-11 ${
                    armedReset
                      ? "border-white/30 bg-white/10 text-ink"
                      : "border-hairline text-ink-dim hover:border-white/20 hover:text-ink"
                  }`}
                >
                  <RotateCcw size={12} aria-hidden="true" />
                  {armedReset ? "Confirm reset?" : "Reset defaults"}
                </button>
                {armedReset && (
                  <button
                    type="button"
                    onClick={() => setArmedReset(false)}
                    className="text-xs text-ink-dim underline underline-offset-2 hover:text-ink [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11"
                  >
                    Cancel
                  </button>
                )}
              </div>
              <p className="mt-1.5 max-w-90 text-sm text-ink-dim">
                Choose a default player or reorder your sources.
              </p>
            </div>
            <button
              type="button"
              autoFocus
              aria-label="Close streaming sources"
              onClick={onClose}
              className="grid place-items-center rounded-ctl p-1.5 text-ink-dim transition-colors duration-[250ms] ease-in-out hover:bg-surface-2 hover:text-ink [@media(pointer:coarse)]:size-11"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-ctl border border-hairline bg-canvas/80 px-3 focus-within:border-white/60 focus-within:ring-2 focus-within:ring-white/50">
            <Search
              size={14}
              aria-hidden="true"
              className="shrink-0 text-ink-dim"
            />
            <label htmlFor="sources-filter" className="sr-only">
              Filter streaming sources
            </label>
            <input
              id="sources-filter"
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={`Filter ${providers.length} sources by name, badge, or host...`}
              className="w-full bg-transparent py-2 text-sm text-ink placeholder:text-ink-dim focus:outline-none [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:text-base"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label="Clear source filter"
                className="grid size-7 shrink-0 place-items-center rounded-full text-ink-dim transition-colors duration-[250ms] ease-in-out hover:text-ink [@media(pointer:coarse)]:size-11"
              >
                <X size={13} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-4 [@media(pointer:coarse)]:pb-4">
          {providers.length === 0 ? (
            <p className="py-6 text-sm text-ink-dim">
              No sources yet. Add one below.
            </p>
          ) : filteredProviders.length === 0 ? (
            <div className="py-6 text-center">
              <p className="text-sm text-ink-dim">
                No sources match &ldquo;{search.trim()}&rdquo;.
              </p>
              <button
                type="button"
                onClick={() => setSearch("")}
                className="mt-2 rounded-ctl border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-[250ms] ease-in-out hover:bg-surface-2 [@media(pointer:coarse)]:min-h-11"
              >
                Clear filter
              </button>
            </div>
          ) : (
            <motion.div
              variants={rowStagger}
              initial="hidden"
              animate="show"
              className="space-y-3"
            >
              {filteredProviders.map((provider, index) => (
                <ProviderRow
                  key={provider.id}
                  provider={provider}
                  index={index}
                  total={filteredProviders.length}
                  canReorder={!trimmed}
                  isDefault={activeProviderId === provider.id}
                  isEditing={editingId === provider.id}
                  isArmedForRemove={armedRemoveId === provider.id}
                  onEdit={setEditingId}
                  onCancelEdit={() => setEditingId(null)}
                  onRemoveClick={(id) => {
                    if (armedRemoveId === id) {
                      removeProvider(id);
                      setArmedRemoveId(null);
                      if (editingId === id) {
                        setEditingId(null);
                      }
                    } else {
                      setArmedRemoveId(id);
                    }
                  }}
                  onToggle={toggleProviderEnabled}
                  onMove={moveProvider}
                  onSetDefault={setActiveProvider}
                  onSave={submitEdit}
                />
              ))}
            </motion.div>
          )}
          <div className="pt-4 [@media(pointer:coarse)]:mt-2 [@media(pointer:coarse)]:border-t [@media(pointer:coarse)]:border-hairline">
            <h3 className="font-display text-sm font-semibold text-ink">
              Add source
            </h3>
            <div className="mt-3">
              <ProviderForm
                key={addFormKey}
                initial={{
                  name: "",
                  badge: "",
                  movieTemplate: "",
                  tvTemplate: "",
                  sandboxBypass: false,
                }}
                submitLabel="Add source"
                onSubmit={submitAdd}
              />
            </div>
          </div>
        </div>
        <div className="hidden shrink-0 items-center justify-between gap-3 border-t border-hairline px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 [@media(pointer:coarse)]:flex">
          <p className="text-xs text-ink-dim">
            {providers.filter((provider) => provider.enabled).length} of{" "}
            {providers.length} enabled
          </p>
          <button
            type="button"
            onClick={onClose}
            data-action="primary"
            className="rounded-ctl bg-accent px-4 py-2 text-sm font-semibold text-canvas [@media(pointer:coarse)]:min-h-11"
          >
            Done
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default function SourcesModal() {
  const sourcesOpen = useUIStore((state) => state.sourcesOpen);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);

  const close = useCallback(() => setSourcesOpen(false), [setSourcesOpen]);

  return (
    <AnimatePresence>
      {sourcesOpen && <SourcesPanel key="sources-modal" onClose={close} />}
    </AnimatePresence>
  );
}
