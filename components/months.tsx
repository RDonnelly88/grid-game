"use client";

import { Fragment, useState } from "react";

import { Frame, Line, colour } from "@/components/frame";
import { monthName, shortMonth, type Day } from "@/lib/day";
import { balancingByMonth } from "@/lib/market";
import { money } from "@/lib/units";

/** What wind farms got for stopping and gas plants for starting, month by month. */
export function MonthsChart({ days }: { days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const all = balancingByMonth(days);
  const over = (of: (m: (typeof all)[number]) => number) => all.reduce((n, m) => n + of(m), 0);
  const on = at === null ? undefined : all.at(at);
  const shown = on ?? {
    gas: over((m) => m.gas),
    wind: over((m) => m.wind),
    total: over((m) => m.total),
  };
  const bars = [
    { name: "To gas, for generating more", key: "gas", fill: "bg-[var(--source-gas)]" },
    { name: "To wind, for generating less", key: "wind", fill: "bg-[var(--source-wind)]" },
  ] as const;
  const every = all.flatMap((m) => [m.gas, m.wind]);
  return (
    <figure>
      <figcaption className="mb-1 text-[15px]">
        <span aria-live="polite" className="font-bold">
          {on ? monthName(on.month) : `The last ${all.length} months`}, £m
        </span>
        <span className="flex flex-wrap gap-x-4">
          {bars.map((b) => (
            <Line key={b.key} className={`h-3.5 rounded-[4px] ${b.fill}`}>
              {b.name} <strong className="tabular-nums">{money(shown[b.key] * 1e6)}</strong>
            </Line>
          ))}
        </span>
      </figcaption>
      <Frame
        height={200}
        low={Math.min(0, ...every)}
        top={Math.max(...every)}
        lines={4}
        along={{
          steps: all.length,
          marks: all.flatMap(({ month }, i) =>
            i % 2 ? [] : [{ at: i + 0.5, name: shortMonth(month) }],
          ),
          name: (i) => monthName(all[i].month),
        }}
        filled={all.length}
        at={at}
        onAt={setAt}
        label={`What gas plants got for generating more and wind farms for generating less each month. Over the year that was ${money(over((m) => m.gas) * 1e6)} and ${money(over((m) => m.wind) * 1e6)}.`}
      >
        {(to) => {
          const wide = (to.x(1) - to.x(0) - 4) / 2;
          return (
            <Fragment key={to.width}>
              {all.map((m, i) =>
                bars.map((b, side) => (
                  <rect
                    key={`${m.month}${b.key}`}
                    x={to.x(i) + 1 + side * (wide + 1)}
                    width={wide}
                    y={to.y(Math.max(0, m[b.key]))}
                    height={Math.abs(to.y(0) - to.y(m[b.key]))}
                    rx="2"
                    fill={colour(b.key)}
                  />
                )),
              )}
            </Fragment>
          );
        }}
      </Frame>
      <p className="mt-1 text-sm text-muted">
        Some stations pay when they’re told to generate less, as it saves them the fuel. With that
        and everything else counted, balancing came to {money(over((m) => m.total) * 1e6)}.
      </p>
    </figure>
  );
}
