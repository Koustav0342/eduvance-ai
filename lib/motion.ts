/** Shared EDUVANCE AI Motion Tokens — crisp, calm SaaS transitions (120–280ms) */

export const MOTION_EASE = [0.22, 1, 0.36, 1] as const;

export const MOTION_DURATION = {
  fast: 0.14,
  base: 0.22,
  slow: 0.28,
} as const;

export const fadeUpVariant = {
  hidden: { opacity: 0, y: 10 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: MOTION_DURATION.base,
      delay,
      ease: MOTION_EASE,
    },
  }),
};

export const staggerContainer = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
      delayChildren: 0.02,
    },
  },
};

export const cardHoverTransition = {
  duration: MOTION_DURATION.fast,
  ease: MOTION_EASE,
};
