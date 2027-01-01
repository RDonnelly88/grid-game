"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";

import { Quiet } from "@/components/ui";
import { pounds } from "@/lib/cast";
import { MADE, MADE_NAMES, average, clock, mean, share, type Day, type Made } from "@/lib/day";
import { num } from "@/lib/units";

export const colour = (m: Made) => `var(--source-${m})`;
const LEFT = 34;
const RIGHT = 6;

/** How wide it's come out, so that what's drawn in it is never stretched. */
export function useWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setWidth(el.clientWidth));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return { ref, width };
}

type Time = { at: number | null; onAt: (at: number | null) => void };
const pointed = (e: PointerEvent<SVGSVGElement>, width: number, halves: number) => {
  const x = e.clientX - e.currentTarget.getBoundingClientRect().left;
  return Math.max(
    0,
    Math.min(halves - 1, Math.floor(((x - LEFT) / (width - LEFT - RIGHT)) * halves)),
  );
};

const step = (span: number, want: number) => {
  const rough = span / want;
  const ten = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 5, 10].map((n) => n * ten).find((n) => n >= rough)!;
};
const ticks = (low: number, high: number, want: number) => {
  const by = step(high - low, want);
  const out: number[] = [];
  for (let t = Math.ceil(low / by) * by; t <= high; t += by) out.push(Math.round(t));
  return out;
};

const Hours = ({ x, y, halves }: { x: (i: number) => number; y: number; halves: number }) =>
  [0, 12, 24, 36].map((h) => (
    <text
      key={h}
      x={x(h)}
      y={y}
      textAnchor={h ? "middle" : "start"}
      className="fill-muted text-[13px]"
    >
      {h >= halves ? "" : clock(h).replace("12pm", "Midday")}
    </text>
  ));

/** What generated the power, stacked up through the day. */
function MixChart({ day, at, onAt }: { day: Day } & Time) {
  const { ref, width } = useWidth();
  const H = 214;
  const halves = day.price.length;
  const up = day.price.map((_, i) => MADE.reduce((n, m) => n + Math.max(0, day.made[m][i]), 0));
  const down = day.price.map((_, i) => MADE.reduce((n, m) => n + Math.min(0, day.made[m][i]), 0));
  const top = Math.max(...up) * 1.04;
  const low = Math.min(0, ...down) * 1.05;
  const x = (i: number) => LEFT + (i / halves) * (width - LEFT - RIGHT);
  const y = (gw: number) => 8 + ((top - gw) / (top - low)) * (H - 32);
  const floor = new Array<number>(halves).fill(0);
  const band = (from: number[], to: number[]) => {
    const edge = (v: number[]) =>
      v.flatMap((n, i) => [
        `${x(i).toFixed(1)},${y(n).toFixed(1)}`,
        `${x(i + 1).toFixed(1)},${y(n).toFixed(1)}`,
      ]);
    return [...edge(to), ...edge(from).toReversed()].join(" ");
  };
  const bands = MADE.map((m) => {
    const from = [...floor];
    for (let i = 0; i < halves; i++) floor[i] += Math.max(0, day.made[m][i]);
    // Its name goes where there's most room for it
    const thick = floor.map((n, i) =>
      i > 4 && i < halves - 6
        ? Math.min(...[-3, 0, 3].map((k) => (floor[i + k] ?? 0) - (from[i + k] ?? 0)))
        : 0,
    );
    const mid = thick.indexOf(Math.max(...thick));
    return {
      m,
      points: band(from, floor),
      mid,
      room: y(0) - y(thick[mid]),
      middle: (from[mid] + floor[mid]) / 2,
    };
  });
  return (
    <div ref={ref}>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`What generated the power through the day, in GW. ${MADE.map((m) => `${MADE_NAMES[m]} ${num(share(day, m) * 100)}%`).join(", ")}.`}
        className="block touch-pan-y select-none"
        onPointerDown={(e) => onAt(pointed(e, width, halves))}
        onPointerMove={(e) =>
          (e.buttons || e.pointerType === "mouse") && onAt(pointed(e, width, halves))
        }
      >
        {ticks(low, top, 4).map((t) => (
          <g key={t}>
            <line
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(t)}
              y2={y(t)}
              className="stroke-edge"
              strokeWidth="1"
            />
            <text
              x={LEFT - 6}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {num(t)}
            </text>
          </g>
        ))}
        {bands.map((b) => (
          <polygon
            key={b.m}
            points={b.points}
            fill={colour(b.m)}
            className="stroke-card"
            strokeWidth="1"
          />
        ))}
        <polygon
          points={band(
            floor.map(() => 0),
            down,
          )}
          className="fill-muted"
          opacity="0.55"
        />
        <line
          x1={LEFT}
          x2={width - RIGHT}
          y1={y(0)}
          y2={y(0)}
          className="stroke-text"
          strokeWidth="1.500"
        />
        {bands
          .filter((b) => b.room > 24)
          .map((b) => (
            <text
              key={b.m}
              x={x(b.mid + 0.5)}
              y={y(b.middle) + 5}
              textAnchor="middle"
              fill="#ffffff"
              stroke={colour(b.m)}
              strokeWidth="3"
              paintOrder="stroke"
              className="pointer-events-none text-[14px] font-bold"
            >
              {b.m === "abroad" || b.m === "other"
                ? { abroad: "Abroad", other: "Other" }[b.m]
                : MADE_NAMES[b.m]}
            </text>
          ))}
        {at !== null && (
          <rect
            x={x(at)}
            y="4"
            width={Math.max(2, x(1) - x(0))}
            height={H - 26}
            className="fill-text"
            opacity="0.3"
          />
        )}
        <Hours x={x} y={H - 4} halves={halves} />
      </svg>
    </div>
  );
}

/** The price through the day, and the balancing price if it's asked for. */
function PriceChart({ day, at, onAt, both }: { day: Day; both: boolean } & Time) {
  const { ref, width } = useWidth();
  const H = 156;
  const halves = day.price.length;
  const all = both ? [...day.price, ...day.system] : day.price;
  const [least, most] = [Math.min(0, ...all), Math.max(20, ...all)];
  const top = most + (most - least) * 0.14;
  const low = least < 0 ? least - (most - least) * 0.08 : 0;
  const x = (i: number) => LEFT + (i / halves) * (width - LEFT - RIGHT);
  const y = (v: number) => 6 + ((top - v) / (top - low)) * (H - 30);
  const line = (v: number[]) =>
    v
      .map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}H${x(i + 1).toFixed(1)}`)
      .join("");
  const avg = average(day);
  const high = day.price.indexOf(Math.max(...day.price));
  return (
    <div ref={ref}>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`The price of power through the day. It averaged ${pounds(avg)} a MWh, and was highest at ${clock(high)}, at ${pounds(day.price[high])}.`}
        className="block touch-pan-y select-none"
        onPointerDown={(e) => onAt(pointed(e, width, halves))}
        onPointerMove={(e) =>
          (e.buttons || e.pointerType === "mouse") && onAt(pointed(e, width, halves))
        }
      >
        {ticks(low, top, 4).map((t) => (
          <g key={t}>
            <line
              x1={LEFT}
              x2={width - RIGHT}
              y1={y(t)}
              y2={y(t)}
              className="stroke-edge"
              strokeWidth="1"
            />
            <text
              x={LEFT - 6}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {num(t)}
            </text>
          </g>
        ))}
        <line
          x1={LEFT}
          x2={width - RIGHT}
          y1={y(avg)}
          y2={y(avg)}
          className="stroke-muted"
          strokeWidth="2"
          strokeDasharray="2 5"
          strokeLinecap="round"
        />
        {both && (
          <path
            d={line(day.system)}
            fill="none"
            stroke="var(--source-other)"
            strokeWidth="2"
            strokeLinejoin="round"
          />
        )}
        <path
          d={line(day.price)}
          fill="none"
          className="stroke-chart"
          strokeWidth="2.500"
          strokeLinejoin="round"
        />
        {at === null && !both && (
          <text
            x={Math.min(width - RIGHT - 40, Math.max(LEFT + 40, x(high + 0.5)))}
            y={y(day.price[high]) - 7}
            textAnchor="middle"
            className="fill-text text-[14px] font-bold"
          >
            {pounds(day.price[high])}, {clock(high)}
          </text>
        )}
        {at !== null && (
          <>
            <rect
              x={x(at)}
              y="2"
              width={Math.max(2, x(1) - x(0))}
              height={H - 24}
              className="fill-text"
              opacity="0.16"
            />
            <circle
              cx={x(at + 0.5)}
              cy={y(day.price[at])}
              r="5"
              className="fill-chart stroke-card"
              strokeWidth="2"
            />
          </>
        )}
        <Hours x={x} y={H - 4} halves={halves} />
      </svg>
    </div>
  );
}

/** Tomorrow's wind as it's forecast, over today's as it turned out. */
export function ForecastChart({ today, tomorrow }: { today: Day; tomorrow: Day }) {
  const { ref, width } = useWidth();
  const H = 118;
  const hours = tomorrow.forecast.length;
  const was = today.made.wind
    .filter((_, i) => i % 2 === 0)
    .map((_, i) => mean(today.made.wind.slice(i * 2, i * 2 + 2)));
  const top = Math.max(...tomorrow.forecast, ...was, 8) * 1.1;
  const x = (i: number, of: number) => LEFT + (i / (of - 1)) * (width - LEFT - RIGHT);
  const y = (v: number) => 6 + ((top - v) / top) * (H - 30);
  const line = (v: number[]) =>
    v.map((n, i) => `${i ? "L" : "M"}${x(i, v.length).toFixed(1)} ${y(n).toFixed(1)}`).join("");
  return (
    <figure ref={ref}>
      <figcaption className="mb-1 flex flex-wrap gap-x-4 text-[15px]">
        <span className="flex items-center gap-1.5">
          <span
            aria-hidden
            className="h-1 w-5 rounded-full"
            style={{ background: colour("wind") }}
          />
          Forecast for tomorrow, GW
        </span>
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="w-5 border-t-2 border-dashed border-muted" />
          Today’s wind
        </span>
      </figcaption>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`Tomorrow’s forecast runs from ${num(Math.min(...tomorrow.forecast), 1)} to ${num(Math.max(...tomorrow.forecast), 1)} GW.`}
        className="block"
      >
        {ticks(0, top, 3).map((t) => (
          <g key={t}>
            <line x1={LEFT} x2={width - RIGHT} y1={y(t)} y2={y(t)} className="stroke-edge" />
            <text
              x={LEFT - 6}
              y={y(t) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {t}
            </text>
          </g>
        ))}
        <path
          d={`${line(tomorrow.forecast)}V${y(0)}H${LEFT}Z`}
          fill={colour("wind")}
          opacity="0.16"
        />
        <path
          d={line(was)}
          fill="none"
          className="stroke-muted"
          strokeWidth="2"
          strokeDasharray="5 5"
        />
        <path
          d={line(tomorrow.forecast)}
          fill="none"
          stroke={colour("wind")}
          strokeWidth="3"
          strokeLinejoin="round"
        />
        <Hours x={(i) => x(i / 2, hours + 1)} y={H - 4} halves={hours * 2} />
      </svg>
    </figure>
  );
}

const Swatch = ({ m }: { m: Made }) => (
  <span aria-hidden className="size-3.5 shrink-0 rounded-[4px]" style={{ background: colour(m) }} />
);

/** What each made, over the day or at the time that's picked. */
function MixKey({ day, at }: { day: Day; at: number | null }) {
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[15px] sm:grid-cols-3">
      {MADE.map((m) => {
        const gw = at === null ? 0 : day.made[m][at];
        return (
          <li key={m} className="flex items-center gap-2">
            <Swatch m={m} />
            <span className="min-w-0 flex-1">
              {at !== null && gw < -0.05 && m === "abroad" ? "Sent abroad" : MADE_NAMES[m]}
            </span>
            <span className="font-bold tabular-nums">
              {at === null ? `${num(share(day, m) * 100)}%` : `${num(Math.abs(gw), 1)} GW`}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Where the days are kept: beside the page when it's one file, and in /days on the site. */
export const DATA = process.env.NEXT_PUBLIC_ONE_FILE === "yes" ? "" : "/days/";

/** The time of day that's being looked at, and running through it. Everything that shows a day shares the one. */
export type Playing = {
  at: number | null;
  running: boolean;
  toggle: () => void;
  pick: (to: number | null) => void;
};
export function usePlaying(
  halves: number,
  at: number | null,
  onAt: (at: number | null) => void,
): Playing {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const last = at === halves - 1;
    const wait = setTimeout(
      () => {
        if (last) setRunning(false);
        onAt(last ? null : (at ?? -1) + 1);
      },
      last ? 900 : 190,
    );
    return () => clearTimeout(wait);
  }, [running, at, halves, onAt]);
  return {
    at,
    running,
    toggle: () => {
      if (!running && at === halves - 1) onAt(0);
      setRunning(!running);
    },
    pick: (to) => {
      setRunning(false);
      onAt(to);
    },
  };
}

/** Which price it is, wherever there's a price. */
export const WhichPrice = () => (
  <div className="rounded-xl bg-soft px-4 py-3 text-[15px]">
    <p>
      <strong>Which price is this?</strong> The <strong>market index price</strong>. It’s the
      average that power changed hands for on the exchange in the run-up to each half hour. Every
      price and GWA in here uses it, and it’s the one you’re guessing.
    </p>
    <p className="mt-1.5">
      <strong>Why that one?</strong> It’s free to use, there’s one for every half hour of the year,
      and it shows what power was worth close to the time.
    </p>
    <p className="mt-1.5">
      <strong>What it’s not:</strong> the <strong>day-ahead price</strong>, set at auction the day
      before, or the <strong>balancing price</strong>, which you pay for being out. A GWA worked out
      on day-ahead prices will come out a bit different from the ones here.
    </p>
  </div>
);

/** Both charts of a day, which share a time, and the button that runs through it. */
export function DayCharts({
  day,
  play,
  children,
}: {
  day: Day;
  play: Playing;
  children?: ReactNode;
}) {
  const [both, setBoth] = useState(false);
  const { at, running, pick } = play;
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Quiet onClick={play.toggle}>
          {running ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
          {running ? "Stop" : "Watch the day"}
        </Quiet>
        <p
          aria-live={running ? "off" : "polite"}
          className="text-[15px] font-semibold tabular-nums"
        >
          {at === null ? "or drag along a chart" : `${clock(at)}: ${pounds(day.price[at])} a MWh`}
        </p>
        {at !== null && !running && (
          <button
            type="button"
            onClick={() => pick(null)}
            className="min-h-11 px-1 text-[15px] font-semibold underline underline-offset-3"
          >
            Whole day
          </button>
        )}
      </div>
      <figure>
        <figcaption className="mb-1 font-bold">What generated the power, GW</figcaption>
        <MixChart day={day} at={at} onAt={pick} />
        <div className="mt-2">
          <MixKey day={day} at={at} />
        </div>
        {at === null && Math.min(...day.made.abroad) < -0.3 && (
          <p className="mt-1.5 text-sm text-muted">
            Grey, under the line, is power going abroad or into storage.
          </p>
        )}
      </figure>
      <figure>
        <figcaption className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
          <span className="font-bold">Market index price, £ a MWh</span>
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              checked={both}
              onChange={(e) => setBoth(e.target.checked)}
              className="size-5 accent-chart"
            />
            Balancing price too
          </label>
        </figcaption>
        <PriceChart day={day} at={at} onAt={pick} both={both} />
        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="h-1 w-5 rounded-full bg-chart" />
            Market index
            {at !== null && <strong className="tabular-nums">{pounds(day.price[at])}</strong>}
          </span>
          {both && (
            <span className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="h-1 w-5 rounded-full"
                style={{ background: "var(--source-other)" }}
              />
              Balancing
              {at !== null && <strong className="tabular-nums">{pounds(day.system[at])}</strong>}
            </span>
          )}
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="w-5 border-t-2 border-dotted border-muted" />
            Average <strong className="tabular-nums">{pounds(average(day))}</strong>
          </span>
        </p>
        {both && (
          <p className="mt-1.5 text-sm text-muted">
            The balancing price is what you pay, or get, for generating or using a different amount
            from what you’d said.
          </p>
        )}
      </figure>
      <WhichPrice />
      {children}
      <details>
        <summary className="min-h-11 cursor-pointer py-2 font-semibold">The day in numbers</summary>
        <p className="pb-1 text-[15px] text-muted">
          GW generated, and £ a MWh. The rest is mostly wood pellets, with some hydro. A minus is
          power going out.
        </p>
        <div className="overflow-x-auto">
          <table
            aria-label="The day in numbers"
            className="w-full text-right text-[15px] whitespace-nowrap tabular-nums [&_td]:px-1.5 [&_td]:py-1 [&_th]:px-1.5 [&_th]:py-1"
          >
            <thead>
              <tr className="border-b border-edge">
                <th scope="col" className="text-left">
                  Time
                </th>
                {MADE.map((m) => (
                  <th key={m} scope="col">
                    {MADE_NAMES[m]}
                  </th>
                ))}
                <th scope="col">Price</th>
                <th scope="col">Balancing</th>
              </tr>
            </thead>
            <tbody>
              {day.price
                .map((_, i) => i)
                .filter((i) => i % 4 === 0)
                .map((i) => (
                  <tr key={i} className="border-b border-edge">
                    <th scope="row" className="text-left font-normal">
                      {clock(i)}
                    </th>
                    {MADE.map((m) => (
                      <td key={m}>{num(day.made[m][i], 1)}</td>
                    ))}
                    <td>{pounds(day.price[i])}</td>
                    <td>{pounds(day.system[i])}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
