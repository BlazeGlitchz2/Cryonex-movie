import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { MediaCard } from "../components/shared/MediaCard";
import {
  queryErrorMessage,
  standardQueryOptions,
} from "../components/shared/MediaRow";
import { fetchTrendingAll, fetchUpcomingMovies } from "../services/tmdb";
import { EXPO_OUT, SPRING_SNAPPY } from "../services/motion";
import type { MediaItem } from "../types/media";

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;

const POSTER_GRID =
  "mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6";

type FeedTab = "all" | "trending" | "upcoming";

const TABS: { id: FeedTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending Now" },
  { id: "upcoming", label: "Coming Soon" },
];

function TabControl({
  value,
  onChange,
}: {
  value: FeedTab;
  onChange: (next: FeedTab) => void;
}) {
  const buttonsRef = useRef(new Map<FeedTab, HTMLButtonElement>());

  const move = (direction: 1 | -1) => {
    const index = TABS.findIndex((tab) => tab.id === value);
    const next = TABS[(index + direction + TABS.length) % TABS.length];
    onChange(next.id);
    buttonsRef.current.get(next.id)?.focus();
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      move(1);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      move(-1);
    }
  };

  return (
    <div
      role="radiogroup"
      aria-label="Filter New and Popular"
      onKeyDown={onKeyDown}
      className="material-card inline-flex max-w-full rounded-ctl p-0.5 max-sm:overflow-x-auto max-sm:[scrollbar-width:none] max-sm:[&::-webkit-scrollbar]:hidden"
    >
      {TABS.map((tab) => {
        const active = tab.id === value;
        return (
          <motion.button
            key={tab.id}
            ref={(el) => {
              if (el) {
                buttonsRef.current.set(tab.id, el);
              } else {
                buttonsRef.current.delete(tab.id);
              }
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            whileTap={{ scale: 0.96 }}
            transition={SPRING_SNAPPY}
            onClick={() => onChange(tab.id)}
            className="relative rounded-ctl px-3.5 py-1.5 text-xs transition-colors duration-250 ease-in-out max-lg:min-h-11 max-lg:px-4 max-lg:text-sm [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:px-4 [@media(pointer:coarse)]:text-sm max-sm:shrink-0"
          >
            {active && (
              <motion.span
                layoutId="new-popular-tab"
                aria-hidden="true"
                transition={SPRING_SNAPPY}
                className="absolute inset-0 rounded-ctl border border-white/10 bg-surface-2"
              />
            )}
            <span
              className={`relative font-medium ${active ? "text-ink" : "text-ink-dim"}`}
            >
              {tab.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="flex items-center gap-1 font-display text-lg font-semibold text-ink">
        {title}
        <ChevronRight size={16} aria-hidden="true" className="text-ink-dim" />
      </h2>
      {count !== undefined && (
        <span className="text-xs text-ink-dim">
          {count} title{count === 1 ? "" : "s"}
        </span>
      )}
    </div>
  );
}

function PosterGrid({
  items,
  pending,
  error,
  emptyText,
  onRetry,
}: {
  items: MediaItem[];
  pending: boolean;
  error: string | null;
  emptyText: string;
  onRetry: () => void;
}) {
  if (error) {
    return (
      <p className="mt-3 text-sm text-ink-dim">
        Could not load this section. {error}{" "}
        <button
          type="button"
          onClick={onRetry}
          className="font-semibold text-ink underline underline-offset-2 transition-colors duration-250 ease-in-out hover:text-white"
        >
          Try again
        </button>
      </p>
    );
  }

  if (pending) {
    return (
      <div className={POSTER_GRID} aria-hidden="true">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="shimmer aspect-[2/3] rounded-card" />
        ))}
      </div>
    );
  }

  if (items.length === 0) {
    return <p className="mt-3 text-sm text-ink-dim">{emptyText}</p>;
  }

  return (
    <div className={POSTER_GRID}>
      {items.map((item, i) => (
        <motion.div
          key={`${item.mediaType}-${item.id}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: Math.min(i, STAGGER_CAP) * STAGGER_STEP,
            duration: 0.3,
            ease: EXPO_OUT,
          }}
        >
          <MediaCard item={item} className="w-full" />
        </motion.div>
      ))}
    </div>
  );
}

export function NewAndPopularPage() {
  const [tab, setTab] = useState<FeedTab>("all");
  const trending = useQuery({
    queryKey: ["trending"],
    queryFn: fetchTrendingAll,
    ...standardQueryOptions,
  });
  const upcoming = useQuery({
    queryKey: ["upcoming-movies"],
    queryFn: fetchUpcomingMovies,
    ...standardQueryOptions,
  });

  return (
    <div className="space-y-8 px-4 pb-10 pt-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="font-display text-2xl font-extrabold text-ink">
          New &amp; Popular
        </h1>
        <TabControl value={tab} onChange={setTab} />
      </div>

      {(tab === "all" || tab === "trending") && (
        <section>
          <SectionHeader
            title="Trending Now"
            count={trending.data?.length}
          />
          <PosterGrid
            items={trending.data ?? []}
            pending={trending.isPending}
            error={queryErrorMessage(trending.error)}
            emptyText="TMDB has no trending titles right now. Check back later."
            onRetry={() => trending.refetch()}
          />
        </section>
      )}

      {(tab === "all" || tab === "upcoming") && (
        <section>
          <SectionHeader
            title="Coming Soon"
            count={upcoming.data?.length}
          />
          <PosterGrid
            items={upcoming.data ?? []}
            pending={upcoming.isPending}
            error={queryErrorMessage(upcoming.error)}
            emptyText="TMDB lists no upcoming movies right now. Check back later."
            onRetry={() => upcoming.refetch()}
          />
        </section>
      )}
    </div>
  );
}

export default NewAndPopularPage;
