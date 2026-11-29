import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { motion } from "framer-motion";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { SPRING_SNAPPY } from "../../services/motion";
import { useAppearanceStore } from "../../store/useAppearanceStore";
import { useAppStore } from "../../store/useAppStore";
import { useUIStore } from "../../store/useUIStore";

interface ServerDropdownProps {
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
  showCycleButtons?: boolean;
  triggerVariant?: "default" | "overlay";
  onOpenChange?: (open: boolean) => void;
}

export function ServerDropdown({
  side = "bottom",
  align = "end",
  showCycleButtons = false,
  triggerVariant = "default",
  onOpenChange,
}: ServerDropdownProps) {
  const providers = useAppStore((state) => state.providers);
  const activeProviderId = useAppStore((state) => state.activeProviderId);
  const setActiveProvider = useAppStore((state) => state.setActiveProvider);
  const setSourcesOpen = useUIStore((state) => state.setSourcesOpen);
  const compatibilityMode = useAppearanceStore(
    (state) => state.compatibilityMode,
  );

  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const enabled = useMemo(
    () => providers.filter((provider) => provider.enabled),
    [providers],
  );
  const active =
    enabled.find((provider) => provider.id === activeProviderId) ?? enabled[0];
  const activeSandboxOff =
    compatibilityMode || (active?.sandboxBypass ?? false);

  const showSearch = enabled.length > 6;

  useEffect(() => {
    if (!open || !showSearch) {
      return;
    }
    const id = requestAnimationFrame(() => searchRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [open, showSearch]);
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

  const cycleServer = (delta: -1 | 1) => {
    if (enabled.length < 2) {
      return;
    }
    const index = enabled.findIndex(
      (provider) => provider.id === (active?.id ?? activeProviderId),
    );
    const baseIndex = index === -1 ? 0 : index;
    const next = enabled[(baseIndex + delta + enabled.length) % enabled.length];
    setActiveProvider(next.id);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) {
      setSearch("");
    }
    onOpenChange?.(nextOpen);
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      const first = listRef.current?.querySelector<HTMLElement>(
        '[role="menuitemradio"], [role="menuitem"]',
      );
      first?.focus();
      return;
    }
    if (event.key !== "Escape" && event.key !== "Tab") {
      // keep Radix typeahead and arrow roving from stealing focus while typing
      event.stopPropagation();
    }
  };

  const triggerBase =
    triggerVariant === "overlay"
      ? "border-white/15 bg-black/60 backdrop-blur-md hover:border-white/30 hover:bg-black/75"
      : "border-hairline bg-white/[0.06] hover:border-white/20 hover:bg-white/[0.1]";

  return (
    <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5">
      {showCycleButtons && enabled.length > 1 && (
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => cycleServer(-1)}
            aria-label="Previous server"
            title="Previous server"
            className="grid size-8 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink max-lg:size-11"
          >
            <ChevronLeft size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => cycleServer(1)}
            aria-label="Next server"
            title="Next server"
            className="grid size-8 place-items-center rounded-full border border-hairline bg-white/[0.06] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.1] hover:text-ink max-lg:size-11"
          >
            <ChevronRight size={15} aria-hidden="true" />
          </button>
        </div>
      )}

      <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            aria-label={`Server: ${active ? active.name : "No server"}`}
            className={`flex min-h-9 min-w-0 max-w-full items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-[250ms] ease-smooth max-lg:min-h-11 ${triggerBase}`}
          >
            <span
              aria-hidden="true"
              className={`size-1.5 shrink-0 rounded-full ${
                active ? "bg-emerald" : "bg-white/20"
              }`}
            />
            <span className="max-w-[7rem] truncate font-medium text-ink sm:max-w-[9.5rem]">
              {active ? active.name : "No server"}
            </span>
            {active?.badge && (
              <span className="shrink-0 rounded-full bg-white/[0.08] px-2 py-0.5 text-[11px] text-ink-dim">
                {active.badge}
              </span>
            )}
            {active && activeSandboxOff && (
              <span className="shrink-0 rounded-full border border-hairline px-1.5 py-px text-[10px] leading-tight text-ink-dim">
                no sandbox
              </span>
            )}
            <ChevronDown
              size={14}
              aria-hidden="true"
              className={`shrink-0 text-ink-dim transition-transform duration-[250ms] ease-smooth ${
                open ? "rotate-180" : ""
              }`}
            />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            side={side}
            align={align}
            sideOffset={8}
            collisionPadding={12}
            loop
            className="material-modal z-50 w-[min(430px,calc(100vw-2rem))] rounded-hero p-2 shadow-2xl focus-visible:outline-none"
          >
            <motion.div
              initial={{ opacity: 0, y: side === "top" ? 6 : -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={SPRING_SNAPPY}
            >
              {(showSearch || enabled.length > 1) && (
                <div className="mb-2 flex items-center gap-1.5">
                  {showSearch ? (
                    <div className="flex min-h-9 flex-1 items-center gap-2 rounded-ctl border border-hairline bg-white/[0.04] px-2.5 focus-within:border-white/60 focus-within:ring-2 focus-within:ring-white/50 max-lg:min-h-11">
                      <Search
                        size={14}
                        aria-hidden="true"
                        className="shrink-0 text-ink-dim"
                      />
                      <label htmlFor="server-filter-input" className="sr-only">
                        Filter servers
                      </label>
                      <input
                        id="server-filter-input"
                        ref={searchRef}
                        type="text"
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        onKeyDown={onSearchKeyDown}
                        placeholder={`Filter ${enabled.length} servers...`}
                        className="w-full bg-transparent text-xs text-ink placeholder:text-ink-dim focus:outline-none max-lg:text-base"
                      />
                      {search && (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch("");
                            searchRef.current?.focus();
                          }}
                          aria-label="Clear filter"
                          className="grid size-6 shrink-0 place-items-center rounded-full text-ink-dim transition-colors duration-[250ms] ease-smooth hover:text-ink max-lg:size-9"
                        >
                          <X size={13} aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  ) : (
                    <span className="flex-1 px-1.5 text-xs text-ink-dim">
                      {enabled.length} server{enabled.length === 1 ? "" : "s"}
                    </span>
                  )}

                  {enabled.length > 1 && (
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cycleServer(-1)}
                        aria-label="Previous server"
                        title="Previous server"
                        className="grid size-9 place-items-center rounded-ctl border border-hairline bg-white/[0.04] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.08] hover:text-ink max-lg:size-11"
                      >
                        <ChevronLeft size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleServer(1)}
                        aria-label="Next server"
                        title="Next server"
                        className="grid size-9 place-items-center rounded-ctl border border-hairline bg-white/[0.04] text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/[0.08] hover:text-ink max-lg:size-11"
                      >
                        <ChevronRight size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div
                ref={listRef}
                className="max-h-[340px] overflow-y-auto overscroll-contain pr-0.5"
              >
                {enabled.length === 0 ? (
                  <p className="px-2 py-4 text-center text-sm text-ink-dim">
                    No servers enabled. Turn one on in Manage sources.
                  </p>
                ) : filtered.length === 0 ? (
                  <div className="px-2 py-5 text-center">
                    <p className="text-sm text-ink-dim">
                      No servers match &ldquo;{search.trim()}&rdquo;.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearch("");
                        searchRef.current?.focus();
                      }}
                      className="mt-2 rounded-ctl border border-hairline px-3 py-1.5 text-xs font-medium text-ink transition-colors duration-[250ms] ease-smooth hover:bg-white/[0.08] max-lg:min-h-11"
                    >
                      Clear filter
                    </button>
                  </div>
                ) : (
                  <DropdownMenu.RadioGroup
                    value={active?.id ?? ""}
                    onValueChange={setActiveProvider}
                    className="grid grid-cols-1 gap-1.5 sm:grid-cols-2"
                  >
                    {filtered.map((provider) => {
                      const isSelected = provider.id === active?.id;
                      const isSandboxOff =
                        compatibilityMode || (provider.sandboxBypass ?? false);
                      return (
                        <DropdownMenu.RadioItem
                          key={provider.id}
                          value={provider.id}
                          textValue={provider.name}
                          className={`flex min-h-10 cursor-pointer items-center gap-2 rounded-ctl border px-3 py-2 text-left text-sm outline-none transition-colors duration-[250ms] ease-smooth data-[highlighted]:ring-2 data-[highlighted]:ring-white/60 max-lg:min-h-11 ${
                            isSelected
                              ? "border-emerald/55 bg-emerald/[0.08] text-ink data-[highlighted]:border-emerald/75 data-[highlighted]:bg-emerald/[0.12]"
                              : "border-hairline bg-white/[0.03] text-ink-dim data-[highlighted]:border-white/40 data-[highlighted]:bg-white/[0.08] data-[highlighted]:text-ink"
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
                        </DropdownMenu.RadioItem>
                      );
                    })}
                  </DropdownMenu.RadioGroup>
                )}
              </div>

              <DropdownMenu.Separator className="my-1.5 h-px bg-hairline" />

              <DropdownMenu.Item
                onSelect={() => setSourcesOpen(true)}
                className="flex min-h-10 w-full cursor-pointer items-center justify-end gap-2 rounded-ctl px-3 text-xs font-medium text-ink-dim outline-none transition-colors duration-[250ms] ease-smooth data-[highlighted]:bg-white/[0.08] data-[highlighted]:text-ink data-[highlighted]:ring-2 data-[highlighted]:ring-white/60 max-lg:min-h-11"
              >
                <span>Manage sources</span>
                <SlidersHorizontal size={14} aria-hidden="true" />
              </DropdownMenu.Item>
            </motion.div>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
  );
}

export default ServerDropdown;
