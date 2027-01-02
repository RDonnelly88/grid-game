"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import { Verdict } from "@/components/ui";
import type { Day } from "@/lib/day";
import { POP } from "@/lib/motion";
import { why } from "@/lib/story";
import { num, pounds } from "@/lib/units";
import { FULL, type Call, type Settled } from "@/lib/week";

/** How a call went, and why. */
export function Outcome({
  r,
  call,
  before,
  day,
  fresh,
  children,
}: {
  r: Settled;
  call: Call;
  before: Day;
  day: Day;
  fresh: boolean;
  children?: ReactNode;
}) {
  return (
    <motion.section
      aria-label="Your result"
      initial={fresh ? { scale: 0.9, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={POP}
    >
      <Verdict
        tone={r.total >= 80 ? "good" : r.total >= 45 ? "fair" : "bad"}
        title={`${r.total} out of ${FULL * 2}`}
      >
        <ul className="flex flex-col gap-2">
          <li>
            <strong>Wind: {num(r.wind)} GWh.</strong> You guessed {num(call.wind)}, which was{" "}
            {num(r.windOff)} out, for {r.windPoints} points. The forecast was{" "}
            {num(Math.abs(r.forecast - r.wind))} out.
          </li>
          <li>
            <strong>Price: {pounds(r.price)} a MWh.</strong> You guessed {pounds(call.price)}, which
            was {pounds(r.priceOff)} out, for {r.pricePoints} points.
          </li>
          <li>{why(before, day)}</li>
        </ul>
        {children}
      </Verdict>
    </motion.section>
  );
}
