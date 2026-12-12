import { useLayoutEffect, useRef, useState } from "react";
import type { KeyboardEvent } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { Variants } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CastMember } from "../../types/media";
import { EXPO_OUT, SPRING_CARD } from "../../services/motion";
import TmdbImage from "../shared/TmdbImage";

const stagger: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.038 } },
};

const rise: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: EXPO_OUT } },
};

const AVATAR =
  "h-24 w-24 rounded-full border border-hairline object-cover object-top md:h-28 md:w-28 lg:h-32 lg:w-32";

const ARROW =
  "absolute top-7 z-10 hidden size-9 place-items-center rounded-full border border-white/25 bg-surface/90 text-ink backdrop-blur-md transition-colors duration-[250ms] ease-smooth hover:border-white/60 [@media(any-pointer:coarse)]:size-11 lg:grid lg:top-10";

export default function CastScroller({ cast }: { cast: CastMember[] }) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const update = () => {
      setEdges({
        left: scroller.scrollLeft > 2,
        right:
          scroller.scrollLeft + scroller.clientWidth <
          scroller.scrollWidth - 2,
      });
    };
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    const observer = new ResizeObserver(update);
    observer.observe(scroller);
    return () => {
      scroller.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, [cast.length]);

  const scrollByPage = (direction: -1 | 1) => {
    const scroller = scrollerRef.current;
    if (!scroller) {
      return;
    }
    const distance = Math.max(280, scroller.clientWidth * 0.8) * direction;
    scroller.scrollBy({ left: distance, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    scrollByPage(event.key === "ArrowLeft" ? -1 : 1);
  };

  return (
    <div className="relative">
      <AnimatePresence initial={false}>
        {edges.left && (
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EXPO_OUT }}
            onClick={() => scrollByPage(-1)}
            aria-label="Scroll cast left"
            className={`${ARROW} left-0`}
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>

      <motion.div
        ref={scrollerRef}
        variants={stagger}
        initial="hidden"
        animate="show"
        tabIndex={0}
        role="region"
        aria-label="Cast"
        onKeyDown={onKeyDown}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-3 [-webkit-overflow-scrolling:touch] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:gap-5"
      >
        {cast.map((member) => (
          <motion.figure
            key={member.id}
            variants={rise}
            className="group w-24 shrink-0 snap-start text-center md:w-28 lg:w-32"
            initial="rest"
            animate="rest"
            whileHover="hover"
          >
            <motion.div
              variants={{
                rest: { scale: 1 },
                hover: { scale: 1.06 },
              }}
              transition={SPRING_CARD}
            >
              {member.profilePath ? (
                <TmdbImage
                  path={member.profilePath}
                  size="w500"
                  alt=""
                  width={128}
                  height={128}
                  className={AVATAR}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className={`${AVATAR} flex items-center justify-center bg-surface-2 font-display text-2xl text-ink-dim`}
                >
                  {member.name.charAt(0).toUpperCase()}
                </div>
              )}
            </motion.div>
            <figcaption className="mt-2">
              <p className="line-clamp-2 text-xs font-medium text-ink md:text-[13px]">
                {member.name}
              </p>
              {member.character && (
                <span className="material-card mt-0.5 block truncate rounded-full px-2 py-0.5 text-[11px] text-ink-dim">
                  {member.character}
                </span>
              )}
            </figcaption>
          </motion.figure>
        ))}
      </motion.div>

      <AnimatePresence initial={false}>
        {edges.right && (
          <motion.button
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: EXPO_OUT }}
            onClick={() => scrollByPage(1)}
            aria-label="Scroll cast right"
            className={`${ARROW} right-0`}
          >
            <ChevronRight size={16} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
