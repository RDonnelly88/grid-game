"use client";

import { Pause, Play } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";

import {
  Frame,
  LEFT,
  Line,
  RIGHT,
  alongDay,
  alongDays,
  colour,
  stepped,
  type Along,
  type Scales,
  type Time,
} from "@/components/frame";
import { useLookingAt } from "@/components/looking";
import { Quiet, pressed } from "@/components/ui";
import {
  monthName,
  MADE,
  MADE_NAMES,
  average,
  averageOver,
  clock,
  evened,
  flowsIn,
  flowsOver,
  mean,
  nameOf,
  type Day,
  type Flows,
  type Made,
} from "@/lib/day";
import { look } from "@/lib/looking";
import { energy, num, pounds } from "@/lib/units";

const outline = ({ x, y }: Scales, from: number[], to: number[]) => {
  const edge = (v: number[]) =>
    v.flatMap((n, i) => [
      `${x(i).toFixed(1)},${y(n).toFixed(1)}`,
      `${x(i + 1).toFixed(1)},${y(n).toFixed(1)}`,
    ]);
  return [...edge(to), ...edge(from).toReversed()].join(" ");
};
type Layer = { m: Made; from: number[]; to: number[] };
/** One on top of another, up from nothing, or down from it. */
function stack(which: readonly Made[], of: Record<Made, number[]>, way: 1 | -1): Layer[] {
  let floor = of[which[0]].map(() => 0);
  return which.map((m) => {
    const from = floor;
    floor = from.map((n, i) => n + of[m][i] * way);
    return { m, from, to: floor };
  });
}
const reach = (layers: Layer[]) => layers[layers.length - 1].to;

const Bands = ({ layers, to }: { layers: Layer[]; to: Scales }) =>
  layers.map((l) => (
    <polygon
      key={l.m}
      points={outline(to, l.from, l.to)}
      fill={colour(l.m)}
      className="stroke-card"
      // With a whole year of steps, there'd be more line than colour
      strokeWidth={l.to.length > 100 ? 0 : 0.75}
    />
  ));

const SHORT: Partial<Record<Made, string>> = { abroad: "Abroad", pumped: "Pumped" };

type Drawn = { flows: Flows; along: Along } & Time;
const SENT = ["abroad", "pumped", "battery"] as const;
const STORES = ["pumped", "battery"] as const;

/** What generated the power, stacked up, with what went out hanging down underneath. */
function MixChart({ flows, along, at, onAt }: Drawn) {
  const [up, down] = [stack(MADE, flows.from, 1), stack(SENT, flows.to, -1)];
  const filled = reach(up).length;
  const top = Math.max(...reach(up));
  const low = Math.min(0, ...reach(down));
  const near = Math.ceil(filled / 16);
  /** Where there's most room for its name, and how much there is there */
  const roomiest = ({ from, to }: Layer) => {
    const thick = to.map((n, i) =>
      i > near && i < filled - near * 2
        ? Math.min(...[-near, 0, near].map((k) => to[i + k] - from[i + k]), n - from[i])
        : 0,
    );
    const mid = thick.indexOf(Math.max(...thick));
    return { mid, gw: thick[mid], middle: (from[mid] + to[mid]) / 2 };
  };
  return (
    <Frame
      height={232}
      low={low}
      top={top}
      lines={5}
      along={along}
      filled={filled}
      at={at}
      onAt={onAt}
      label="What generated the power, in GW. The list under it says how much each did."
    >
      {(to) => (
        <>
          <Bands layers={up} to={to} />
          <g opacity="0.6">
            <Bands layers={down} to={to} />
          </g>
          {up.map((l) => {
            const { mid, gw, middle } = roomiest(l);
            const name = SHORT[l.m] ?? MADE_NAMES[l.m];
            // Near enough how far it reaches either side of its middle
            const reaches = name.length * 4.4;
            const [first, last] = [to.x(0) + reaches, to.x(filled) - reaches];
            return (
              to.y(0) - to.y(gw) > 22 &&
              first <= last && (
                <text
                  key={l.m}
                  x={Math.min(last, Math.max(first, to.x(mid + 0.5)))}
                  y={to.y(middle) + 5}
                  textAnchor="middle"
                  fill="#ffffff"
                  stroke={colour(l.m)}
                  strokeWidth="3"
                  paintOrder="stroke"
                  className="pointer-events-none text-[14px] font-bold"
                >
                  {name}
                </text>
              )
            );
          })}
        </>
      )}
    </Frame>
  );
}

/** Batteries and pumped hydro on their own, as they're hard to see next to everything else. */
function StoreChart({ flows, along, at, onAt }: Drawn) {
  const [up, down] = [stack(STORES, flows.from, 1), stack(STORES, flows.to, -1)];
  const top = Math.max(0.5, ...reach(up));
  const low = Math.min(0, ...reach(down));
  return (
    <Frame
      height={140}
      low={low}
      top={top}
      lines={5}
      along={along}
      filled={reach(up).length}
      at={at}
      onAt={onAt}
      label={`Batteries and pumped hydro, in GW. Between them they gave up to ${num(Math.max(...reach(up)), 1)} GW, and took up to ${num(-Math.min(...reach(down)), 1)} GW to fill up.`}
    >
      {(to) => (
        <>
          <Bands layers={up} to={to} />
          <Bands layers={down} to={to} />
        </>
      )}
    </Frame>
  );
}

/** Nobody can tell a cable or another country's power stations what to do */
const TOLD = ["wind", "solar", "nuclear", "other", "gas", "pumped", "battery"] as const;

/** What the grid told everybody to change: more over the line, and less under it. */
function ToldChart({ flows, along, at, onAt }: Drawn) {
  const [up, down] = [stack(TOLD, flows.from, 1), stack(TOLD, flows.to, -1)];
  const [most, least] = [Math.max(...reach(up)), Math.min(...reach(down))];
  const filled = reach(up).length;
  return (
    <Frame
      height={172}
      low={Math.min(-0.5, least)}
      top={Math.max(0.5, most)}
      lines={5}
      along={along}
      filled={filled}
      at={at}
      onAt={onAt}
      label={`What the grid told power stations to change, in GW: up to ${num(most, 1)} GW more, and up to ${num(-least, 1)} GW less.`}
    >
      {(to) => (
        <>
          <Bands layers={up} to={to} />
          <Bands layers={down} to={to} />
        </>
      )}
    </Frame>
  );
}

export function PriceChart({
  price,
  system,
  avg,
  along,
  at,
  onAt,
}: { price: number[]; system: number[] | null; avg: number; along: Along } & Time) {
  const all = system ? [...price, ...system] : price;
  const [least, most] = [Math.min(0, ...all), Math.max(20, ...all)];
  const high = price.indexOf(Math.max(...price));
  const peak = `${pounds(price[high])}, ${along.name(high)}`;
  // Near enough how far it reaches either side of its middle
  const reaches = peak.length * 3.9;
  return (
    <Frame
      height={164}
      low={least}
      // With room over the highest for what it says there
      top={most + (most - least) * 0.1}
      along={along}
      filled={price.length}
      at={at}
      onAt={onAt}
      label={`The price of power. It averaged ${pounds(avg)} a MWh, and was highest at ${pounds(price[high])}, ${along.name(high)}.`}
    >
      {(to) => (
        <>
          <line
            x1={LEFT}
            x2={to.width - RIGHT}
            y1={to.y(avg)}
            y2={to.y(avg)}
            className="stroke-muted"
            strokeWidth="2"
            strokeDasharray="2 5"
            strokeLinecap="round"
          />
          {system && (
            <path
              d={stepped(to, system)}
              fill="none"
              className="stroke-text"
              strokeWidth="1.500"
              strokeLinejoin="round"
            />
          )}
          <path
            d={stepped(to, price)}
            fill="none"
            className="stroke-chart"
            strokeWidth="2.500"
            strokeLinejoin="round"
          />
          {at === null && !system && (
            <text
              x={Math.min(to.width - RIGHT - reaches, Math.max(LEFT + reaches, to.x(high + 0.5)))}
              y={to.y(price[high]) - 7}
              textAnchor="middle"
              className="fill-text text-[14px] font-bold"
            >
              {peak}
            </text>
          )}
          {at !== null && (
            <circle
              cx={to.x(at + 0.5)}
              cy={to.y(price[at])}
              r="5"
              className="fill-chart stroke-card"
              strokeWidth="2"
            />
          )}
        </>
      )}
    </Frame>
  );
}

const Dashed = ({ children }: { children: ReactNode }) => (
  <Line className="border-t-2 border-dashed border-muted">{children}</Line>
);
/** A day that's been, to go by, in dashes. */
const Was = ({ to, all }: { to: Scales; all: number[] }) => (
  <path
    d={stepped(to, all)}
    fill="none"
    className="stroke-muted"
    strokeWidth="2"
    strokeDasharray="5 5"
  />
);

/** Today, for as far as it's got. */
const Now = ({ to, all, ink }: { to: Scales; all: number[]; ink: string }) => (
  <path d={stepped(to, all)} fill="none" className={ink} strokeWidth="2" strokeLinejoin="round" />
);

/** The wind that's forecast for a day, and what there is to go by for its price, along the same hours. */
export function ForecastChart({
  next,
  was,
  name,
  price,
}: {
  /** GW by the hour */
  next: number[];
  /** GW by the half hour, for as much of the day as there's been */
  was: number[];
  /** Whose the other day's wind is */
  name: string;
  /** £ a MWh by the half hour, on the last whole day, and today for as far as it's got */
  price: { last: number[]; name: string; today?: number[] };
}) {
  const [at, setAt] = useState<number | null>(null);
  const top = Math.max(...next, ...was, 8);
  // An hour's drawn across both its halves, so the two days line up
  const halves = next.flatMap((gw) => [gw, gw]);
  const then = at === null ? undefined : was.at(at);
  const { last, today } = price;
  const other = (
    <>
      {name}
      {then !== undefined && <strong className="tabular-nums">{num(then, 1)}</strong>}
    </>
  );
  const costs = [...last, ...(today ?? [])];
  const [cheap, dear] = [Math.min(0, ...costs), Math.max(20, ...costs)];
  const [lastAt, todayAt] = at === null ? [] : [last.at(at), today?.at(at)];
  const shared = { along: alongDay(halves.length), at, onAt: setAt };
  return (
    <div className="flex flex-col gap-4">
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="font-bold">
            Wind, GW{at !== null && <span className="font-normal">, {clock(at)}</span>}
          </span>
          <span className="flex flex-wrap gap-x-4">
            <Line className="h-1 rounded-full bg-[var(--source-wind)]">
              Forecast
              {at !== null && <strong className="tabular-nums">{num(halves[at], 1)}</strong>}
            </Line>
            {today ? (
              <Line className="h-0.5 rounded-full bg-text">{other}</Line>
            ) : (
              <Dashed>{other}</Dashed>
            )}
          </span>
        </figcaption>
        <Frame
          {...shared}
          height={136}
          low={0}
          top={top}
          lines={3}
          filled={halves.length}
          label={`The wind forecast runs from ${num(Math.min(...next), 1)} to ${num(Math.max(...next), 1)} GW.`}
        >
          {(to) => (
            <>
              <path
                d={`${stepped(to, halves)}V${to.y(0)}H${LEFT}Z`}
                fill={colour("wind")}
                opacity="0.16"
              />
              {today ? <Now to={to} all={was} ink="stroke-text" /> : <Was to={to} all={was} />}
              <path
                d={stepped(to, halves)}
                fill="none"
                stroke={colour("wind")}
                strokeWidth="2.500"
                strokeLinejoin="round"
              />
            </>
          )}
        </Frame>
      </figure>
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="font-bold">What power’s been costing, £ a MWh</span>
          <span className="flex flex-wrap gap-x-4">
            {today && (
              <Line className="h-1 rounded-full bg-chart">
                Today so far
                {todayAt !== undefined && (
                  <strong className="tabular-nums">{pounds(todayAt)}</strong>
                )}
              </Line>
            )}
            <Dashed>
              {price.name}
              {lastAt !== undefined && <strong className="tabular-nums">{pounds(lastAt)}</strong>}
            </Dashed>
          </span>
        </figcaption>
        <Frame
          {...shared}
          height={120}
          low={cheap}
          top={dear}
          lines={3}
          filled={halves.length}
          label={`On ${price.name} power cost from ${pounds(Math.min(...last))} to ${pounds(Math.max(...last))} a MWh.${today ? ` Today it’s been from ${pounds(Math.min(...today))} to ${pounds(Math.max(...today))} so far.` : ""}`}
        >
          {(to) => (
            <>
              <Was to={to} all={last} />
              {today && <Now to={to} all={today} ink="stroke-chart" />}
            </>
          )}
        </Frame>
      </figure>
    </div>
  );
}

/* ---------- Put together ---------- */

/** The half hour that's being looked at, or the day of the year, and running through them. Everything that shows it shares the one. */
export type Playing = {
  at: number | null;
  running: boolean;
  toggle: () => void;
  pick: (to: number | null) => void;
};
export function usePlaying(
  steps: number,
  at: number | null,
  onAt: (at: number | null) => void,
  /** How many to go on by at once */
  by = 1,
): Playing {
  const [running, setRunning] = useState(false);
  useEffect(() => {
    if (!running) return;
    const last = at === steps - 1;
    const wait = setTimeout(
      () => {
        if (last) setRunning(false);
        onAt(last ? null : Math.min(steps - 1, (at ?? -by) + by));
      },
      last ? 900 : 190,
    );
    return () => clearTimeout(wait);
  }, [running, at, steps, by, onAt]);
  return {
    at,
    running,
    toggle: () => {
      if (!running && at === steps - 1) onAt(0);
      setRunning(!running);
    },
    pick: (to) => {
      setRunning(false);
      onAt(to);
    },
  };
}

/** How much each did, over the lot or at the one that's picked. */
function MixKey({ flows, at }: { flows: Flows; at: number | null }) {
  const from = (m: Made) => (at === null ? mean(flows.from[m]) : flows.from[m][at]);
  const all = MADE.reduce((n, m) => n + from(m), 0);
  return (
    <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,7rem),1fr))] gap-x-5 gap-y-1 text-[15px] sm:grid-cols-4">
      {MADE.map((m) => {
        const net = at === null ? 0 : flows.from[m][at] - flows.to[m][at];
        return (
          <li key={m} className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-3.5 shrink-0 rounded-[4px]"
              style={{ background: colour(m) }}
            />
            <span className="min-w-0 flex-1">{nameOf(m, net)}</span>
            <span className="font-bold whitespace-nowrap tabular-nums">
              {at === null ? `${num((from(m) / all) * 100)}%` : num(Math.abs(net), 1)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** What's known of what the grid told everybody to change. Nothing yet, or null if it'll never be. */
export type Told = Flows | null | undefined;

/** How much each was told to change by, over the lot or at the one that's picked. */
function ToldKey({
  flows,
  grid,
  hours,
  at,
}: {
  flows: Flows;
  grid: Day["grid"][];
  hours: number;
  at: number | null;
}) {
  // Everybody's counted in these, and the rest is only the stations on the map
  const whole = (key: "windOff" | "gasOn") => grid.reduce((n, g) => n + g[key], 0);
  const of = (way: keyof Flows, m: Made, name: string) => {
    const all = flows[way][m];
    const is =
      at === null
        ? energy(
            way === "to" && m === "wind"
              ? whole("windOff")
              : way === "from" && m === "gas"
                ? whole("gasOn")
                : all.reduce((a, b) => a + b, 0) * hours,
          )
        : `${num(all[at], all[at] < 0.1 ? 2 : 1)} GW`;
    return all.some(Boolean) && (at === null || all[at] > 0) ? `${is} ${name}` : null;
  };
  return (
    <ul className="grid gap-x-5 gap-y-1 text-[15px] sm:grid-cols-2">
      {TOLD.filter((m) => flows.from[m].some(Boolean) || flows.to[m].some(Boolean)).map((m) => (
        <li key={m} className="flex flex-wrap items-center gap-x-2">
          <span
            aria-hidden
            className="size-3.5 shrink-0 rounded-[4px]"
            style={{ background: colour(m) }}
          />
          <span className="flex-auto">{MADE_NAMES[m]}</span>
          <span className="ml-auto text-sm font-semibold tabular-nums">
            {[of("from", m, "more"), of("to", m, "less")].filter(Boolean).join(", ") || "None"}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** What the grid told everybody to change, or that there's no knowing. */
export function ToldFigure({
  told,
  grid,
  even,
  hours,
  whole,
  along,
  at,
  onAt,
}: {
  told: Told;
  grid: Day["grid"][];
  even: boolean;
  hours: number;
  whole: string;
  along: Along;
} & Time) {
  return (
    <figure>
      <figcaption className="mb-1 font-bold">
        What the grid told them to change, GW{even ? ", averaged over a week" : ""}
      </figcaption>
      {told ? (
        <>
          <ToldChart flows={even ? evened(told) : told} along={along} at={at} onAt={onAt} />
          <p className="mt-2 mb-1 text-sm text-muted">
            {at === null ? `All together, over ${whole}` : along.name(at)}
          </p>
          <ToldKey flows={told} grid={grid} hours={hours} at={at} />
          <p className="mt-2 text-sm text-muted">
            Over the line they were asked to generate more, and under it they were told to generate
            less. It’s drawn from the stations on the map, which is very nearly all of them.
          </p>
        </>
      ) : (
        <p role="status" className="grid min-h-[172px] place-items-center rounded-xl bg-soft p-4">
          {told === null
            ? "Elexon hasn’t got what each station did that day."
            : "Asking every power station…"}
        </p>
      )}
    </figure>
  );
}

type Sheet = {
  flows: Flows;
  /** Whether to draw them evened out over a week, as a year of days is too spiky to read */
  even?: boolean;
  price: number[];
  system: number[];
  avg: number;
  along: Along;
  /** How long each step is */
  hours: number;
  /** Leave it out altogether, and there's no chart of it */
  told?: { flows: Told; grid: Day["grid"][] };
  /** What to call the lot of it */
  whole: string;
};

/** One above another: what generated the power, what it cost, what went in and out of store, and what the grid changed. */
function Sheets({
  flows,
  even,
  price,
  system,
  avg,
  along,
  hours,
  told,
  whole,
  at,
  onAt,
}: Sheet & Time) {
  const { system: both } = useLookingAt();
  const filling = STORES.some((m) => flows.to[m].some((gw) => gw > 0.02));
  const shared = { along, at, onAt };
  const drawn = (f: Flows) => (even ? evened(f) : f);
  const over = even ? ", averaged over a week" : "";
  return (
    <div className="flex flex-col gap-6">
      <figure>
        <figcaption className="mb-1 font-bold">What generated the power, GW{over}</figcaption>
        <MixChart flows={drawn(flows)} {...shared} />
        <p className="mt-2 mb-1 text-sm text-muted">
          {at === null ? `Share of everything generated over ${whole}` : `GW, ${along.name(at)}`}
        </p>
        <MixKey flows={flows} at={at} />
        <p className="mt-2 text-sm text-muted">
          Paler, and under the line, is power going out: abroad, or into store.
        </p>
      </figure>
      <figure>
        <figcaption className="mb-1 flex flex-wrap items-center justify-between gap-x-3">
          <span className="font-bold">What power cost, £ a MWh</span>
          <button
            type="button"
            aria-pressed={both}
            onClick={() => look({ system: !both })}
            className={pressed(both)}
          >
            System price too
          </button>
        </figcaption>
        <PriceChart price={price} system={both ? system : null} avg={avg} {...shared} />
        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
          <Line className="h-1 rounded-full bg-chart">
            Market price
            {at !== null && <strong className="tabular-nums">{pounds(price[at])}</strong>}
          </Line>
          {both && (
            <Line className="h-0.5 rounded-full bg-text">
              System price
              {at !== null && <strong className="tabular-nums">{pounds(system[at])}</strong>}
            </Line>
          )}
          <Line className="border-t-2 border-dotted border-muted">
            Average <strong className="tabular-nums">{pounds(avg)}</strong>
          </Line>
        </p>
        {both && (
          <p className="mt-1.5 text-sm text-muted">
            The system price is what you pay, or get, for generating or using a different amount
            from what you’d said. There’s one for the whole country each half hour.
          </p>
        )}
      </figure>
      <figure>
        <figcaption className="mb-1 font-bold">Batteries and pumped hydro, GW{over}</figcaption>
        <StoreChart flows={drawn(flows)} {...shared} />
        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px]">
          {STORES.map((m) => {
            const net = at === null ? 0 : flows.from[m][at] - flows.to[m][at];
            return (
              <span key={m} className="flex items-center gap-1.5">
                <span
                  aria-hidden
                  className="size-3.5 rounded-[4px]"
                  style={{ background: colour(m) }}
                />
                {MADE_NAMES[m]}
                {at !== null && <strong className="tabular-nums">{num(net, 2)}</strong>}
              </span>
            );
          })}
        </p>
        <p className="mt-1 text-sm text-muted">
          {filling
            ? "Over the line they’re giving power back, and under it they’re filling up."
            : "What they used to fill up isn’t in yet, so this is only what they gave back."}
        </p>
      </figure>
      {told && (
        <ToldFigure
          told={told.flows}
          grid={told.grid}
          even={even ?? false}
          hours={hours}
          whole={whole}
          {...shared}
        />
      )}
    </div>
  );
}

/** Any day, or today for as far as it's got. */
export type Charted = Pick<Day, "date" | "price" | "system" | "made" | "gave">;

/** The charts, the button that runs through them, and what there is to say for wherever it's got to. */
function Run({
  play,
  name,
  sheet,
  onOpen,
}: {
  play: Playing;
  /** What it's a run through */
  name: string;
  sheet: Sheet;
  /** Goes to the one that's picked, if it's somewhere that can be gone to */
  onOpen?: (at: number) => void;
}) {
  const { at, running, pick } = play;
  const still = at !== null && !running;
  const aside = "min-h-11 px-1 text-[15px] font-semibold underline underline-offset-3";
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-2">
        <Quiet onClick={play.toggle}>
          {running ? (
            <Pause className="size-4" aria-hidden />
          ) : (
            <Play className="size-4" aria-hidden />
          )}
          {running ? "Stop" : `Watch the ${name}`}
        </Quiet>
        <p
          aria-live={running ? "off" : "polite"}
          className="text-[15px] font-semibold tabular-nums"
        >
          {at === null
            ? "or drag along a chart"
            : `${sheet.along.name(at)}: ${pounds(sheet.price[at])} a MWh`}
        </p>
        {still && onOpen && (
          <button type="button" onClick={() => onOpen(at)} className={aside}>
            Open this day
          </button>
        )}
        {still && (
          <button type="button" onClick={() => pick(null)} className={aside}>
            Whole {name}
          </button>
        )}
      </div>
      <Sheets {...sheet} at={at} onAt={pick} />
    </div>
  );
}

/** A day's charts, which share a time. */
export const DayCharts = ({
  day,
  play,
  told,
  whole = "the day",
}: {
  day: Charted;
  play: Playing;
  whole?: string;
} & Pick<Sheet, "told">) => (
  <Run
    play={play}
    name="day"
    sheet={{
      flows: flowsIn(day),
      price: day.price,
      system: day.system,
      avg: average(day),
      along: alongDay(day.price.length),
      hours: 0.5,
      told,
      whole,
    }}
  />
);

/** The same ones for a whole year, a day at a time. */
export function YearCharts({
  days,
  told,
  onDay,
}: { days: Day[]; onDay: (date: string) => void } & Pick<Sheet, "told">) {
  const [at, setAt] = useState<number | null>(null);
  const play = usePlaying(days.length, at, setAt, 7);
  return (
    <Run
      play={play}
      name="year"
      onOpen={(i) => onDay(days[i].date)}
      sheet={{
        even: true,
        flows: flowsOver(days),
        price: days.map(average),
        system: days.map((d) => mean(d.system)),
        avg: averageOver(days),
        along: alongDays(days),
        hours: 24,
        told,
        whole: "the year",
      }}
    />
  );
}

/** The numbers behind the charts: by the hour for a day, and by the month for any more than one. */
export function Numbers({ days, name }: { days: Charted[]; name: string }) {
  const one = days.length === 1 ? days[0] : null;
  const rows = one
    ? one.price.flatMap((_, i) => (i % 2 ? [] : [{ name: clock(i), days: [one], at: i }]))
    : [...Map.groupBy(days, (d) => d.date.slice(0, 7))]
        // The odd day or two either end isn't a month
        .filter(([, all]) => all.length > 20)
        .map(([month, all]) => ({
          name: monthName(month),
          days: all,
          at: null,
        }));
  const title = `${name} in numbers`;
  return (
    <details>
      <summary className="min-h-11 cursor-pointer py-2 font-semibold underline underline-offset-3">
        {title}
      </summary>
      <p className="pb-1 text-[15px] text-muted">
        GW generated, and £ a MWh{one ? "" : ", averaged over each month"}. The rest is mostly wood
        pellets, with some hydro. A minus is power going out.
      </p>
      <div
        className="scrolls overflow-x-auto"
        // Somewhere that scrolls has to be reachable by keyboard
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        role="region"
        aria-label={title}
      >
        <table className="w-full text-right text-[15px] whitespace-nowrap tabular-nums [&_td]:px-1.5 [&_td]:py-1 [&_th]:px-1.5 [&_th]:py-1">
          <thead>
            <tr className="border-b border-edge">
              <th scope="col" className="sticky left-0 bg-card text-left">
                {one ? "Time" : "Month"}
              </th>
              {MADE.map((m) => (
                <th key={m} scope="col">
                  {MADE_NAMES[m]}
                </th>
              ))}
              <th scope="col">Market price</th>
              <th scope="col">System price</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const of = (all: (d: Charted) => number[]) =>
                r.at === null ? mean(r.days.flatMap(all)) : all(r.days[0])[r.at];
              return (
                <tr key={r.name} className="border-b border-edge">
                  <th scope="row" className="sticky left-0 bg-card text-left font-normal">
                    {r.name}
                  </th>
                  {MADE.map((m) => (
                    <td key={m}>
                      {num(
                        of((d) => d.made[m]),
                        1,
                      )}
                    </td>
                  ))}
                  <td>{pounds(of((d) => d.price))}</td>
                  <td>{pounds(of((d) => d.system))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </details>
  );
}
/** Which price it is, wherever there's a price. */
export const WhichPrice = () => (
  <details className="rounded-xl bg-soft px-4 py-1 text-[15px]">
    <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">Which price is this?</summary>
    <div className="flex flex-col gap-1.5 pb-3">
      <p>
        The <strong>market index price</strong>: the average that power changed hands for on the
        exchange in the run-up to each half hour. It’s free to use, there’s one for every half hour,
        and it’s the one you’re guessing. GWA is worked out from it too.
      </p>
      <p>
        The <strong>day-ahead price</strong> is set at auction the day before, so a GWA worked out
        on that will come out a bit different.
      </p>
      <p>
        The <strong>system price</strong> is what anyone who’s out of balance pays or gets. It’s one
        number for the whole country.
      </p>
      <p>
        <strong>Balancing prices</strong> are different at every station. Each one names its own,
        for turning up and for turning down. They’re on the map.
      </p>
    </div>
  </details>
);
