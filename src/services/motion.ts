import type { Transition, Variants } from "framer-motion";

// Motion v3 system: exponential deceleration for arrivals, brisk exits, calibrated springs.
export const EXPO_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const EXPO_IN: [number, number, number, number] = [0.7, 0, 0.84, 0];
export const SMOOTH_EASE: [number, number, number, number] = [0.4, 0, 0.2, 1];

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 32,
  mass: 0.75,
};

export const SPRING_CARD: Transition = {
  type: "spring",
  stiffness: 320,
  damping: 26,
  mass: 0.85,
};

export const SPRING_STAGE: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

export const ROUTE_TRANSITION = {
  initial: { opacity: 0, y: 10, scale: 0.994 },
  animate: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.28, ease: EXPO_OUT },
  },
  exit: {
    opacity: 0,
    y: -6,
    scale: 0.996,
    transition: { duration: 0.16, ease: EXPO_IN },
  },
} as const;

export const BACKDROP_FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: 0.22, ease: EXPO_OUT } },
  exit: { opacity: 0, transition: { duration: 0.16, ease: EXPO_IN } },
} as const;

export function dialogVariants(isDesktop: boolean): Variants {
  return {
    initial: isDesktop
      ? { opacity: 0, scale: 0.96, y: 14 }
      : { opacity: 0, y: 44 },
    animate: isDesktop
      ? {
          opacity: 1,
          scale: 1,
          y: 0,
          transition: SPRING_STAGE,
        }
      : {
          opacity: 1,
          y: 0,
          transition: SPRING_STAGE,
        },
    exit: isDesktop
      ? {
          opacity: 0,
          scale: 0.97,
          y: 8,
          transition: { duration: 0.17, ease: EXPO_IN },
        }
      : {
          opacity: 0,
          y: 36,
          transition: { duration: 0.18, ease: EXPO_IN },
        },
  };
}

export const LIST_STAGGER: Variants = {
  hidden: {},
  show: {
    transition: {
      staggerChildren: 0.035,
    },
  },
};

export const LIST_ITEM: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.26, ease: EXPO_OUT },
  },
};
