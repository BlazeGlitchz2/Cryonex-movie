import { useLayoutEffect, useRef, useState } from "react";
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
    const distance = Math.max(240, scroller.clientWidth * 0.75) * direction;
    scroller.scrollBy({ left: distance, behavior: "smooth" });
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
            className="absolute left-0 top-8 z-10 hidden size-9 place-items-center rounded-full border border-white/25 [@media(pointer:coarse)]:size-11 bg-surface/90 text-ink backdrop-blur-md transition-colors duration-[250ms] ease-smooth hover:border-white/60 lg:grid"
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
        className="flex gap-4 overflow-x-auto overflow-y-hidden overscroll-x-contain pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cast.map((member) => (
          <motion.figure
            key={member.id}
            variants={rise}
            className="group w-24 shrink-0 text-center"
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
                  width={96}
                  height={96}
                  className="h-24 w-24 rounded-full border border-hairline object-cover object-top"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-24 w-24 items-center justify-center rounded-full border border-hairline bg-surface-2 font-display text-2xl text-ink-dim"
                >
                  {member.name.charAt(0).toUpperCase()}
                </div>
              )}
            </motion.div>
            <figcaption className="mt-2">
              <p className="line-clamp-2 text-xs font-medium text-ink">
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
            className="absolute right-0 top-8 z-10 hidden size-9 place-items-center rounded-full border border-white/25 [@media(pointer:coarse)]:size-11 bg-surface/90 text-ink backdrop-blur-md transition-colors duration-[250ms] ease-smooth hover:border-white/60 lg:grid"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
}
