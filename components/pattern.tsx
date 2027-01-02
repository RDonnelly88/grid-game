"use client";

import Link from "next/link";
import { useState, type PointerEvent } from "react";

import { useWidth } from "@/components/frame";
import { Rich } from "@/components/rich";
import { axis } from "@/lib/axis";
import { dayName } from "@/lib/day";
import {
  FEWEST,
  contractOf,
  stoppedFor,
  stops as stopsIn,
  type Pattern,
  type Stop,
} from "@/lib/pattern";
import { energy, money, num, pounds } from "@/lib/units";
import type { StationYear } from "@/lib/year";

const [LEFT, RIGHT, TOP, BOTTOM] = [44, 18, 30, 38];

/** A dot for every day it was told to stop, by what the market price was and what it was paid. */
export function StopsChart({
  stops,
  pattern,
  dates,
  ring,
  name,
}: {
  stops: Stop[];
  pattern: Pattern | null;
  dates: string[];
  /** The day that's being looked at */
  ring: string | null;
  name: string;
}) {
  const { ref, width } = useWidth();
  const [near, setNear] = useState<number | null>(null);
  const height = 230;
  const markets = stops.map((s) => s.market);
  const paid = stops.map((s) => s.paid);
  const along = axis(Math.min(0, ...markets), Math.max(100, ...markets), 4);
  const up = axis(Math.min(0, ...paid), Math.max(50, ...paid), 4);
  const x = (n: number) =>
    LEFT + ((n - along.from) / (along.to - along.from)) * (width - LEFT - RIGHT);
  const y = (n: number) => TOP + ((up.to - n) / (up.to - up.from)) * (height - TOP - BOTTOM);
  const on = stops.find((s) => s.day === near) ?? stops.find((s) => dates[s.day] === ring);
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const far = (s: Stop) =>
      Math.hypot(x(s.market) - e.clientX + box.left, y(s.paid) - e.clientY + box.top);
    setNear(stops.reduce((a, b) => (far(a) < far(b) ? a : b)).day);
  };
  // What its price goes by: a line through the days if it falls with the market, or else just their average
  const mwh = stops.reduce((n, s) => n + s.mwh, 0);
  const middle = stops.reduce((n, s) => n + s.mwh * s.market, 0) / mwh;
  const ends = [Math.min(...markets), Math.max(...markets)] as const;
  const slope = pattern?.how === "falls" ? pattern.slope : 0;
  const line = pattern && ((n: number) => pattern.paid + slope * (n - middle));
  return (
    <figure ref={ref}>
      <figcaption className="mb-1 text-[15px]">
        <span className="font-bold">Price to turn down, against the market price</span>
        <span className="block">
          Each dot is one day. Higher up means it was paid more per MWh. Further right means the
          market price was higher.
        </span>
        <span
          aria-live="polite"
          className="mt-1 block min-h-[3rem] font-semibold sm:min-h-[1.5rem]"
        >
          {on
            ? `${dayName(dates[on.day])}: ${on.paid < 0 ? "it paid" : "it was paid"} ${pounds(Math.abs(on.paid))}, with the market at ${pounds(on.market)}.`
            : "Tap a dot for the day."}
        </span>
      </figcaption>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`What ${name} was paid to turn down on each of ${stops.length} days, against the market price. It was paid from ${pounds(Math.min(...paid))} to ${pounds(Math.max(...paid))} a MWh.`}
        className="block touch-pan-y select-none"
        onPointerDown={point}
        onPointerMove={(e) => e.pointerType === "mouse" && point(e)}
      >
        {up.marks.map((n) => (
          <g key={n}>
            <line
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(n)}
              y2={y(n)}
              className={n ? "stroke-edge" : "stroke-text"}
              strokeWidth={n ? 1 : 1.5}
            />
            <text
              x={LEFT - 6}
              y={y(n) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {pounds(n)}
            </text>
          </g>
        ))}
        {along.marks.map((n) => (
          <text
            key={n}
            x={x(n)}
            y={height - 21}
            textAnchor="middle"
            className="fill-muted text-[13px] tabular-nums"
          >
            {pounds(n)}
          </text>
        ))}
        <text x="0" y="13" className="fill-text text-[13px] font-semibold">
          ↑ Paid to turn down, £ a MWh
        </text>
        <text
          x={width - RIGHT}
          y={height - 4}
          textAnchor="end"
          className="fill-text text-[13px] font-semibold"
        >
          Market price, £ a MWh →
        </text>
        {stops.map((s) => (
          <circle
            key={s.day}
            cx={x(s.market)}
            cy={y(s.paid)}
            r="4"
            fill="var(--source-wind)"
            opacity="0.6"
          />
        ))}
        {line && (
          <line
            x1={x(ends[0])}
            x2={x(ends[1])}
            y1={y(line(ends[0]))}
            y2={y(line(ends[1]))}
            className="stroke-text"
            strokeWidth="2"
            strokeDasharray="5 4"
          />
        )}
        {on && (
          <circle
            cx={x(on.market)}
            cy={y(on.paid)}
            r="7"
            fill="var(--source-wind)"
            className="stroke-text"
            strokeWidth="2.500"
          />
        )}
      </svg>
    </figure>
  );
}

/** £ a certificate, for April 2026 to March 2027, from Ofgem */
const CERTIFICATE = 69;

/** What a wind farm's price to stop does, which is from the year's numbers, and then what that fits. */
export function patternSays(name: string, pattern: Pattern) {
  const { how, slope } = pattern;
  if (how === "falls") {
    const held = contractOf(name);
    const why =
      "This tops up its income when the market price is low, but only for power it generates. So when prices are low, it charges for the top-up it would lose. When prices are high there’s no top-up to lose, and it may even pay to turn down, because it avoids paying the difference back.";
    return {
      title: "Its price falls as the market price rises",
      says: `For every £10 rise in the market price, it was paid about **£${num(-slope * 10)} less**.`,
      fits: held
        ? `${held.part ? `${held.part[0].toUpperCase()}${held.part.slice(1)}` : "It"} was awarded a **Contract for Difference** in ${held.given}. ${why}`
        : `That is how a wind farm with a **Contract for Difference** would behave. ${why}`,
      guess: !held,
    };
  }
  const [from, to] = [pounds(pattern.from), pounds(pattern.to)];
  const same = `It was usually paid ${from === to ? `about **${from}**` : `between **${from} and ${to}**`} a MWh, whatever the market price was.`;
  if (how === "high") {
    return {
      title: "Its price hardly changes",
      says: same,
      fits: `That is how a wind farm on the older **Renewables Obligation** would behave. It earns certificates for what it generates, worth about £${CERTIFICATE} each whatever the market price is. Onshore wind farms get about one per MWh, and offshore ones nearer two. When it’s turned down it charges for the certificates it loses, and often a bit more.`,
      guess: true,
    };
  }
  if (how === "low") {
    return {
      title: "Its price is low and hardly changes",
      says: same,
      fits: "It keeps the money for the power it has already sold, so this suggests it has little or no support payment to lose. Its contract may not have started yet, for example.",
      guess: true,
    };
  }
  return {
    title: "Its price hardly changes",
    says: same,
    fits: "That’s in between what most wind farms charge, so we can’t tell which scheme it’s on.",
    guess: false,
  };
}

/** What a year of being turned down came to. */
function inAll(mwh: number, paid: number) {
  const [each, whole] = [pounds(Math.abs(paid / mwh)), money(Math.abs(paid))];
  return `Over the past year this one was turned down by **${energy(mwh / 1000)}** and ${paid < 0 ? "paid" : "was paid"} **${whole}**, which is about **${each} a MWh**.`;
}

/** What it's paid to stop, and how that goes with the market price, over the year. */
export function Paid({
  name,
  year,
  pattern,
  dates,
  ring,
}: {
  name: string;
  year: StationYear;
  pattern: Pattern | null;
  dates: string[];
  ring: string | null;
}) {
  const stops = stopsIn(year);
  const { mwh, paid } = stoppedFor(year);
  const said = pattern && patternSays(name, pattern);
  const enough = stops.length >= FEWEST;
  const days = `${stops.length} ${stops.length === 1 ? "day" : "days"}`;
  return (
    <section
      aria-label="What it’s paid to turn down"
      className="flex flex-col gap-2 border-t border-edge pt-3 text-[15px]"
    >
      <h3 className="display text-xl">What it’s paid to turn down</h3>
      <p>
        <Rich>
          When the power lines are full, NESO pays wind farms to generate less. This is done through
          the **balancing mechanism**.
        </Rich>
      </p>
      {stops.length > 0 && (
        <p>
          <Rich>{inAll(mwh, paid)}</Rich>
        </p>
      )}
      {enough ? (
        <>
          <StopsChart stops={stops} pattern={pattern} dates={dates} ring={ring} name={name} />
          <h4 className="text-base font-bold">{said?.title ?? "No clear pattern"}</h4>
          <p>
            <Rich>
              {said?.says ?? "Its price went up and down, and didn’t follow the market price."}
            </Rich>
          </p>
        </>
      ) : (
        <p>
          {stops.length
            ? `It was only turned down by much on ${days} of the past year, which is too few to show a pattern.`
            : "This one was hardly turned down at all over the past year."}
        </p>
      )}
      {said && (
        <p>
          <Rich>{said.fits}</Rich>
          {said.guess &&
            " This is our guess from the prices, as we haven’t seen its contract."}{" "}
          <Link href="/why/balancing" className="font-semibold underline underline-offset-2">
            More on why prices differ
          </Link>
        </p>
      )}
    </section>
  );
}
