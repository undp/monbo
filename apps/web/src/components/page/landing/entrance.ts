import { keyframes } from "@mui/material/styles";

const rise = keyframes`
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
`;

export const ENTRANCE_SECONDS = 0.25;
export const ENTRANCE_DELAYS = { cards: [0, 0.06, 0.12], arrows: [0.03, 0.09] } as const;

/**
 * The start page's step cards and arrows rise once, one after the other (`delay`
 * in seconds), in CSS only and done within 0.4 s. Nothing is hidden in the base
 * style: `both` holds the first keyframe only while the animation is pending.
 * Skipped when the user prefers reduced motion.
 */
export const entrance = (delay: number) => ({
  animation: `${rise} ${ENTRANCE_SECONDS}s ease-out ${delay}s both`,
  "@media (prefers-reduced-motion: reduce)": { animation: "none" },
});
