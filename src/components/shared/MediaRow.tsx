import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router-dom";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_CARD,
  SPRING_SNAPPY,
} from "../../services/motion";
import type { MediaItem } from "../../types/media";
import { DwellSlot, MediaCard } from "./MediaCard";

const STAGGER_STEP = 0.032;
const STAGGER_CAP = 6;
const LAUNCH_WINDOW_MS = 1200;

interface MediaRowProps {
  title: string;
  items: MediaItem[];
  loading?: boolean;
  error?: string | null;
  hideWhenEmpty?: boolean;
  entranceDelay?: number;
  actionTo?: string;
  ranked?: boolean;
  onRetry?: () => void;
}

function RowHeader({ title, actionTo }: { title: string; actionTo?: string }) {
  const inner = (
    <>
      <span>{title}</span>
      {actionTo && <ChevronRight
        size={16}
        aria-hidden="true"
        className="text-ink-dim transition-transform duration-250 ease-in-out group-hover/hdr:translate-x-0.5 group-hover/hdr:text-ink"
      />}
    </>
  );

  if (actionTo) {
    return (
      <h2>
        <Link
          to={actionTo}
          className="group/hdr inline-flex items-center gap-1 font-display text-lg font-semibold text-ink transition-colors duration-250 hover:text-white"
        >
          {inner}
        </Link>
      </h2>
    );
  }

  return (
    <h2 className="flex items-center gap-1 font-display text-lg font-semibold text-ink">
      {inner}
    </h2>
  );
}

export function MediaRow({
  title,
  items,
  loading = false,
  error = null,
  hideWhenEmpty = true,
  entranceDelay = 0,
  actionTo,
  ranked = false,
  onRetry,
}: MediaRowProps) {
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
    const observer = new ResizeObserver(scheduleUpdate);
    observer.observe(el);
    el.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    return () => {
      if (raf !== 0) cancelAnimationFrame(raf);
      observer.disconnect();
      el.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
    };
  }, [items]);

  const scrollToCard = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    const first = el.children[0] as HTMLElement | undefined;
    const second = el.children[1] as HTMLElement | undefined;
    if (!first || !second) return;
    const stride = second.offsetLeft - first.offsetLeft;
    const perPage = Math.max(1, Math.floor(el.clientWidth / stride));
    el.scrollBy({
      left: direction * perPage * stride,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
    });
  };

  if (error) {
    return (
      <section>
        <RowHeader title={title} actionTo={actionTo} />
        <p className="mt-3 text-sm text-ink-dim">
          {error}{" "}
          {onRetry ? (
            <button data-action="quiet" type="button" onClick={onRetry} className="font-semibold text-ink underline underline-offset-2">Try again</button>
          ) : "Check your connection and reload the page."}
        </p>
      </section>
    );
  }

  if (loading) {
    return (
      <section>
        <RowHeader title={title} actionTo={actionTo} />
        <div className="mt-4 flex gap-4 overflow-hidden md:gap-5 lg:gap-4" aria-hidden="true">
          {Array.from({ length: 6 }, (_, i) => (
            <div
              key={i}
              className="shimmer aspect-[2/3] w-[140px] shrink-0 rounded-card border border-hairline sm:w-[152px] md:w-[164px] lg:w-40"
            />
          ))}
        </div>
      </section>
    );
  }

  if (items.length === 0) {
    if (hideWhenEmpty) return null;
    return (
      <section>
        <RowHeader title={title} actionTo={actionTo} />
        <p className="mt-3 text-sm text-ink-dim">
          Nothing here yet. Titles will appear when TMDB has results for this
          list.
        </p>
      </section>
    );
  }

  return (
    <section>
      <RowHeader title={title} actionTo={actionTo} />
      <div className="relative mt-4">
        <div
          ref={scrollerRef}
          // py-10 -my-10: dwell expansions need vertical breathing room inside
          // the scroll box while the outer rhythm stays net zero
          className="flex snap-x gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain py-10 -my-10 [transform:translateZ(0)] [scrollbar-width:none] md:gap-5 lg:gap-4 [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, index) => (
            <DwellSlot key={`${item.mediaType}-${item.id}`} index={index} onDwell={onDwell}>
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  delay: launchDelay + Math.min(index, STAGGER_CAP) * STAGGER_STEP,
                  duration: 0.32,
                  ease: EXPO_OUT,
                }}
                className="snap-start shrink-0"
              >
                <motion.div
                  animate={{
                    x:
                      dwellIndex === null || index === dwellIndex
                        ? 0
                        : index < dwellIndex
                          ? -22
                          : 22,
                  }}
                  transition={SPRING_CARD}
                >
                  <MediaCard
                    item={item}
                    caption
                    rank={ranked ? index + 1 : undefined}
                    className="w-[140px] shrink-0 sm:w-[152px] md:w-[164px] lg:w-40"
                  />
                </motion.div>
              </motion.div>
            </DwellSlot>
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
              data-action="icon"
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
              data-action="icon"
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

export default MediaRow;
