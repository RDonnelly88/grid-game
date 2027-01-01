import { motion } from "motion/react";

import { Rich } from "@/components/rich";
import { CAST, type Cast } from "@/lib/cast";
import { cn } from "@/lib/cn";
import { SETTLE } from "@/lib/motion";

const WHO = Object.keys(CAST) as Cast[];
const INKS: Record<Cast, string> = {
  gail: "var(--source-wind)",
  ray: "var(--source-solar)",
  celia: "var(--source-nuclear)",
  bernie: "var(--source-gas)",
};

/** Which of them to hear from. */
export const WhoTo = ({ who, onWho }: { who: Cast; onWho: (w: Cast) => void }) => (
  <div role="group" aria-label="Who to hear from" className="grid grid-cols-4 gap-1.5">
    {WHO.map((w) => (
      <button
        key={w}
        type="button"
        aria-pressed={who === w}
        onClick={() => onWho(w)}
        className={cn(
          "min-h-14 rounded-xl border-2 px-1 leading-tight",
          who === w ? "bg-soft" : "border-edge hover:bg-soft",
        )}
        style={who === w ? { borderColor: INKS[w] } : undefined}
      >
        <span className="block font-bold">{CAST[w].name}</span>
        <span className="block text-sm text-muted">{CAST[w].role}</span>
      </button>
    ))}
  </div>
);

/** What one of them says: a line of their own, then the facts. */
export const Bubble = ({ says: [first, ...rest] }: { says: string[] }) => (
  <motion.div
    key={first}
    initial={{ y: 8, opacity: 0 }}
    animate={{ y: 0, opacity: 1 }}
    transition={SETTLE}
    className="rounded-2xl rounded-tl-sm bg-soft px-4 py-3"
  >
    <p className="display text-xl">“{first}”</p>
    {rest.map((l) => (
      <p key={l} className="mt-1">
        <Rich>{l}</Rich>
      </p>
    ))}
  </motion.div>
);
