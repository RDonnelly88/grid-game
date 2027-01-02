"use client";

import { useState, type PointerEvent } from "react";

import { useWidth } from "@/components/frame";
import { Pick } from "@/components/ui";
import { hash } from "@/lib/random";
import { INK } from "@/lib/seen";
import { KIND_NAMES, type Station, type StationKind } from "@/lib/station";
import { energy, num, pounds } from "@/lib/units";

const WAYS = { less: "Turning down", more: "Turning up" } as const;
type Way = keyof typeof WAYS;
/** The order they go down the chart in */
const KINDS = ["wind", "solar", "gas", "battery", "pumped", "hydro", "biomass"] as const;
const ROW = 58;
/** Room for the scale over them, which is under them as well */
const HEAD = 22;
const EDGE = 12;
/** GWh over the year. With less than that, it was hardly ever asked */
const ENOUGH = 1;

type Dot = { s: Station; gwh: number; price: number };

/** What every station got a MWh over the year, for generating less or generating more. */
export function AskingChart({ stations }: { stations: Station[] }) {
  const { ref, width } = useWidth();
  const [way, setWay] = useState<Way>("less");
  const [near, setNear] = useState<number | null>(null);
  const less = way === "less";
  const dots: Dot[] = stations.flatMap((s) => {
    const [gwh, paid] = less ? [s.down, s.downPaid] : [s.up, s.upPaid];
    return gwh >= ENOUGH ? [{ s, gwh, price: paid / (gwh * 1000) }] : [];
  });
  const kinds = KINDS.filter((k) => dots.some((d) => d.s.kind === k));
  const typical = (kind: StationKind) => {
    const all = dots.filter((d) => d.s.kind === kind);
    const gwh = all.reduce((n, d) => n + d.gwh, 0);
    return { gwh, price: all.reduce((n, d) => n + d.gwh * d.price, 0) / gwh };
  };
  const [low, high] = less ? [-180, 200] : [0, 450];
  const ticks = less ? [-150, -75, 0, 75, 150] : [0, 100, 200, 300, 400];
  const x = (n: number) =>
    EDGE + ((Math.max(low, Math.min(high, n)) - low) / (high - low)) * (width - EDGE * 2);
  const size = (gwh: number) => 2.5 + Math.sqrt(gwh) / 5.5;
  const y = (d: Dot) =>
    HEAD + kinds.indexOf(d.s.kind as (typeof KINDS)[number]) * ROW + 30 + (hash(d.s.name) % 18);
  const height = kinds.length * ROW + 24 + HEAD;
  const on = dots.find((d) => d.s.id === near);
  const point = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const far = (d: Dot) =>
      Math.hypot(x(d.price) - e.clientX + box.left, y(d) - e.clientY + box.top);
    setNear(dots.reduce((a, b) => (far(a) < far(b) ? a : b)).s.id);
  };
  return (
    <div className="flex flex-col gap-3">
      <Pick
        label="Which price"
        options={Object.keys(WAYS) as Way[]}
        names={WAYS}
        value={way}
        onChange={(to) => {
          setWay(to);
          setNear(null);
        }}
      />
      <figure ref={ref}>
        <figcaption className="text-[15px]">
          <span className="font-bold">Average for each station over the year, £ a MWh</span>
          <span aria-live="polite" className="block min-h-[3rem]">
            {on
              ? `${on.s.name}: ${on.price < 0 ? "paid" : "was paid"} ${pounds(Math.abs(on.price))} a MWh to turn ${less ? "down" : "up"} by ${energy(on.gwh)}.`
              : `Each circle is a station. Bigger ones were turned ${less ? "down" : "up"} more. Tap one for details.`}
          </span>
        </figcaption>
        {less && (
          <p aria-hidden className="flex justify-between text-sm font-semibold text-muted">
            <span>← It pays</span>
            <span>Station is paid →</span>
          </p>
        )}
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={`What stations were paid a MWh to turn ${less ? "down" : "up"}. ${kinds.map((k) => `${KIND_NAMES[k]} averaged ${pounds(typical(k).price)}`).join(". ")}.`}
          className="block touch-pan-y select-none"
          onPointerDown={point}
          onPointerMove={(e) => e.pointerType === "mouse" && point(e)}
        >
          {ticks.map((n) => (
            <g key={n}>
              <line
                x1={x(n)}
                x2={x(n)}
                y1={HEAD - 4}
                y2={height - 20}
                className={n ? "stroke-edge" : "stroke-text"}
                strokeWidth={n ? 1 : 1.5}
              />
              {[12, height - 4].map((to) => (
                <text
                  key={to}
                  x={x(n)}
                  y={to}
                  textAnchor="middle"
                  className="fill-muted text-[13px] tabular-nums"
                >
                  {pounds(n)}
                </text>
              ))}
            </g>
          ))}
          {dots
            .toSorted((a, b) => b.gwh - a.gwh)
            .map((d) => (
              <circle
                key={d.s.id}
                cx={x(d.price)}
                cy={y(d)}
                r={size(d.gwh)}
                fill={INK[d.s.kind]}
                opacity="0.7"
                className="stroke-card"
                strokeWidth="1"
              />
            ))}
          {kinds.map((k, row) => (
            <text
              key={k}
              x={EDGE}
              y={HEAD + row * ROW + 16}
              className="fill-text stroke-card text-[14px] font-bold"
              strokeWidth="6"
              strokeLinejoin="round"
              paintOrder="stroke"
            >
              {KIND_NAMES[k]}
              <tspan className="font-normal">, {pounds(typical(k).price)} on average</tspan>
            </text>
          ))}
          {on && (
            <circle
              cx={x(on.price)}
              cy={y(on)}
              r={size(on.gwh) + 2}
              fill={INK[on.s.kind]}
              className="stroke-text"
              strokeWidth="2.500"
            />
          )}
        </svg>
      </figure>
      <p>
        {less
          ? "Gas plants save fuel when they turn down, so they pay NESO. Batteries and pumped hydro usually pay too, as it gets them cheap power to charge with. Wind farms have no fuel to save and can lose support payments, so most of them are paid."
          : "Turning up usually costs more than the market price. A gas plant has to buy the gas, and may have to start from cold."}
      </p>
      <p className="text-sm text-muted">
        Only stations turned {less ? "down" : "up"} by {num(ENOUGH)} GWh or more are shown.{" "}
        {!less && " Prices above £450 are drawn at the edge."}
      </p>
    </div>
  );
}
