"use client";

import { motion } from "motion/react";
import { Fragment, useId, useState } from "react";

import { Frame, colour, type Scales } from "@/components/frame";
import { Rich } from "@/components/rich";
import { Slider } from "@/components/ui";
import { MADE_NAMES } from "@/lib/day";
import { REST, type Merit } from "@/lib/merit";
import { SETTLE } from "@/lib/motion";
import { num, pounds } from "@/lib/units";

/** GW of wind and sun on a very windy day, which is as far as the slider goes */
const WINDY = 18;
/** The least height anything's drawn at, so that what costs next to nothing can still be seen */
const SLIVER = 8;
/** GW that need to be in a block before there's room for its name on a phone */
const ROOM = { free: 13, gas: 5 };

const Dial = ({
  name,
  value,
  min,
  max,
  onChange,
}: {
  name: string;
  value: number;
  min: number;
  max: number;
  onChange: (to: number) => void;
}) => {
  const id = useId();
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="font-bold">
          {name}
        </label>
        <output htmlFor={id} className="display text-2xl tabular-nums">
          {value} GW
        </output>
      </p>
      <Slider
        id={id}
        min={min}
        max={max}
        value={value}
        aria-valuetext={`${value} GW`}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full"
      />
    </div>
  );
};

/** Everything that generates, lined up cheapest first, and where demand comes to along it. */
export function MeritOrder({ merit: { steps, demand, free, windy } }: { merit: Merit }) {
  const [least, most] = [steps[0], steps[steps.length - 1]];
  const [blown, setBlown] = useState(() => Math.min(WINDY, Math.round(free)));
  const [needed, setNeeded] = useState(() =>
    Math.max(least.gw + WINDY, Math.min(most.gw, Math.round(demand))),
  );
  const [at, setAt] = useState<number | null>(null);
  const cut = useId();
  const along = Math.ceil(most.gw / 10) * 10;
  const last = steps.find((s) => s.gw === needed - blown) ?? least;
  const from = { wind: blown * windy, solar: blown * (1 - windy), ...last.from };

  const blocks = REST.map((m, i) => ({
    m,
    start: REST.slice(0, i).reduce((n, before) => n + last.from[before], 0),
    gw: last.from[m],
  }));
  const gas = blocks.find((b) => b.m === "gas");

  const says = `With **${num(blown)} GW** of wind and solar, the other sources have to supply **${num(last.gw)} GW**. That puts the price at about **${pounds(last.price)}** a MWh.`;
  /** What there is to say of one place along it */
  const spot = (i: number) => {
    if (i < blown) return "**Wind and solar** go first, as they have no fuel to pay for.";
    const gw = i + 1 - blown;
    const on = blocks.find((b) => gw - 0.5 < b.start + b.gw);
    const step = steps.find((s) => s.gw >= gw) ?? most;
    return `**${on ? MADE_NAMES[on.m] : "Not needed"}**, at about **${pounds(step.price)}** a MWh.`;
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-x-8 gap-y-1 sm:grid-cols-2">
        <Dial
          name="Wind and solar"
          value={blown}
          min={0}
          max={WINDY}
          onChange={(to) => {
            setBlown(to);
            setAt(null);
          }}
        />
        <Dial
          name="Demand"
          value={needed}
          min={least.gw + WINDY}
          max={most.gw}
          onChange={(to) => {
            setNeeded(to);
            setAt(null);
          }}
        />
      </div>
      {/* Lines kept for the longest it gets, so the chart stays put */}
      <p aria-live="polite" className="min-h-[4.75rem] sm:min-h-[3.25rem]">
        <Rich>{at === null ? says : spot(at)}</Rich>
      </p>
      <figure>
        <figcaption className="mb-1 text-[15px] font-bold">Indicative price, £ a MWh</figcaption>
        <Frame
          height={270}
          low={0}
          // Room over the top of it for the demand line's name
          top={most.price * 1.15}
          along={{
            steps: along,
            marks: Array.from({ length: along / 10 }, (_, i) => ({
              at: i * 10,
              name: `${i * 10} GW`,
            })),
            name: (i) => `${i} GW`,
          }}
          filled={along}
          at={at}
          onAt={setAt}
          label={`The merit order, with indicative prices. ${says.replaceAll("**", "")}`}
        >
          {(to) => (
            <Lined
              key={to.width}
              to={to}
              cut={cut}
              steps={steps}
              blocks={blocks}
              blown={blown}
              windy={windy}
              needed={needed}
              price={last.price}
              gas={gas && gas.gw >= ROOM.gas ? gas.start + gas.gw / 2 : null}
            />
          )}
        </Frame>
        <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-0.5 text-[15px]">
          {(["wind", "solar", ...REST] as const).map((m) => (
            <li key={m} className="flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-3.5 rounded-[4px]"
                style={{ background: colour(m) }}
              />
              {MADE_NAMES[m]}
              <span className="text-muted tabular-nums">{num(from[m], 1)}</span>
            </li>
          ))}
        </ul>
      </figure>
    </div>
  );
}

/** The line-up itself. It's the same shape whatever happens, so it only slides along and has its colours moved. */
function Lined({
  to,
  cut,
  steps,
  blocks,
  blown,
  windy,
  needed,
  price,
  gas,
}: {
  to: Scales;
  cut: string;
  steps: Merit["steps"];
  blocks: { m: (typeof REST)[number]; start: number; gw: number }[];
  blown: number;
  windy: number;
  needed: number;
  price: number;
  /** GW along to the middle of the gas, if there's room to say that's what it is */
  gas: number | null;
}) {
  const [floor, left] = [to.y(0), to.x(0)];
  const wide = (gw: number) => to.x(gw) - left;
  const up = (p: number) => Math.min(to.y(p), floor - SLIVER);
  const most = steps[steps.length - 1].gw;
  // There's no saying what it'd cost with any less, so the start of it is flat
  const edge = steps.map((s, i) => `${i ? "V" : "M0 "}${up(s.price)}H${wide(s.gw)}`).join("");
  const line = { x: to.x(needed), y: up(price) };
  return (
    <Fragment>
      <clipPath id={`${cut}-all`}>
        <rect x={left} y="0" width={to.width - left - 6} height={floor} />
      </clipPath>
      <clipPath id={`${cut}-line`}>
        <path d={`${edge}V${floor}H0Z`} />
      </clipPath>
      <g clipPath={`url(#${cut}-all)`}>
        <motion.g initial={false} animate={{ x: to.x(blown) }} transition={SETTLE}>
          <g clipPath={`url(#${cut}-line)`}>
            <rect width={wide(most)} height={floor} fill="var(--edge)" />
            {blocks.map(({ m, start, gw }) => (
              <motion.rect
                key={m}
                initial={false}
                animate={{ x: wide(start), width: wide(gw) }}
                transition={SETTLE}
                height={floor}
                fill={colour(m)}
              />
            ))}
          </g>
        </motion.g>
      </g>
      {(["wind", "solar"] as const).map((m) => (
        <motion.rect
          key={m}
          initial={false}
          animate={{
            x: m === "wind" ? left : to.x(blown * windy),
            width: wide(blown * (m === "wind" ? windy : 1 - windy)),
          }}
          transition={SETTLE}
          y={floor - SLIVER}
          height={SLIVER}
          fill={colour(m)}
        />
      ))}
      <motion.text
        initial={false}
        animate={{ x: to.x(blown / 2), opacity: blown >= ROOM.free ? 1 : 0 }}
        transition={SETTLE}
        y={floor - SLIVER - 7}
        textAnchor="middle"
        className="fill-text text-[14px] font-bold"
      >
        No fuel to buy
      </motion.text>
      {gas !== null && (
        <motion.text
          initial={false}
          animate={{ x: to.x(blown + gas) }}
          transition={SETTLE}
          y={floor - 12}
          textAnchor="middle"
          className="fill-white text-[14px] font-bold"
        >
          Gas
        </motion.text>
      )}
      <motion.path
        initial={false}
        animate={{ d: `M${left} ${line.y}L${line.x} ${line.y}` }}
        transition={SETTLE}
        className="fill-none stroke-text"
        strokeWidth="2"
        strokeDasharray="5 5"
      />
      <motion.path
        initial={false}
        animate={{ d: `M${line.x} 8L${line.x} ${floor}` }}
        transition={SETTLE}
        className="fill-none stroke-text"
        strokeWidth="2.500"
      />
      <motion.text
        initial={false}
        animate={{ x: line.x - 7 }}
        transition={SETTLE}
        y="19"
        textAnchor="end"
        className="fill-text text-[14px] font-bold"
      >
        Demand
      </motion.text>
      <motion.g initial={false} animate={line} transition={SETTLE}>
        <circle r="6" className="fill-text stroke-card" strokeWidth="2" />
        <text x="-9" y="-9" textAnchor="end" className="display fill-text text-2xl">
          About {pounds(price)}
        </text>
      </motion.g>
    </Fragment>
  );
}
