import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Film, RefreshCw, RotateCcw } from "lucide-react";
import { Link } from "react-router-dom";
import {
  EXPO_IN,
  EXPO_OUT,
  SPRING_SNAPPY,
  SPRING_STAGE,
} from "../../services/motion";

interface AlternateSource {
  id: string;
  name: string;
}

interface TheaterPlayerProps {
  src: string;
  frameTitle: string;
  providerName: string | null;
  alternates: AlternateSource[];
  onSelectAlternate: (id: string) => void;
  onNextServer?: () => void;
  ambientColor: string | null;
  dimmed: boolean;
  // default true: sandbox keeps popups, top-level redirects and modal ad
  // traps blocked. Per-provider opt-out for sources that refuse to play.
  sandboxed: boolean;
  reloadSignal?: number;
}

const SANDBOX_FLAGS =
  "allow-scripts allow-same-origin allow-forms allow-presentation allow-orientation-lock";

// a load event is the only honest signal a cross-origin frame gives us;
// past this wait the source has stayed silent, so the copy says "may be down"
// instead of claiming a failure we cannot see
const SLOW_AFTER_MS = 8000;

export default function TheaterPlayer({
  src,
  frameTitle,
  providerName,
  alternates,
  onSelectAlternate,
  onNextServer,
  ambientColor,
  dimmed,
  sandboxed,
  reloadSignal = 0,
}: TheaterPlayerProps) {
  const [reloadNonce, setReloadNonce] = useState(0);
  const frameKey = `${src}::${reloadNonce}::${reloadSignal}`;
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [slowKey, setSlowKey] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => setSlowKey(frameKey), SLOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, [frameKey]);

  const slow = slowKey === frameKey;
  const loading = loadedKey !== frameKey;

  return (
    <div className="relative">
      <AnimatePresence>
        {ambientColor && (
          <motion.div
            key={ambientColor}
            aria-hidden="true"
            className="pointer-events-none absolute -inset-x-24 -top-16 bottom-0 -z-10"
            style={{
              background: `radial-gradient(55% 55% at 50% 35%, ${ambientColor} 0%, transparent 70%)`,
              filter: "blur(120px)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: dimmed ? 0.02 : 0.18 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.75, ease: EXPO_OUT }}
          />
        )}
      </AnimatePresence>
      <motion.div
        initial={{ scale: 0.98, opacity: 0, y: 16 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        transition={SPRING_STAGE}
        className="relative aspect-video w-full overflow-hidden rounded-hero border border-rim bg-canvas shadow-[0_30px_70px_-30px_rgba(0,0,0,0.85)]"
      >
        {/* the screen is the one elevated object in a dark room, the only surface allowed a shadow */}
        <AnimatePresence initial={false}>
          <motion.div
            key={frameKey}
            initial={{ opacity: 0, scale: 0.992 }}
            animate={{ opacity: 1, scale: 1, transition: { duration: 0.36, ease: EXPO_OUT } }}
            exit={{ opacity: 0, transition: { duration: 0.18, ease: EXPO_IN } }}
            className="absolute inset-0"
          >
            {/* sandbox keeps scripts/HLS working while forbidding popups,
                top-level redirects, and modal ad traps that embeds attempt;
                a sandbox-bypass source drops it entirely, flagged in Sources */}
            <iframe
              src={src}
              title={frameTitle}
              referrerPolicy="no-referrer"
              allowFullScreen
              loading="eager"
              sandbox={sandboxed ? SANDBOX_FLAGS : undefined}
              allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
              onLoad={() => setLoadedKey(frameKey)}
              className="h-full w-full border-0"
            />
          </motion.div>
        </AnimatePresence>
        <AnimatePresence>
          {loading && (
            <motion.div
              key="theater-boot"
              aria-live="polite"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, transition: { duration: 0.22, ease: EXPO_OUT } }}
              exit={{ opacity: 0, transition: { duration: 0.16, ease: EXPO_IN } }}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-canvas px-6 text-center"
            >
              <div className="shimmer absolute inset-0" aria-hidden="true" />
              <Film
                size={22}
                aria-hidden="true"
                className="relative text-ink-dim"
              />
              <p className="relative font-display text-lg font-bold text-ink">
                {providerName
                  ? slow
                    ? `${providerName} has not responded yet`
                    : `Connecting to ${providerName}`
                  : "Connecting to the source"}
              </p>
              <p className="relative max-w-md text-sm text-ink-dim">
                {slow
                  ? "This source may be down right now. Pick another one below, it keeps trying in the frame behind this message."
                  : "The player opens inside the frame. Slower sources can take a few seconds."}
              </p>

              <div className="relative mt-1 flex flex-wrap items-center justify-center gap-2">
                {onNextServer && (
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                    onClick={onNextServer}
                    className="flex min-h-10 items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:bg-white/20 [@media(pointer:coarse)]:min-h-11"
                  >
                    <RefreshCw size={14} aria-hidden="true" />
                    Try next server
                  </motion.button>
                )}
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                  onClick={() => setReloadNonce((n) => n + 1)}
                  className="flex min-h-10 items-center gap-2 rounded-full border border-hairline bg-white/5 px-4 py-2 text-sm font-medium text-ink-dim transition-colors duration-[250ms] ease-smooth hover:border-white/20 hover:bg-white/15 hover:text-ink [@media(pointer:coarse)]:min-h-11"
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reload frame
                </motion.button>
              </div>

              {slow && (
                <div className="relative mt-2 flex max-w-lg flex-col items-center gap-2.5">
                  {alternates.length > 0 && (
                    <div
                      role="group"
                      aria-label="Fast alternate servers"
                      className="flex flex-wrap items-center justify-center gap-2"
                    >
                      {alternates.slice(0, 4).map((alternate) => (
                        <motion.button
                          key={alternate.id}
                          type="button"
                          whileTap={{ scale: 0.95, transition: SPRING_SNAPPY }}
                          onClick={() => onSelectAlternate(alternate.id)}
                          className="min-h-10 rounded-full border border-hairline bg-white/[0.06] px-3.5 py-1.5 text-xs font-semibold text-ink transition-colors duration-[250ms] ease-smooth hover:border-white/25 hover:bg-white/15 [@media(pointer:coarse)]:min-h-11"
                        >
                          {alternate.name}
                        </motion.button>
                      ))}
                    </div>
                  )}
                  {sandboxed && (
                    <p className="text-xs leading-relaxed text-ink-dim">
                      Some sources block sandboxed frames. Try switching servers
                      or enabling Compatibility mode in{" "}
                      <Link
                        to="/settings"
                        className="font-medium text-ink underline underline-offset-2 hover:text-white"
                      >
                        Settings
                      </Link>
                      .
                    </p>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
