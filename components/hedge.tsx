"use client";

import { motion } from "motion/react";
import { Fragment, useId, useState } from "react";

import { Frame, Line, stepped } from "@/components/frame";
import { Slider } from "@/components/ui";
import { monthName, shortMonth, type Day } from "@/lib/day";
import { boughtEarly } from "@/lib/market";
import { SETTLE } from "@/lib/motion";
import { pounds } from "@/lib/units";

/** What each month would have cost a supplier, by how much it bought early. */
export function HedgeChart({ days }: { days: Day[] }) {
  const [early, setEarly] = useState(70);
  const [at, setAt] = useState<number | null>(null);
  const slider = useId();
  const { agreed, months } = boughtEarly(days, early / 100);
  const market = months.map((m) => m.market);
  const paid = months.map((m) => m.paid);
  const [worst, best] = [Math.max(...market), Math.min(...market)];
  const on = at === null ? undefined : months.at(at);
  const named = monthName(months[market.indexOf(worst)].month);
  const cheap = monthName(months[market.indexOf(best)].month);
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="flex items-baseline justify-between gap-3">
          <label htmlFor={slider} className="font-bold">
            Bought early
          </label>
          <output htmlFor={slider} className="display text-2xl tabular-nums">
            {early}%
          </output>
        </p>
        <Slider
          id={slider}
          min={0}
          max={100}
          step={10}
          value={early}
          aria-valuetext={`${early}%`}
          onChange={(e) => setEarly(Number(e.target.value))}
          className="w-full"
        />
      </div>
      <p aria-live="polite" className="min-h-[4.5rem] sm:min-h-[3rem]">
        {on ? (
          <>
            In <strong>{monthName(on.month)}</strong> it paid <strong>{pounds(on.paid)}</strong> a
            MWh. The market price was {pounds(on.market)}.
          </>
        ) : early ? (
          <>
            In {named}, the most expensive month, it paid{" "}
            <strong>{pounds(Math.max(...paid))}</strong> a MWh instead of {pounds(worst)}. In{" "}
            {cheap}, the cheapest, it paid <strong>{pounds(Math.min(...paid))}</strong> instead of{" "}
            {pounds(best)}.
          </>
        ) : (
          <>
            With nothing bought early, it paid the market price: from{" "}
            <strong>{pounds(best)}</strong> a MWh in {cheap} to <strong>{pounds(worst)}</strong> in{" "}
            {named}.
          </>
        )}
      </p>
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="font-bold">Price paid, £ a MWh</span>
          <span className="flex flex-wrap gap-x-4">
            <Line className="h-3.5 rounded-[4px] bg-chart">With {early}% bought early</Line>
            <Line className="border-t-2 border-dashed border-text">Market price</Line>
          </span>
        </figcaption>
        <Frame
          height={220}
          low={0}
          top={worst}
          lines={4}
          along={{
            steps: months.length,
            marks: months.flatMap(({ month }, i) =>
              i % 2 ? [] : [{ at: i + 0.5, name: shortMonth(month) }],
            ),
            name: (i) => monthName(months[i].month),
          }}
          filled={months.length}
          at={at}
          onAt={setAt}
          label={`What a supplier would have paid each month with ${early}% bought early at ${pounds(agreed)} a MWh: from ${pounds(Math.min(...paid))} to ${pounds(Math.max(...paid))}. On the day, it went from ${pounds(best)} to ${pounds(worst)}.`}
        >
          {(to) => (
            <Fragment key={to.width}>
              {paid.map((p, i) => (
                <motion.rect
                  key={months[i].month}
                  x={to.x(i) + 1}
                  width={to.x(1) - to.x(0) - 2}
                  initial={false}
                  animate={{ y: to.y(p), height: to.y(0) - to.y(p) }}
                  transition={SETTLE}
                  rx="3"
                  className="fill-chart"
                />
              ))}
              <path
                d={stepped(to, market)}
                fill="none"
                className="stroke-card"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path
                d={stepped(to, market)}
                fill="none"
                className="stroke-text"
                strokeWidth="2"
                strokeDasharray="5 4"
                strokeLinejoin="round"
              />
            </Fragment>
          )}
        </Frame>
        <p className="mt-2 text-sm text-muted">
          This is a made-up example. Real deals are private, so it assumes the early power cost{" "}
          {pounds(agreed)}, the average market price over the year, and that every month used the
          same amount.
        </p>
      </figure>
    </div>
  );
}
