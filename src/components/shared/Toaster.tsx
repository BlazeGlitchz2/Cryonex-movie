import { AnimatePresence, motion } from "framer-motion";
import { Check } from "lucide-react";
import { EXPO_IN, EXPO_OUT, SPRING_SNAPPY } from "../../services/motion";
import { useToastStore } from "../../store/useToastStore";
import { useAppearanceStore } from "../../store/useAppearanceStore";

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const glass = useAppearanceStore((state) => state.glass);

  return (
    <div
      aria-live="polite"
      // top center, below the 56px TopBar: never overlaps the bottom dock,
      // and pointer-events-none means clicks always pass through to the UI
      className="pointer-events-none fixed top-16 left-1/2 z-[300] flex w-full max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col items-center gap-2"
    >
      <AnimatePresence mode="popLayout">
        {toasts.map((toast) => (
          <motion.div
            key={toast.id}
            layout
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.28, ease: EXPO_OUT, layout: SPRING_SNAPPY },
            }}
            exit={{
              opacity: 0,
              y: -8,
              scale: 0.97,
              transition: { duration: 0.16, ease: EXPO_IN },
            }}
            className={`flex items-center gap-2.5 rounded-ctl px-4 py-2.5 text-sm text-ink ${
              glass ? "glass-surface" : "border border-hairline bg-surface"
            }`}
          >
            {toast.tone === "success" ? (
              <Check size={14} aria-hidden="true" className="shrink-0 text-ink" />
            ) : (
              <span
                aria-hidden="true"
                className="h-1.5 w-1.5 shrink-0 rounded-full bg-ink-dim"
              />
            )}
            {toast.title}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export default Toaster;
