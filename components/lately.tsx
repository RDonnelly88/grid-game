"use client";

import { motion } from "motion/react";

import { colour, useWidth } from "@/components/frame";
import { axis } from "@/lib/axis";
import { average, gwh, type Day } from "@/lib/day";
import { SLIDE } from "@/lib/motion";
import { num, pounds } from "@/lib/units";
import type { Call } from "@/lib/week";

const [LEFT, RIGHT, TOP, BOTTOM] = [40, 16, 10, 38];

/** The last month's days, by how windy they were and what power cost, with the call in among them. */
export function Lately({ days, call }: { days: Day[]; call: Call }) {
  const { ref, width } = useWidth();
  const height = 210;
  const all = days.map((d) => ({ date: d.date, wind: gwh(d, "wind"), price: average(d) }));
  // The call's in with them, so it's never off the edge
  const [winds, prices] = [
    [...all.map((d) => d.wind), call.wind],
    [...all.map((d) => d.price), call.price],
  ];
  const along = axis(0, Math.max(...winds, 300), 4);
  const up = axis(Math.min(0, ...prices), Math.max(...prices, 100), 4);
  const x = (wind: number) => LEFT + (wind / along.to) * (width - LEFT - RIGHT);
  const y = (price: number) =>
    TOP + ((up.to - price) / (up.to - up.from)) * (height - TOP - BOTTOM);
  return (
    <figure ref={ref}>
      <figcaption className="flex flex-wrap gap-x-4 text-[15px]">
        <span className="font-bold">The last {days.length} days and your guess</span>
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="size-2.5 rounded-full opacity-90"
            style={{ background: colour("wind") }}
          />
          A day
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rotate-45 border-2 border-text bg-sun" />
          Your guess
        </span>
      </figcaption>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={`The last ${days.length} days. ${[...all]
          .toSorted((a, b) => a.wind - b.wind)
          .filter((_, i, l) => i === 0 || i === l.length - 1)
          .map(
            (d, i) =>
              `The ${i ? "windiest" : "calmest"} had ${num(d.wind)} GWh of wind and cost ${pounds(d.price)}`,
          )
          .join(". ")}.`}
        className="block"
      >
        {up.marks.map((p) => (
          <g key={p}>
            <line
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(p)}
              y2={y(p)}
              className={p ? "stroke-edge" : "stroke-text"}
            />
            <text
              x={LEFT - 6}
              y={y(p) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {pounds(p)}
            </text>
          </g>
        ))}
        {along.marks.slice(1).map((w) => (
          <text
            key={w}
            x={x(w)}
            y={height - 20}
            textAnchor="middle"
            className="fill-muted text-[13px] tabular-nums"
          >
            {w}
          </text>
        ))}
        <text x={width - RIGHT} y={height - 3} textAnchor="end" className="fill-muted text-[13px]">
          GWh of wind in the day
        </text>
        {all.map((d) => (
          <circle
            key={d.date}
            cx={x(d.wind)}
            cy={y(d.price)}
            r="5"
            fill={colour("wind")}
            opacity="0.9"
            className="stroke-card"
            strokeWidth="1"
          />
        ))}
        <motion.g
          initial={false}
          animate={{ x: x(call.wind), y: y(call.price) }}
          transition={SLIDE}
        >
          <path d="M0 -9L9 0L0 9L-9 0Z" className="fill-sun stroke-text" strokeWidth="2.500" />
        </motion.g>
      </svg>
    </figure>
  );
}
