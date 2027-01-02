"use client";

import { motion } from "motion/react";
import { Fragment, useId, useState } from "react";

import { Frame, colour } from "@/components/frame";
import { Rich } from "@/components/rich";
import { Pick } from "@/components/ui";
import { cn } from "@/lib/cn";
import { shortMonth, MADE_NAMES, averageOver, mean, type Day } from "@/lib/day";
import { SETTLE } from "@/lib/motion";
import { STEPS, stepOf } from "@/lib/steps";
import { num, pounds } from "@/lib/units";
import { SLICES, duration, throughYear, type Duration } from "@/lib/why";

const KINDS = ["wind", "solar", "nuclear", "biomass", "gas", "abroad", "battery"] as const;
type Kind = (typeof KINDS)[number];
/** What's behind the shape of each, and its price. */
const BEHIND: Record<Kind, string> = {
  wind: "Power is cheapest when there’s the most wind.",
  solar: "The flat section at the end is night-time.",
  nuclear: "Nuclear runs whatever the price, so any pattern comes from when reactors were offline.",
  biomass: "Biomass runs hardest when prices are high, and cuts back when they’re low.",
  gas: "Gas runs hardest when there’s little wind or solar, and prices are high then.",
  abroad:
    "Power is imported when it costs less abroad, so it depends on prices there as well as here.",
  battery: "Batteries discharge when the price is high.",
};

const ORDERS = { lined: "Highest to lowest", dated: "By date" } as const;
type Order = keyof typeof ORDERS;

/** How many months it is to the middle of a slice */
const months = (i: number) => ((i + 0.5) * 12) / SLICES;
const TENTH = SLICES / 10;
const HALF = SLICES / 2;
const QUARTERS = [0, 3, 6, 9].map((m) => ({ at: (m * SLICES) / 12, m }));
const ALONG = {
  steps: SLICES,
  marks: QUARTERS.map(({ at, m }) => ({ at, name: m ? `${m} months` : "" })),
  name: (i: number) => `${num(months(i), 1)} months`,
};

const monthOf = (day: Day | undefined) => (day ? shortMonth(day.date) : "");

/** GW that there's that much of, or more, half the time: in between the two slices either side */
const midway = (all: Duration) => (all[HALF - 1].gw + all[HALF].gw) / 2;

/** What one's curve says: how much there is half the time, and whether power's dear or cheap when there's most. */
function says(what: Kind, all: Duration) {
  const price = (some: Duration) => pounds(mean(some.map((s) => s.price)));
  return `**${MADE_NAMES[what]}** supplied at least **${num(midway(all), 1)} GW** for half the year. The price averaged **${price(all.slice(0, TENTH))}** in the 10% of half hours with the highest output, and **${price(all.slice(-TENTH))}** in the 10% with the lowest. ${BEHIND[what]}`;
}

/** How much of each there was over the year, most to least or as it went, and what power cost at the time. */
export function DurationCurves({ days }: { days: Day[] }) {
  const [what, setWhat] = useState<Kind>("wind");
  const [order, setOrder] = useState<Order>("lined");
  const [at, setAt] = useState<number | null>(null);
  const cost = useId();
  const lined = order === "lined";
  const curves = Object.fromEntries(
    KINDS.map((k) => [k, { lined: duration(days, k), dated: throughYear(days, k) }]),
  ) as Record<Kind, Record<Order, Duration>>;
  const all = curves[what][order];
  const avg = averageOver(days);
  const on = at === null ? undefined : all.at(at);
  const half = midway(all);
  const top = Math.max(...KINDS.map((k) => curves[k].lined[0].gw));
  const price = all.map((s) => s.price);
  const dateAt = (i: number) => days.at(Math.floor(((i + 0.5) / SLICES) * days.length));
  const along = lined
    ? ALONG
    : {
        steps: SLICES,
        marks: QUARTERS.map(({ at: to }) => ({ at: to, name: monthOf(dateAt(to)) })),
        name: (i: number) => monthOf(dateAt(i)),
      };
  const shared = { along, filled: SLICES, at, onAt: setAt };
  return (
    <div className="flex flex-col gap-4">
      <Pick
        label="What order to put them in"
        options={Object.keys(ORDERS) as Order[]}
        names={ORDERS}
        value={order}
        onChange={(to) => {
          setOrder(to);
          setAt(null);
        }}
      />
      <div role="group" aria-label="Which kind" className="flex flex-wrap gap-1.5">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === what}
            onClick={() => setWhat(k)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-lg border px-2.5 text-[15px] font-semibold sm:px-3",
              k === what ? "border-text bg-soft" : "border-edge hover:bg-soft",
            )}
          >
            <span aria-hidden className="h-1 w-4 rounded-full" style={{ background: colour(k) }} />
            {MADE_NAMES[k]}
          </button>
        ))}
      </div>
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="block font-bold">
            {lined ? "GW, sorted from highest to lowest" : "GW, weekly average"}
          </span>
          {/* Two lines kept for it on a phone, so the chart stays put */}
          <span aria-live="polite" className="block min-h-[3rem] sm:min-h-[1.5rem]">
            {on && at !== null ? (
              lined ? (
                <>
                  <strong>{num(on.gw, 1)} GW or more</strong> for a total of {num(months(at), 1)}{" "}
                  months of the year. The price averaged <strong>{pounds(on.price)}</strong> in
                  these half hours.
                </>
              ) : (
                <>
                  <strong>{num(on.gw, 1)} GW</strong> on average for a week in {monthOf(dateAt(at))}
                  , at <strong>{pounds(on.price)}</strong> a MWh.
                </>
              )
            ) : lined ? (
              <>
                <strong>{num(half, 1)} GW or more</strong> for half the year. Drag along the chart
                for other points.
              </>
            ) : (
              "Drag along the chart to see any week."
            )}
          </span>
        </figcaption>
        <Frame
          {...shared}
          height={250}
          low={0}
          top={top}
          label={
            lined
              ? `${MADE_NAMES[what]} over the year, sorted from highest to lowest. ${says(what, all).replaceAll("**", "")}`
              : `${MADE_NAMES[what]} by week through the year. The weekly average ran from ${num(Math.min(...all.map((s) => s.gw)), 1)} to ${num(Math.max(...all.map((s) => s.gw)), 1)} GW.`
          }
        >
          {(to) => {
            // Out to both ends, as each is the middle of its slice
            const line = (some: Duration) =>
              [some[0], ...some, some[SLICES - 1]]
                .map((s, i) => `${to.x(Math.min(SLICES, Math.max(0, i - 0.5)))} ${to.y(s.gw)}`)
                .join("L");
            return (
              <Fragment key={to.width}>
                <linearGradient
                  id={cost}
                  gradientUnits="userSpaceOnUse"
                  x1={to.x(0)}
                  x2={to.x(SLICES)}
                >
                  {all.flatMap((s, i) =>
                    [i, i + 1].map((end) => (
                      <stop
                        key={`${i}-${end}`}
                        offset={end / SLICES}
                        stopColor={stepOf((s.price / avg) * 100).ink}
                      />
                    )),
                  )}
                </linearGradient>
                <motion.path
                  initial={false}
                  animate={{ d: `M${line(all)}L${to.x(SLICES)} ${to.y(0)}L${to.x(0)} ${to.y(0)}Z` }}
                  transition={SETTLE}
                  fill={`url(#${cost})`}
                />
                {KINDS.toSorted((a, b) => Number(a === what) - Number(b === what)).map((k) => (
                  <g
                    key={k}
                    fill="none"
                    strokeLinejoin="round"
                    // Together they'd be too much to read, and more so once they're jagged
                    opacity={k === what ? 1 : lined ? 0.4 : 0.2}
                  >
                    {[
                      { ink: "var(--card)", wide: k === what ? 7 : 5 },
                      { ink: colour(k), wide: k === what ? 4 : 2 },
                    ].map((l) => (
                      <motion.path
                        key={l.ink}
                        initial={false}
                        animate={{ d: `M${line(curves[k][order])}` }}
                        transition={SETTLE}
                        stroke={l.ink}
                        strokeWidth={l.wide}
                      />
                    ))}
                  </g>
                ))}
                {lined && at === null && (
                  <motion.g
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="pointer-events-none"
                  >
                    <line
                      x1={to.x(HALF)}
                      x2={to.x(HALF)}
                      y1={to.y(half)}
                      y2={to.y(0)}
                      className="stroke-text"
                      strokeWidth="2"
                      strokeDasharray="4 4"
                    />
                    <motion.circle
                      cx={to.x(HALF)}
                      initial={false}
                      animate={{ cy: to.y(half) }}
                      transition={SETTLE}
                      r="6"
                      fill={colour(what)}
                      className="stroke-card"
                      strokeWidth="2.500"
                    />
                  </motion.g>
                )}
              </Fragment>
            );
          }}
        </Frame>
        <p className="mt-1 flex flex-wrap gap-x-4 text-sm">
          <span>Price compared with the average:</span>
          {STEPS.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span aria-hidden className="size-3 rounded-[3px]" style={{ background: s.ink }} />
              {s.name}
            </span>
          ))}
        </p>
      </figure>
      <figure>
        <figcaption className="mb-1 font-bold">Price at the time, £ a MWh</figcaption>
        <Frame
          {...shared}
          height={130}
          low={0}
          top={Math.max(...KINDS.flatMap((k) => curves[k][order].map((s) => s.price)), avg)}
          lines={3}
          label={`The price, ${lined ? `sorted from the highest ${MADE_NAMES[what].toLowerCase()} output to the lowest` : "by week"}. The average was ${pounds(avg)} a MWh.`}
        >
          {(to) => (
            <Fragment key={to.width}>
              <line
                x1={to.x(0)}
                x2={to.x(SLICES)}
                y1={to.y(avg)}
                y2={to.y(avg)}
                className="stroke-muted"
                strokeWidth="2"
                strokeDasharray="2 5"
                strokeLinecap="round"
              />
              <motion.path
                initial={false}
                animate={{ d: `M${price.map((p, i) => `${to.x(i + 0.5)} ${to.y(p)}`).join("L")}` }}
                transition={SETTLE}
                className="fill-none stroke-chart"
                strokeWidth="2.500"
                strokeLinejoin="round"
              />
            </Fragment>
          )}
        </Frame>
        <p className="mt-1 text-sm text-muted">
          The dotted line is the average price, {pounds(avg)}.
        </p>
      </figure>
      <p>
        <Rich>{says(what, curves[what].lined)}</Rich>
      </p>
    </div>
  );
}
