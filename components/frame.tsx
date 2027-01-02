"use client";

import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { axis } from "@/lib/axis";
import { shortMonth, clock, dayName, type Made } from "@/lib/day";
import { num } from "@/lib/units";

/** What every chart's drawn in: the axes, and the line that follows a finger along them. */

export const colour = (m: Made) => `var(--source-${m})`;
export const LEFT = 42;
export const RIGHT = 6;

/** How wide it's come out, so that what's drawn in it is never stretched. */
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(() => el.clientWidth && setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, width };
}

/* ---------- What's along the bottom ---------- */

/** How many steps there are, where to write something under them, and what each one's called. */
export type Along = {
  steps: number;
  marks: { at: number; name: string }[];
  name: (i: number) => string;
};

const HOURS = [0, 12, 24, 36].map((at) => ({ at, name: clock(at).replace("12pm", "Midday") }));
/** Today's drawn with room for the rest of it. The shortest day there is has 46. */
export const alongDay = (halves: number): Along => ({
  steps: halves < 46 ? 48 : halves,
  marks: HOURS,
  name: clock,
});

export const alongDays = (days: { date: string }[]): Along => ({
  steps: days.length,
  marks: days.flatMap((d, at) =>
    d.date.endsWith("-01") ? [{ at, name: shortMonth(d.date) }] : [],
  ),
  name: (i) => dayName(days[i].date),
});

export type Time = { at: number | null; onAt: (at: number | null) => void };
export type Scales = { x: (i: number) => number; y: (v: number) => number; width: number };

/** The axes, and the line that follows a finger along them. Every chart shares the one time. */
export function Frame({
  height,
  low,
  top,
  lines = 4,
  along,
  filled,
  at,
  onAt,
  label,
  children,
}: {
  height: number;
  /** The lowest and highest things that are drawn. The axis goes on past them to a round number */
  low: number;
  top: number;
  lines?: number;
  along: Along;
  /** How many of the steps there's anything for */
  filled: number;
  label: string;
  children: (to: Scales) => ReactNode;
} & Time) {
  const { ref, width } = useWidth();
  const wide = width - LEFT - RIGHT;
  const x = (i: number) => LEFT + (i / along.steps) * wide;
  const { from, to, marks } = axis(low, top, lines);
  const y = (v: number) => 8 + ((to - v) / (to - from)) * (height - 32);
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - LEFT;
    onAt(Math.max(0, Math.min(filled - 1, Math.floor((px / wide) * along.steps))));
  };
  const every = Math.ceil((42 * along.marks.length) / wide);
  return (
    <div ref={ref}>
      <svg
        width={width}
        height={height}
        role="img"
        aria-label={label}
        className="block touch-pan-y select-none"
        onPointerDown={point}
        onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && point(e)}
        // A quick one's over the edge before it's been seen at the end
        onPointerLeave={(e) => e.pointerType === "mouse" && point(e)}
      >
        {marks.map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-edge" />
            <text
              x={LEFT - 6}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {num(t, t % 1 ? 1 : 0)}
            </text>
          </g>
        ))}
        {children({ x, y, width })}
        {low < 0 && (
          <line
            x1={LEFT}
            x2={width - RIGHT}
            y1={y(0)}
            y2={y(0)}
            className="stroke-text"
            strokeWidth="1.500"
          />
        )}
        {at !== null && (
          <line
            x1={x(at + 0.5)}
            x2={x(at + 0.5)}
            y1="4"
            y2={height - 22}
            className="pointer-events-none stroke-text"
            strokeWidth="2"
            opacity="0.75"
          />
        )}
        {along.marks.map(
          (m, i) =>
            i % every === 0 &&
            x(m.at) < width - 24 && (
              <text
                key={m.at}
                x={x(m.at)}
                y={height - 4}
                textAnchor={m.at ? "middle" : "start"}
                className="fill-muted text-[13px]"
              >
                {m.name}
              </text>
            ),
        )}
      </svg>
    </div>
  );
}

export const stepped = ({ x, y }: Scales, v: number[]) =>
  v
    .map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}H${x(i + 1).toFixed(1)}`)
    .join("");

/** What a line on a chart is, next to a bit of it. */
export const Line = ({ className, children }: { className: string; children: ReactNode }) => (
  <span className="flex items-center gap-1.5">
    <span aria-hidden className={`w-5 shrink-0 ${className}`} />
    {children}
  </span>
);
