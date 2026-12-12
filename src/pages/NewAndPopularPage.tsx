import { ChoiceGroup } from "../components/shared/ChoiceGroup";
import { queryErrorMessage, standardQueryOptions } from "../components/shared/catalogueUtils";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { useState } from "react";
import { MediaCard } from "../components/shared/MediaCard";

import { fetchTrendingAll, fetchUpcomingMovies } from "../services/tmdb";
import { EXPO_OUT } from "../services/motion";
import type { MediaItem } from "../types/media";

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;

const POSTER_GRID =
  "catalogue-grid mt-4";

type FeedTab = "all" | "trending" | "upcoming";

const TABS: { id: FeedTab; label: string }[] = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending Now" },
  { id: "upcoming", label: "Coming Soon" },
];

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <h2 className="flex items-center gap-1 font-display text-lg font-semibold text-ink">
        {title}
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
          data-action="quiet"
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
          className="min-w-0"
          key={`${item.mediaType}-${item.id}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            delay: Math.min(i, STAGGER_CAP) * STAGGER_STEP,
            duration: 0.3,
            ease: EXPO_OUT,
          }}
        >
          <MediaCard item={item} caption className="w-full" />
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
    <div className="space-y-8 scope-catalogue">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="catalogue-title">
          New &amp; Popular
        </h1>
        <ChoiceGroup label="Filter New and Popular" options={TABS} value={tab} onChange={setTab} />
      </div>

      {(tab === "all" || tab === "trending") && (
        <section>
          <SectionHeader
            title="Trending this week"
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
