"use client";

import Link from "next/link";
import { useState, type PointerEvent } from "react";

import { useWidth } from "@/components/frame";
import { Rich } from "@/components/rich";
import { axis } from "@/lib/axis";
import { dayName } from "@/lib/day";
import { FEWEST, contractOf, type Pattern, type Stop } from "@/lib/pattern";
import { num, pounds } from "@/lib/units";

const [LEFT, RIGHT, TOP, BOTTOM] = [44, 18, 10, 38];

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
  const height = 210;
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
      <figcaption className="text-[15px]">
        <span className="font-bold">What it was paid to stop, £ a MWh</span>
        <span aria-live="polite" className="block min-h-[3rem] sm:min-h-[1.5rem]">
          {on
            ? `${dayName(dates[on.day])}: ${on.paid < 0 ? "it paid" : "it was paid"} ${pounds(Math.abs(on.paid))}, with the market at ${pounds(on.market)}.`
            : "Each dot’s a day it was told to stop. Tap one to see which."}
        </span>
      </figcaption>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`What ${name} was paid to stop on each of ${stops.length} days, against the market price. It was paid from ${pounds(Math.min(...paid))} to ${pounds(Math.max(...paid))} a MWh.`}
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
        <text x={width - RIGHT} y={height - 4} textAnchor="end" className="fill-muted text-[13px]">
          Market price at the time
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
  const { how, paid, slope } = pattern;
  const all = `${paid < 0 ? `it paid ${pounds(-paid)}` : `it got ${pounds(paid)}`} a MWh on average`;
  if (how === "falls") {
    const held = contractOf(name);
    const why =
      "That tops up what it sells for to an agreed price, and takes back anything over it, but only on what it generates. So when power’s cheap it asks for the top-up it’ll miss. When power’s dear there’s nothing to miss, and stopping can even save it money, so it’ll pay to.";
    return {
      title: "The dearer power is, the less it’s paid to stop",
      says: `For every £10 on the market price, it got about **£${num(-slope * 10)} less**. Over the year ${all}.`,
      fits: held
        ? `The government gave ${held.part ?? "it"} a **Contract for Difference** in ${held.given}. ${why}`
        : `That’s what you’d see from a **Contract for Difference**. ${why}`,
      guess: !held,
    };
  }
  const [from, to] = [pounds(pattern.from), pounds(pattern.to)];
  const same = `Whatever the market was doing, it ${from === to ? `got about **${from}**` : `mostly got between **${from} and ${to}**`} a MWh.`;
  if (how === "high") {
    return {
      title: "It’s paid much the same whatever the price",
      says: same,
      fits: `That fits a farm on the older **Renewables Obligation**. It gets certificates for what it generates, worth about £${CERTIFICATE} each, whatever power’s going for: about one a MWh on land, and nearer two at sea. When it’s told to stop it asks for what it’ll miss, and often a bit more.`,
      guess: true,
    };
  }
  if (how === "low") {
    return {
      title: "It doesn’t ask for much, whatever the price",
      says: same,
      fits: "It’s already sold the power and keeps that money. So this fits a farm with little or no support payment to miss out on when it stops. That could be one with a contract that hasn’t started yet.",
      guess: true,
    };
  }
  return {
    title: "It’s paid much the same whatever the price",
    says: same,
    fits: "That’s in between what most farms ask for, so the numbers don’t say why.",
    guess: false,
  };
}

/** How what it's paid to stop goes with the market price, over the year. */
export function Paid({
  name,
  stops,
  pattern,
  dates,
  ring,
}: {
  name: string;
  stops: Stop[];
  pattern: Pattern | null;
  dates: string[];
  ring: string | null;
}) {
  const said = pattern && patternSays(name, pattern);
  const enough = stops.length >= FEWEST;
  const days = `${stops.length} ${stops.length === 1 ? "day" : "days"}`;
  return (
    <section
      aria-label="What it’s paid to stop"
      className="flex flex-col gap-2 border-t border-edge pt-3"
    >
      <h3 className="display text-xl">
        {said?.title ??
          (enough ? "What it’s paid to stop goes up and down" : "Hardly ever told to stop")}
      </h3>
      {said ? (
        <p className="text-[15px]">
          <Rich>{said.says}</Rich>
        </p>
      ) : (
        <p className="text-[15px]">
          {enough
            ? "There’s no clear pattern to it, next to the market price."
            : stops.length
              ? `It was only told to stop for much on ${days} of the past year, so there’s no saying what its price goes by.`
              : "It wasn’t told to stop for much on any day of the past year."}
        </p>
      )}
      {enough && (
        <StopsChart stops={stops} pattern={pattern} dates={dates} ring={ring} name={name} />
      )}
      {said && (
        <p className="text-[15px]">
          <Rich>{said.fits}</Rich>
          {said.guess && " We’re going by the numbers there, and haven’t seen its paperwork."}{" "}
          <Link href="/why/balancing" className="font-semibold underline underline-offset-2">
            Why they differ
          </Link>
        </p>
      )}
    </section>
  );
}
