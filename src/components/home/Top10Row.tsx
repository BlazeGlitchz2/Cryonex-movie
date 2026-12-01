import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
} from "../../services/motion";
import type { MediaItem } from "../../types/media";
import { DwellSlot, MediaCard } from "../shared/MediaCard";

const CARD_WIDTH = 160;
const NUMERAL_HANG = 64;
const TILE_WIDTH = CARD_WIDTH + NUMERAL_HANG;

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;
const LAUNCH_WINDOW_MS = 1200;

function Numeral({ rank, delay }: { rank: number; delay: number }) {
  return (
    <motion.span
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: delay + 0.03, duration: 0.36, ease: EXPO_OUT }}
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[-22px] left-0 select-none font-display text-[146px] font-extrabold leading-none"
      style={{
        WebkitTextStroke: "2.5px rgba(245,245,247,0.48)",
        color: "transparent",
      }}
    >
      {rank}
    </motion.span>
  );
}

interface Top10RowProps {
  title: string;
  items: MediaItem[];
  loading?: boolean;
  error?: string | null;
  entranceDelay?: number;
}

function RowHeader({ title }: { title: string }) {
  return (
    <h2 className="flex items-center gap-1 font-display text-lg font-semibold text-ink">
      {title}
      <ChevronRight size={16} aria-hidden="true" className="text-ink-dim" />
    </h2>
  );
}

function Top10Tile({
  item,
  rank,
  index,
  entranceDelay,
  dwellShift,
  onDwell,
}: {
  item: MediaItem;
  rank: number;
  index: number;
  entranceDelay: number;
  dwellShift: number;
  onDwell: (index: number, active: boolean) => void;
}) {
  const delay =
    entranceDelay + Math.min(index, STAGGER_CAP) * STAGGER_STEP;
  return (
    <DwellSlot index={index} onDwell={onDwell}>
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay, duration: 0.32, ease: EXPO_OUT }}
        className="relative shrink-0 snap-start"
        style={{ width: TILE_WIDTH }}
      >
        <motion.div
          animate={{ x: dwellShift }}
          transition={SPRING_CARD}
          className="relative"
        >
          <Numeral rank={rank} delay={delay} />
          <div className="relative z-10 ml-16">
            <MediaCard item={item} />
          </div>
        </motion.div>
      </motion.div>
    </DwellSlot>
  );
}

export function Top10Row({
  title,
  items,
  loading = false,
  error = null,
  entranceDelay = 0,
}: Top10RowProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);
  const [dwellIndex, setDwellIndex] = useState<number | null>(null);
  const [launchDelay, setLaunchDelay] = useState(entranceDelay);

  useEffect(() => {
    if (entranceDelay === 0) {
      return;
    }
    const timer = window.setTimeout(() => setLaunchDelay(0), LAUNCH_WINDOW_MS);
    return () => window.clearTimeout(timer);
  }, [entranceDelay]);

  const onDwell = useCallback((index: number, active: boolean) => {
    setDwellIndex((current) =>
      active ? index : current === index ? null : current,
    );
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    let raf = 0;
    const update = () => {
      raf = 0;
      setCanLeft(el.scrollLeft > 4);
      setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
    };
    const scheduleUpdate = () => {
      if (raf === 0) {
        raf = requestAnimationFrame(update);
      }
    };
    update();
    el.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [items]);

  const scrollToCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const cards = Array.from(el.children).filter(
      (child): child is HTMLElement => child instanceof HTMLElement,
    );
    const target =
      direction === 1
        ? cards.find(
            (card) => card.offsetLeft > el.scrollLeft + el.clientWidth * 0.5,
          )
        : cards
            .filter(
              (card) => card.offsetLeft < el.scrollLeft - el.clientWidth * 0.5,
            )
            .pop();
    target?.scrollIntoView({
      behavior: "smooth",
      inline: "start",
      block: "nearest",
    });
  };

  if (error) {
    return (
      <section>
        <RowHeader title={title} />
        <p className="mt-3 text-sm text-ink-dim">
          Could not load {title.toLowerCase()}. {error} Check your connection
          and reload the page.
        </p>
      </section>
    );
  }

  if (loading) {
    return (
      <section>
        <RowHeader title={title} />
        <div className="mt-4 flex gap-4 overflow-hidden" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="shimmer aspect-[2/3] shrink-0 rounded-card border border-hairline"
              style={{ width: TILE_WIDTH }}
            />
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) return null;

  return (
    <section>
      <RowHeader title={title} />
      <div className="relative mt-4">
        <div
          ref={scrollerRef}
          className="flex snap-x gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain py-10 -my-10 [transform:translateZ(0)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, index) => (
            <Top10Tile
              key={`${item.mediaType}-${item.id}`}
              item={item}
              rank={index + 1}
              index={index}
              entranceDelay={launchDelay}
              dwellShift={
                dwellIndex === null || index === dwellIndex
                  ? 0
                  : index < dwellIndex
                    ? -22
                    : 22
              }
              onDwell={onDwell}
            />
          ))}
        </div>
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
            canLeft ? "opacity-100" : "opacity-0"
          }`}
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-canvas to-transparent transition-opacity duration-250 ease-in-out ${
            canRight ? "opacity-100" : "opacity-0"
          }`}
        />
        <AnimatePresence>
          {canLeft && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: -4, y: "-50%" }}
              animate={{ opacity: 1, x: 0, y: "-50%" }}
              exit={{ opacity: 0, x: -4, y: "-50%", transition: { duration: 0.14, ease: EXPO_IN } }}
              transition={{ duration: 0.2, ease: EXPO_OUT }}
              whileHover={{
                scale: 1.06,
                transition: SPRING_SNAPPY,
              }}
              whileTap={{
                scale: 0.92,
                transition: SPRING_SNAPPY,
              }}
              onClick={() => scrollToCard(-1)}
              className="touch-hide material-dock absolute -left-3 top-1/2 z-20 grid h-10 w-10 place-items-center rounded-full text-ink transition-colors duration-250 ease-in-out hover:bg-white/15 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
              aria-label={`Scroll ${title} backward`}
            >
              <ChevronLeft size={18} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
        <AnimatePresence>
          {canRight && (
            <motion.button
              type="button"
              initial={{ opacity: 0, x: 4, y: "-50%" }}
              animate={{ opacity: 1, x: 0, y: "-50%" }}
              exit={{ opacity: 0, x: 4, y: "-50%", transition: { duration: 0.14, ease: EXPO_IN } }}
              transition={{ duration: 0.2, ease: EXPO_OUT }}
              whileHover={{
                scale: 1.06,
                transition: SPRING_SNAPPY,
              }}
              whileTap={{
                scale: 0.92,
                transition: SPRING_SNAPPY,
              }}
              onClick={() => scrollToCard(1)}
              className="touch-hide material-dock absolute -right-3 top-1/2 z-20 grid h-10 w-10 place-items-center rounded-full text-ink transition-colors duration-250 ease-in-out hover:bg-white/15 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
              aria-label={`Scroll ${title} forward`}
            >
              <ChevronRight size={18} aria-hidden="true" />
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </section>
  );
}

export default Top10Row;
