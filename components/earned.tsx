"use client";

import { useState, type PointerEvent } from "react";

import type { Charted } from "@/components/charts";
import { colour, useWidth } from "@/components/frame";
import { FOLD } from "@/components/ui";
import {
  shortMonth,
  MADE_NAMES,
  average,
  averageOver,
  chargedOver,
  dayName,
  earned,
  earnedOver,
  gwh,
  type Made,
} from "@/lib/day";
import { hash } from "@/lib/random";
import { num, pounds } from "@/lib/units";

const PAID = ["wind", "solar", "nuclear", "biomass", "gas"] as const;
type Paid = (typeof PAID)[number];
/** These buy it before they sell it */
const TRADED = ["pumped", "battery"] as const;

/** What each MWh fetched over some days, or some of one, for everyone who generated any, against the average. */
function Bars({ days }: { days: Charted[] }) {
  const avg = averageOver(days);
  const ran = (m: Made) => days.some((d) => gwh(d, m) >= 0.5);
  const got = [
    ...PAID.filter(ran).map((m) => ({ m, name: MADE_NAMES[m], is: earnedOver(days, m) })),
    // Batteries and pumped hydro pay for what they charge with, so they've one for each way
    ...TRADED.flatMap((m) => {
      const [charge, name] = [chargedOver(days, m), MADE_NAMES[m]];
      return [
        ...(ran(m) ? [{ m, name: `${name}, discharge`, is: earnedOver(days, m) }] : []),
        ...(charge === null ? [] : [{ m, name: `${name}, charge`, is: charge, paler: true }]),
      ];
    }),
  ];
  const top = Math.max(avg, ...got.map((g) => g.is)) * 1.02;
  const at = `${Math.max(0, (avg / top) * 100)}%`;
  return (
    <ul className="mt-2 flex flex-col gap-1.5">
      {got.map(({ m, name, is, ...more }) => (
        <li
          key={name}
          className="grid grid-cols-[100px_minmax(0,1fr)_96px] items-center gap-2 text-[15px]"
        >
          <span className="leading-tight">{name}</span>
          <span className="relative block h-5">
            <span
              className="block h-full rounded-r-[4px]"
              style={{
                width: `${Math.max(0.5, (is / top) * 100)}%`,
                background: colour(m),
                opacity: "paler" in more ? 0.45 : 1,
              }}
            />
            <span aria-hidden className="absolute -inset-y-1 w-0.5 bg-text" style={{ left: at }} />
          </span>
          <span className="text-right whitespace-nowrap tabular-nums">
            <strong>{pounds(is)}</strong>{" "}
            <span className="text-muted">{avg > 0 && `${num((is / avg) * 100)}%`}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

const ROW = 62;
const EDGE = 8;
const MOST = 200;

/** A dot for every day, by what each source earned against that day's average. */
function Dots({ days, ring }: { days: Charted[]; ring: string | null }) {
  const { ref, width } = useWidth();
  const [near, setNear] = useState<{ m: Paid; i: number } | null>(null);
  const x = (part: number) =>
    EDGE + (Math.max(0, Math.min(MOST, part)) / MOST) * (width - EDGE * 2);
  const all = PAID.flatMap((m, row) =>
    days.flatMap((d, i) => {
      const avg = average(d);
      // There's no saying what share of nothing it was
      return avg > 1
        ? [
            {
              m,
              i,
              part: (earned(d, m) / avg) * 100,
              y: row * ROW + 26 + (hash(`${d.date}:${m}`) % 28),
            },
          ]
        : [];
    }),
  );
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const [px, py] = [e.clientX - box.left, e.clientY - box.top];
    const row = PAID[Math.max(0, Math.min(PAID.length - 1, Math.floor(py / ROW)))];
    const far = (d: (typeof all)[number]) => Math.hypot(x(d.part) - px, d.y - py);
    const best = all.filter((d) => d.m === row).reduce((a, b) => (far(a) < far(b) ? a : b));
    setNear({ m: best.m, i: best.i });
  };
  const on = near && days[near.i];
  const ringed = all.filter((d) => days[d.i].date === ring);
  const height = PAID.length * ROW + 22;
  return (
    <div ref={ref}>
      <p aria-live="polite" className="min-h-12 text-[15px]">
        {near && on ? (
          <>
            <strong>{dayName(on.date)}:</strong> {MADE_NAMES[near.m].toLowerCase()} earned{" "}
            {pounds(earned(on, near.m))}. The average price was {pounds(average(on))}.
          </>
        ) : (
          `Each dot is a day.${ring && ringed.length ? ` ${dayName(ring)} is ringed.` : ""} Tap one for details.`
        )}
      </p>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label="Every day of the year, by what each source earned as a share of that day’s average price. Wind and nuclear stay close to 100%, solar spreads from below nothing to well over, and gas is nearly always above."
        className="block touch-pan-y select-none"
        onPointerDown={point}
        onPointerMove={(e) => e.pointerType === "mouse" && point(e)}
      >
        {[0, 50, 100, 150, 200].map((p) => (
          <g key={p}>
            <line
              x1={x(p)}
              x2={x(p)}
              y1="0"
              y2={height - 20}
              className={p === 100 ? "stroke-text" : "stroke-edge"}
              strokeWidth={p === 100 ? 1.5 : 1}
            />
            <text
              x={x(p)}
              y={height - 4}
              textAnchor={p === 0 ? "start" : p === 200 ? "end" : "middle"}
              className="fill-muted text-[13px]"
            >
              {p}%
            </text>
          </g>
        ))}
        {PAID.map((m, row) => (
          <text key={m} x={EDGE + 4} y={row * ROW + 17} className="fill-text text-[14px] font-bold">
            {MADE_NAMES[m]}
          </text>
        ))}
        {all.map((d) => (
          <circle
            key={`${d.m}${d.i}`}
            cx={x(d.part)}
            cy={d.y}
            r="2.600"
            fill={colour(d.m)}
            opacity="0.55"
          />
        ))}
        {ringed.map((d) => (
          <circle
            key={d.m}
            cx={x(d.part)}
            cy={d.y}
            r="6"
            fill={colour(d.m)}
            className="stroke-text"
            strokeWidth="2"
          />
        ))}
        {near &&
          all
            .filter((d) => d.m === near.m && d.i === near.i)
            .map((d) => (
              <circle
                key="near"
                cx={x(d.part)}
                cy={d.y}
                r="6"
                fill={colour(d.m)}
                className="stroke-text"
                strokeWidth="2"
              />
            ))}
      </svg>
    </div>
  );
}

/** What each source's power fetched: over whatever's being looked at, then every day of the year, and month by month. */
export function Earned({
  over,
  days,
  ring,
}: {
  over: Charted[];
  /** The whole year, to see it against */
  days: Charted[];
  /** The one of them that's being looked at */
  ring: string | null;
}) {
  const months = [...Map.groupBy(days, (d) => d.date.slice(0, 7))]
    // The odd day or two either end isn't a month
    .filter(([, all]) => all.length > 20)
    .map(([month, all]) => ({
      month,
      avg: averageOver(all),
      got: PAID.map((m) => earnedOver(all, m)),
    }));
  return (
    <section aria-label="Average price earned (GWA)" className="flex flex-col gap-5">
      <div>
        <h2 className="display text-2xl">Average price earned (GWA)</h2>
        <p className="mt-1">
          The <strong>GWA</strong>, or generation-weighted average, is the average market price
          weighted by how much each source generated in each half hour. The line is the plain
          average, {pounds(averageOver(over))}.
        </p>
        <Bars days={over} />
        <p className="mt-2 text-sm text-muted">
          Batteries and pumped hydro buy power to charge and sell it when they discharge. What they
          make on the market is the difference between the two.
        </p>
      </div>
      <figure>
        <figcaption className="mb-1 text-[15px] font-bold">
          GWA for each day of the year, as a share of that day’s average price
        </figcaption>
        <Dots days={days} ring={ring} />
        <p className="mt-1.5 text-sm text-muted">
          Wind earns slightly less than average, because prices drop when it’s windy. Gas earns well
          above it, because it runs most when there’s little wind. Days off the scale are drawn at
          the edge.
        </p>
      </figure>
      <details>
        <summary className={FOLD}>Month by month, £ a MWh</summary>
        <div
          className="scrolls overflow-x-auto"
          // Somewhere that scrolls has to be reachable by keyboard
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          role="region"
          aria-label="Month by month"
        >
          <table className="w-full text-right text-[15px] tabular-nums [&_td]:px-0.5 [&_td]:py-1.5 [&_th]:px-0.5 [&_th]:py-1.5">
            <thead>
              {/* Any bigger and the last column's off the side of a phone */}
              <tr className="border-b border-edge text-[13px] sm:text-sm">
                <th scope="col" className="sticky left-0 bg-card text-left">
                  Month
                </th>
                <th scope="col">Average</th>
                {PAID.map((m) => (
                  <th key={m} scope="col">
                    {MADE_NAMES[m]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map(({ month, avg, got }) => (
                <tr key={month} className="border-b border-edge">
                  <th scope="row" className="sticky left-0 bg-card text-left font-normal">
                    {shortMonth(month)}
                  </th>
                  <td>{num(avg)}</td>
                  {got.map((is, i) => (
                    <td key={PAID[i]}>
                      <span className="block font-semibold">{num(is)}</span>
                      <span className="block text-[13px] text-muted">{num((is / avg) * 100)}%</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
