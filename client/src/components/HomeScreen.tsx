import { motion, useReducedMotion } from "framer-motion";
import { Avatar } from "../avatar";
import { SEEDS } from "../avatarSeeds";

/**
 * One unique avatar each (distinct slots). Sizes stay in 60–180px.
 * First 7 match banner SEEDS; extras fill other slots.
 */
const FLOATERS: {
  id: string;
  seed: string;
  size: number;
  left: string;
  top: string;
  rotate: number;
  delay: number;
  /** Hide on narrow screens so the hero stays clear. */
  mobileHide?: boolean;
}[] = [
  { id: "a", seed: SEEDS[0], size: 156, left: "-1%", top: "8%", rotate: -14, delay: 0.04 },
  { id: "b", seed: SEEDS[1], size: 112, left: "78%", top: "5%", rotate: 12, delay: 0.1 },
  { id: "c", seed: SEEDS[2], size: 180, left: "84%", top: "52%", rotate: -8, delay: 0.16 },
  { id: "d", seed: SEEDS[3], size: 88, left: "3%", top: "70%", rotate: 11, delay: 0.22 },
  { id: "e", seed: SEEDS[4], size: 140, left: "16%", top: "-2%", rotate: -6, delay: 0.08 },
  { id: "f", seed: SEEDS[5], size: 72, left: "68%", top: "80%", rotate: 18, delay: 0.26 },
  { id: "g", seed: SEEDS[6], size: 124, left: "5%", top: "38%", rotate: -20, delay: 0.14 },
  { id: "h", seed: "hive-30", size: 96, left: "88%", top: "22%", rotate: 8, delay: 0.2, mobileHide: true },
  { id: "i", seed: "hive-18", size: 104, left: "28%", top: "78%", rotate: -10, delay: 0.3, mobileHide: true },
  { id: "j", seed: "hive-17", size: 68, left: "92%", top: "72%", rotate: 22, delay: 0.18, mobileHide: true },
  { id: "k", seed: "hive-16", size: 132, left: "-2%", top: "52%", rotate: 7, delay: 0.12 },
  { id: "l", seed: "hive-9", size: 80, left: "42%", top: "6%", rotate: -16, delay: 0.28, mobileHide: true },
  { id: "m", seed: "hive-13", size: 148, left: "72%", top: "28%", rotate: -4, delay: 0.06 },
  { id: "n", seed: "hive-11", size: 60, left: "22%", top: "58%", rotate: 14, delay: 0.32, mobileHide: true },
  { id: "o", seed: "hive-2", size: 100, left: "50%", top: "84%", rotate: -12, delay: 0.24, mobileHide: true },
  { id: "p", seed: "hive-3", size: 116, left: "58%", top: "2%", rotate: 9, delay: 0.15, mobileHide: true },
];

/** Branded landing before create/join — same seeds as the link-preview banner. */
export function HomeScreen({ onStart }: { onStart: () => void }) {
  const reduce = useReducedMotion();

  return (
    <div className="home">
      <div className="home-glow" aria-hidden="true" />

      {FLOATERS.map((a) => (
        <motion.div
          key={a.id}
          className={
            a.mobileHide ? "home-floater home-floater-hide-sm" : "home-floater"
          }
          // min() keeps big floaters fully on screen at narrow/short sizes (negative offsets still bleed off the edge on purpose)
          style={{
            left: `min(${a.left}, calc(100% - ${a.size}px))`,
            top: `min(${a.top}, calc(100% - ${a.size}px))`,
          }}
          initial={
            reduce
              ? false
              : { opacity: 0, scale: 0.7, rotate: a.rotate - 8 }
          }
          animate={{
            opacity: 1,
            scale: 1,
            rotate: a.rotate,
            y: reduce ? 0 : [0, -10, 0],
          }}
          transition={{
            opacity: { duration: 0.5, delay: a.delay },
            scale: {
              type: "spring",
              stiffness: 260,
              damping: 18,
              delay: a.delay,
            },
            rotate: {
              type: "spring",
              stiffness: 200,
              damping: 16,
              delay: a.delay,
            },
            y: reduce
              ? undefined
              : {
                  duration: 3.2 + a.delay * 3 + (a.size % 7) * 0.15,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: a.delay,
                },
          }}
        >
          <Avatar seed={a.seed} size={a.size} />
        </motion.div>
      ))}

      <motion.div
        className="home-center"
        initial={reduce ? false : { opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
      >
        <h1 className="home-wordmark">Huddle</h1>
        <p className="home-tagline">
          Write prompts together, live. Share a link and watch one AI answer
          stream to everyone.
        </p>
        <motion.button
          type="button"
          className="home-cta"
          onClick={onStart}
          whileHover={reduce ? undefined : { scale: 1.03, y: -1 }}
          whileTap={reduce ? undefined : { scale: 0.97 }}
          transition={{ type: "spring", stiffness: 420, damping: 24 }}
        >
          Start a room
        </motion.button>
      </motion.div>
    </div>
  );
}
