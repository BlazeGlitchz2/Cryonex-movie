import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pin,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { createPortal } from "react-dom";
import {
  BACKDROP_FADE,
  dialogVariants,
} from "../../services/motion";
import {
  readRecentServers,
  recordRecentServer,
} from "../../services/recentServers";
import { orderByPrimary } from "../../services/serverOrder";
import { useAppearanceStore } from "../../store/useAppearanceStore";
import { isPrimaryProvider, useAppStore } from "../../store/useAppStore";
import { useProfileStore } from "../../store/useProfileStore";
import { useUIStore } from "../../store/useUIStore";
import type { StreamProvider } from "../../types/media";

interface ServerSwitchSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectProvider?: (id: string) => void;
  activeOverrideId?: string;
  eligibleProviderIds?: string[];
}

export function ServerSwitchSheet({ open, onClose, onSelectProvider, activeOverrideId, eligibleProviderIds }: ServerSwitchSheetProps) {
  return createPortal(
    <AnimatePresence>
      {open && <SheetSurface onClose={onClose} onSelectProvider={onSelectProvider} activeOverrideId={activeOverrideId} eligibleProviderIds={eligibleProviderIds} />}
    </AnimatePresence>,
    document.body,
  );
}

function SheetSurface({ onClose, onSelectProvider, activeOverrideId, eligibleProviderIds }: Omit<ServerSwitchSheetProps, "open">) {
  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);
  const activeProfileId = useProfileStore((state) => state.activeProfileId);
  const compatibilityMode = useAppearanceStore(
    (state) => state.compatibilityMode,
  );

  const [search, setSearch] = useState("");
  const [recentIds, setRecentIds] = useState<string[]>(() =>
    readRecentServers(activeProfileId),
  );

  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const headingId = useId();

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    // focus the panel, not the search field, so touch opening never summons the keyboard
    panelRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previouslyFocused?.focus();
    };
  }, []);

  const enabled = useMemo(
    () => providers.filter((provider) => provider.enabled && (!eligibleProviderIds || eligibleProviderIds.includes(provider.id))),
    [providers, eligibleProviderIds],
  );
  const active =
    enabled.find((provider) => provider.id === (activeOverrideId ?? activeProviderId)) ?? enabled[0];
  const activeSandboxOff =
    compatibilityMode || (active?.sandboxBypass ?? false);
  const orderedEnabled = useMemo(() => orderByPrimary(enabled), [enabled]);
  const showSearch = enabled.length > 6;

  const recentProviders = useMemo(
    () =>
      recentIds
        .map((id) => enabled.find((provider) => provider.id === id))
        .filter(
          (provider): provider is StreamProvider =>
            provider !== undefined && !isPrimaryProvider(provider.id),
        ),
    [recentIds, enabled],
  );

  const trimmed = search.trim().toLowerCase();
  const filtered = useMemo(() => {
    if (!trimmed) {
      return enabled;
    }
    return enabled.filter(
      (provider) =>
        provider.name.toLowerCase().includes(trimmed) ||
        (provider.badge?.toLowerCase().includes(trimmed) ?? false),
    );
  }, [enabled, trimmed]);

  const primaryProviders = useMemo(
    () => filtered.filter((provider) => isPrimaryProvider(provider.id)),
    [filtered],
  );
  const secondaryProviders = useMemo(
    () => filtered.filter((provider) => !isPrimaryProvider(provider.id)),
    [filtered],
  );

  const selectProvider = (id: string) => {
    if (onSelectProvider) onSelectProvider(id);
    else {
      setActiveProvider(id);
      recordRecentServer(id);
    }
    onClose();
  };

  const cycleServer = (delta: -1 | 1) => {
    if (orderedEnabled.length < 2) {
      return;
    }
    const index = orderedEnabled.findIndex(
      (provider) => provider.id === (active?.id ?? activeProviderId),
    );
    const baseIndex = index === -1 ? 0 : index;
    const next =
      orderedEnabled[
        (baseIndex + delta + orderedEnabled.length) % orderedEnabled.length
      ];
    setActiveProvider(next.id);
    recordRecentServer(next.id);
    setRecentIds(readRecentServers(activeProfileId));
  };

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      onClose();
      return;
    }
    if (event.key !== "Tab") {
      return;
    }
    event.stopPropagation();
    const focusables = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>(
        "button, input, select, [href]",
      ) ?? [],
    ).filter((el) => !el.hasAttribute("disabled"));
    if (focusables.length === 0) {
      return;
    }
    event.preventDefault();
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

  const clearSearch = () => {
    setSearch("");
    searchRef.current?.focus();
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "ArrowDown") {
      return;
    }
    event.preventDefault();
    listRef.current?.querySelector<HTMLButtonElement>("button")?.focus();
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-md landscape:items-center landscape:p-6"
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
        aria-labelledby={headingId}
        tabIndex={-1}
        variants={dialogVariants(false)}
        initial="initial"
        animate="animate"
        exit="exit"
        onKeyDown={onPanelKeyDown}
        className="source-sheet material-modal flex max-h-[88dvh] w-full flex-col overflow-hidden rounded-t-[24px] outline-none landscape:max-h-[86dvh] landscape:max-w-[680px] landscape:rounded-hero"
      >
        <div className="shrink-0 border-b border-hairline px-5 pb-3 pt-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                <h2
                  id={headingId}
                  className="font-display text-lg font-bold text-ink"
                >
                  Servers
                </h2>
                <span className="text-[11px] font-medium text-ink-dim">
                  {enabled.length} enabled
                </span>
              </div>
              <div className="mt-1.5 flex min-w-0 flex-wrap items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={`size-1.5 shrink-0 rounded-full ${
                    active ? "bg-emerald" : "bg-white/20"
                  }`}
                />
                <span className="min-w-0 truncate text-sm font-semibold text-ink">
                  {active ? active.name : "No server"}
                </span>
                {active?.badge && (
                  <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-ink-dim">
                    {active.badge}
                  </span>
                )}
                {active && activeSandboxOff && (
                  <span
                    title="Runs without sandbox"
                    className="shrink-0 rounded-full border border-hairline px-1.5 py-px text-[10px] leading-tight text-ink-dim"
                  >
                    no sandbox
                  </span>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {enabled.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => cycleServer(-1)}
                    aria-label="Previous server"
                    title="Previous server"
                    className="grid size-11 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink"
                  >
                    <ChevronLeft size={18} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => cycleServer(1)}
                    aria-label="Next server"
                    title="Next server"
                    className="grid size-11 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink"
                  >
                    <ChevronRight size={18} aria-hidden="true" />
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close server picker"
                className="grid size-11 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>

        <div
          ref={listRef}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-4"
        >
          {primaryProviders.length > 0 && (
            <section aria-label="Primary servers" className="mb-4">
              <p className="mb-2 flex items-center gap-1.5 px-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                <Pin size={11} aria-hidden="true" />
                Primary
              </p>
              <div className="grid grid-cols-2 gap-2">
                {primaryProviders.map((provider) => {
                  const isSelected = provider.id === active?.id;
                  const isSandboxOff =
                    compatibilityMode || (provider.sandboxBypass ?? false);
                  const hasMeta = Boolean(provider.badge) || isSandboxOff;
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectProvider(provider.id)}
                      className={`flex min-h-20 flex-col items-start justify-between gap-2 rounded-ctl border px-3.5 py-3 text-left transition-colors duration-[250ms] ease-smooth ${
                        isSelected
                          ? "border-emerald/55 bg-emerald/[0.08] text-ink"
                          : "border-white/15 bg-white/[0.05] text-ink hover:border-white/30 hover:bg-white/[0.09]"
                      }`}
                    >
                      <span className="flex w-full items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-base font-semibold">
                          {provider.name}
                        </span>
                        {isSelected && (
                          <Check
                            size={16}
                            aria-hidden="true"
                            className="shrink-0 text-emerald"
                          />
                        )}
                      </span>
                      {hasMeta && (
                        <span className="flex flex-wrap items-center gap-1.5">
                          {provider.badge && (
                            <span className="rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-ink-dim">
                              {provider.badge}
                            </span>
                          )}
                          {isSandboxOff && (
                            <span
                              title="Runs without sandbox"
                              className="rounded-full border border-hairline px-1.5 py-px text-[10px] leading-tight text-ink-dim"
                            >
                              no sandbox
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {recentProviders.length > 0 && (
            <section aria-label="Recent servers" className="mb-4">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                Recent
              </p>
              <div className="flex gap-1.5 overflow-x-auto overscroll-x-contain pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {recentProviders.map((provider) => {
                  const isSelected = provider.id === active?.id;
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectProvider(provider.id)}
                      className={`flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition-colors duration-[250ms] ease-smooth ${
                        isSelected
                          ? "border-emerald/55 bg-emerald/[0.08] text-ink"
                          : "border-hairline bg-white/[0.03] text-ink-dim hover:border-white/20 hover:text-ink"
                      }`}
                    >
                      {isSelected && (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className="shrink-0 text-emerald"
                        />
                      )}
                      {provider.name}
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {showSearch ? (
            <div className="mb-3 flex min-h-11 items-center gap-2 rounded-ctl border border-hairline bg-white/[0.04] px-3 focus-within:border-white/60 focus-within:ring-2 focus-within:ring-white/50">
              <Search
                size={16}
                aria-hidden="true"
                className="shrink-0 text-ink-dim"
              />
              <label htmlFor={`${headingId}-filter`} className="sr-only">
                Filter servers
              </label>
              <input
                id={`${headingId}-filter`}
                ref={searchRef}
                type="text"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder={`Filter ${enabled.length} servers...`}
                className="min-w-0 w-full bg-transparent text-base text-ink placeholder:text-ink-dim focus:outline-none"
              />
              {search && (
                <button
                  type="button"
                  onClick={clearSearch}
                  aria-label="Clear filter"
                  className="grid size-11 shrink-0 place-items-center rounded-full text-ink-dim transition-colors duration-[250ms] ease-smooth hover:text-ink"
                >
                  <X size={15} aria-hidden="true" />
                </button>
              )}
            </div>
          ) : (
            <p className="mb-3 px-1 text-xs text-ink-dim">
              {enabled.length} server{enabled.length === 1 ? "" : "s"}
            </p>
          )}

          {enabled.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-ink-dim">
              No servers enabled. Turn one on in Manage sources.
            </p>
          ) : filtered.length === 0 ? (
            <div className="px-2 py-6 text-center">
              <p className="text-sm text-ink-dim">
                No servers match &ldquo;{search.trim()}&rdquo;.
              </p>
              <button
                type="button"
                onClick={clearSearch}
                className="mt-3 min-h-11 rounded-ctl border border-hairline px-4 text-sm font-medium text-ink transition-colors duration-[250ms] ease-smooth hover:bg-white/[0.08]"
              >
                Clear filter
              </button>
            </div>
          ) : secondaryProviders.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-ink-dim">
              Primary servers are pinned above.
            </p>
          ) : (
            <section aria-label="All servers">
              <p className="mb-2 px-0.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-dim">
                All servers
              </p>
              <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2">
                {secondaryProviders.map((provider) => {
                  const isSelected = provider.id === active?.id;
                  const isSandboxOff =
                    compatibilityMode || (provider.sandboxBypass ?? false);
                  return (
                    <button
                      key={provider.id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => selectProvider(provider.id)}
                      className={`flex min-h-12 w-full items-center gap-2.5 rounded-ctl border px-3 py-2.5 text-left text-sm transition-colors duration-[250ms] ease-smooth ${
                        isSelected
                          ? "border-emerald/55 bg-emerald/[0.08] text-ink"
                          : "border-hairline bg-white/[0.03] text-ink-dim hover:border-white/20 hover:bg-white/[0.08] hover:text-ink"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`size-1.5 shrink-0 rounded-full ${
                          isSelected ? "bg-emerald" : "bg-white/20"
                        }`}
                      />
                      <span className="min-w-0 flex-1 truncate font-medium">
                        {provider.name}
                      </span>
                      {provider.badge && (
                        <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] font-normal text-ink-dim">
                          {provider.badge}
                        </span>
                      )}
                      {isSandboxOff && (
                        <span
                          title="Runs without sandbox"
                          className="shrink-0 rounded-full border border-hairline px-1.5 py-px text-[10px] leading-tight text-ink-dim"
                        >
                          no sandbox
                        </span>
                      )}
                      {isSelected && (
                        <Check
                          size={14}
                          aria-hidden="true"
                          className="shrink-0 text-emerald"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          )}
        </div>

        <div className="shrink-0 border-t border-hairline px-5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <button
            type="button"
            onClick={() => {
              setSourcesOpen(true);
              onClose();
            }}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-ctl border border-hairline bg-white/[0.06] px-4 text-sm font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1]"
          >
            <SlidersHorizontal size={16} aria-hidden="true" />
            Manage sources
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

export default ServerSwitchSheet;
