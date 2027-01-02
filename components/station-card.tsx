"use client";

import { useState, type ReactNode } from "react";

import type { Playing } from "@/components/charts";
import {
  Frame,
  Line,
  alongDay,
  alongDays,
  stepped,
  type Along,
  type Time,
} from "@/components/frame";
import { Paid } from "@/components/pattern";
import { Portrait } from "@/components/portrait";
import { WORDS } from "@/components/ui";
import { cn } from "@/lib/cn";
import { EVENED, average, dayName, even, type Day } from "@/lib/day";
import { look } from "@/lib/looking";
import { useStationYear, useWholeYear } from "@/lib/queries";
import { INK, WORTH_SAYING, nth, pricedAt, type Seen } from "@/lib/seen";
import { SITE_NAMES, isStore, type Priced, type StationKind } from "@/lib/station";
import { energy, money, num, pounds } from "@/lib/units";
import type { StationYear } from "@/lib/year";

/* ---------- Its charts ---------- */

/** What a station did at every step along a chart, in MW, and £ a MWh. */
type Ran = {
  along: Along;
  out: number[];
  /** What it took to fill up */
  filled: number[];
  /** What it was told not to generate. Nothing for a store, which fills up instead */
  held: number[];
  price: number[];
};

const ranIn = (s: Seen, { price }: Priced): Ran => {
  const each = (of: (i: number) => number) => price.map((_, i) => of(i));
  return {
    along: alongDay(price.length),
    out: each((i) => Math.max(0, s.shift?.mw?.[i] ?? 0)),
    filled: each((i) => Math.max(0, -(s.shift?.mw?.[i] ?? 0))),
    held: each((i) => (isStore(s.kind) ? 0 : (s.shift?.down?.[i] ?? 0) * 2)),
    price,
  };
};
const ranOver = (s: Seen, year: StationYear, all: Day[]): Ran => {
  // Yesterday might not be in with the rest of the year yet
  const days = all.slice(0, year.mwh.length);
  const each = (of: (number | null)[] | undefined) =>
    days.map((d, i) => ((of?.at(i) ?? 0) * 2) / d.price.length);
  return {
    along: alongDays(days),
    out: each(year.mwh),
    filled: each(year.filled),
    held: each(isStore(s.kind) ? undefined : year.down),
    price: days.map(average),
  };
};

/** What it generated, with what it would have on top if it hadn't been told to stop, and the market price under that. */
function RanChart({
  s,
  ran,
  about,
  weekly = false,
  at,
  onAt,
}: {
  s: Seen;
  ran: Ran;
  about: boolean;
  /** Whether to draw it evened out over a week, as a year of days is too spiky to read */
  weekly?: boolean;
} & Time) {
  const { along, out, filled, held, price } = ran;
  const drawn = (all: number[]) => (weekly ? even(all) : all);
  const could = drawn(out.map((n, i) => n + held[i]));
  const down = drawn(filled.map((n) => -n));
  const fills = filled.some((n) => n >= 0.5);
  const store = fills ? "Charging and discharging" : "Discharging";
  const title = isStore(s.kind) ? store : "Output";
  const holds = s.now.down >= WORTH_SAYING && held.some(Boolean);
  const [cheap, dear] = [Math.min(0, ...price), Math.max(...price, 20)];
  const shared = { along, filled: out.length, at, onAt };
  const mean = out.reduce((n, mw) => n + mw, 0) / out.length;
  const swatch = (children: ReactNode, paler: boolean) => (
    <span className="flex items-center gap-1.5">
      <span
        aria-hidden
        className="size-3.5 shrink-0 rounded-[4px]"
        style={{ background: INK[s.kind], opacity: paler ? 0.4 : 1 }}
      />
      {children}
    </span>
  );
  return (
    <div className="flex flex-col gap-3">
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="font-bold">
            {title}
            {about && " (estimate)"}, MW{weekly && EVENED.heading}
          </span>
          <span className="flex flex-wrap gap-x-4">
            {swatch(
              <>
                {isStore(s.kind) ? "Discharged" : "Generated"}{" "}
                {at !== null && <strong className="tabular-nums">{num(out[at])}</strong>}
              </>,
              false,
            )}
            {fills &&
              swatch(
                <>
                  {" "}
                  Charged{" "}
                  {at !== null && <strong className="tabular-nums">{num(filled[at])}</strong>}
                </>,
                true,
              )}
            {holds &&
              swatch(
                <>
                  {" "}
                  Turned down{" "}
                  {at !== null && <strong className="tabular-nums">{num(held[at])}</strong>}
                </>,
                true,
              )}
          </span>
        </figcaption>
        <Frame
          {...shared}
          height={132}
          low={Math.min(0, ...down)}
          top={Math.max(...could, 1)}
          lines={3}
          label={`${s.name} ${isStore(s.kind) ? "discharged" : "generated"} at most ${num(Math.max(...out))} MW, and ${num(mean)} on average.${fills ? ` It charged at up to ${num(Math.max(...filled))} MW.` : ""}${holds ? ` It was turned down by up to ${num(Math.max(...held))} MW.` : ""}`}
        >
          {(to) => {
            const area = (all: number[]) => `${stepped(to, all)}V${to.y(0)}H${to.x(0)}Z`;
            return (
              <g fill={INK[s.kind]}>
                {holds && <path d={area(could)} opacity="0.4" />}
                <path d={area(drawn(out))} />
                {fills && <path d={area(down)} opacity="0.4" />}
              </g>
            );
          }}
        </Frame>
        {weekly && <p className="mt-1 text-sm text-muted">{EVENED.note}</p>}
      </figure>
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <Line className="h-1 rounded-full bg-chart">
            <span className="font-bold">Market price, £ a MWh</span>
            {at !== null && <strong className="tabular-nums">{pounds(price[at])}</strong>}
          </Line>
        </figcaption>
        <Frame
          {...shared}
          height={104}
          low={cheap}
          top={dear}
          lines={2}
          label={`The market price ran from ${pounds(Math.min(...price))} to ${pounds(dear)} a MWh.`}
        >
          {(to) => (
            <path
              d={stepped(to, price)}
              fill="none"
              className="stroke-chart"
              strokeWidth={price.length > 100 ? 1.5 : 2.5}
              strokeLinejoin="round"
            />
          )}
        </Frame>
      </figure>
    </div>
  );
}

/** Its charts over the year, which have a day picked out on them and not a time. */
function OverYear({ s, year, days }: { s: Seen; year: StationYear; days: Day[] }) {
  const [at, setAt] = useState<number | null>(null);
  const on = at === null ? undefined : days.at(at);
  return (
    <>
      <p className="flex min-h-11 flex-wrap items-center gap-x-3 text-[15px] font-semibold">
        {on ? dayName(on.date) : "Drag along a chart to pick a day"}
        {on && (
          <button
            type="button"
            onClick={() => look({ span: "day", date: on.date })}
            className={WORDS}
          >
            Open this day
          </button>
        )}
      </p>
      <RanChart s={s} ran={ranOver(s, year, days)} about={false} weekly at={at} onAt={setAt} />
    </>
  );
}

/* ---------- What it took in ---------- */

/** About what it got on the market and for balancing, and the two together, as bars from the same nothing. */
function TookIn({
  s,
  soFar,
  known,
  children,
}: {
  s: Seen;
  soFar: boolean;
  /** Whether there's any saying what it made on the market */
  known: boolean;
  children: ReactNode;
}) {
  const { sold, downPaid, upPaid } = s.now;
  const balancing = downPaid + upPaid;
  const rows = [
    { name: "Market", is: sold, ink: "var(--chart)" },
    { name: "Balancing", is: balancing, ink: "var(--map-high)" },
    { name: "Total", is: sold === null ? null : sold + balancing, ink: "var(--text)" },
  ].filter((r) => known || r.name === "Balancing");
  const all = rows.map((r) => r.is ?? 0);
  const [least, most] = [Math.min(0, ...all), Math.max(0, ...all)];
  const part = (n: number) => (most > least ? (n / (most - least)) * 100 : 0);
  return (
    <section aria-label="Estimated income" className="border-t border-edge pt-3">
      <h3 className="display text-xl">Estimated income{soFar ? " so far" : ""}</h3>
      <dl className="mt-1 flex flex-col gap-1.5 text-[15px]">
        {rows.map(({ name, is, ink }) => (
          <div key={name} className="grid grid-cols-[96px_minmax(0,1fr)_76px] items-center gap-2">
            <dt>{name}</dt>
            <dd className="contents">
              <span aria-hidden className="relative block h-4">
                <span
                  className="absolute inset-y-0 rounded-[3px]"
                  style={{
                    left: `${part(Math.min(is ?? 0, 0) - least)}%`,
                    width: `${part(Math.abs(is ?? 0))}%`,
                    background: ink,
                  }}
                />
                <span
                  className="absolute -inset-y-1 w-px bg-muted"
                  style={{ left: `${part(-least)}%` }}
                />
              </span>
              <strong className="text-right tabular-nums">{is === null ? "…" : money(is)}</strong>
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-2 flex flex-col gap-2 text-[15px] empty:hidden">{children}</div>
      <p className="mt-2 text-sm text-muted">
        {known
          ? `${
              isStore(s.kind)
                ? "Market income is the power it planned to sell less the power it planned to buy, at the market price."
                : "Market income is the power it planned to generate, at the market price. It keeps this even if NESO then turns it down."
            } Contracts and subsidies aren’t included.`
          : "There’s no charging data yet, so we can’t work out its market income."}
      </p>
    </section>
  );
}

/* ---------- The words ---------- */

/** Something worth knowing about what it did, if there is anything. */
function remark(s: Seen) {
  const t = s.now;
  if (s.kind === "wind" && t.down > t.gwh && t.down > 0.2) {
    return "It was turned down by more than it generated, most likely because the power lines nearby were full.";
  }
  if (t.up > t.gwh * 0.4 && t.up > WORTH_SAYING && s.kind === "gas") {
    return "Much of this was because NESO turned it up.";
  }
  return null;
}

const SAVED: Record<StationKind, string> = {
  wind: "so it paid some of the money back",
  solar: "so it paid some of the money back",
  nuclear: "so it paid some of the money back",
  gas: "and it saved on gas, so it paid some of the money back",
  diesel: "and it saved on fuel, so it paid some of the money back",
  biomass: "and it saved on fuel, so it paid some of the money back",
  hydro: "and it kept the water, so it paid some of the money back",
  pumped: "",
  battery: "",
};

/** Why it was paid for being told to generate less, or paid for it itself. Nothing's said about pennies. */
function whyPaid(s: Seen, explained: boolean) {
  const { down, downPaid } = s.now;
  if (Math.abs(downPaid) < 500 || down < WORTH_SAYING) return null;
  if (downPaid < 0) {
    return isStore(s.kind)
      ? "Turning down usually means NESO sold it cheap power to charge with."
      : `It had already sold the power it was turned down by, ${SAVED[s.kind]}.`;
  }
  return (s.kind === "wind" || s.kind === "solar") && !explained
    ? "Turning down saves it no fuel and can lose it support payments, so it gets paid to."
    : null;
}

/** What a GWA's for, and how it does next to the average price. */
const nextTo = (gwa: number | null, avg: number) =>
  gwa === null ? null : `a MWh${avg > 1 ? `, ${num((gwa / avg) * 100)}% of average` : ""}`;

const Stat = ({
  name,
  is,
  more,
  wide = false,
}: {
  name: string;
  is: string;
  more: string | null;
  /** Across both columns */
  wide?: boolean;
}) => (
  // Its rows are the whole lot's, so the figures line up where a name next door takes two lines
  <div
    className={cn(
      "row-span-3 grid grid-rows-subgrid gap-0 rounded-xl bg-soft px-3 py-2",
      wide && "col-span-2",
    )}
  >
    <dt className="text-sm text-muted">{name}</dt>
    <dd className="contents">
      <span className="display text-xl tabular-nums">{is}</span>
      {more && <span className="text-sm">{more}</span>}
    </dd>
  </div>
);

/** What it was told to change by, and what each MWh of that came to. */
const changed = (gwh: number, paid: number) => {
  const at = pricedAt(gwh, paid);
  return {
    is: at === null ? "None" : energy(gwh),
    more:
      at === null
        ? null
        : Math.abs(at) < 0.5
          ? "For almost nothing"
          : `${at < 0 ? "It paid" : "For"} ${pounds(Math.abs(at))} a MWh`,
  };
};

/** One station, over a day, today so far or the year. Whichever it is, it's the same things in the same order. */
export function StationCard({
  s,
  rank,
  days,
  day,
  live,
  planned,
  avg,
  filling,
  at,
  play,
}: {
  s: Seen;
  /** Where it comes among its own kind, and how many of them there are */
  rank: { at: number; of: number };
  days: Day[];
  /** Nothing, if it's over the year */
  day: Priced | null;
  live: boolean;
  planned: boolean;
  avg: number;
  /** Whether it's known what anybody used to fill up. It isn't for some older days */
  filling: boolean;
  at: number | null;
  play: Playing;
}) {
  const { data: year, isError } = useStationYear(s.id);
  const { data: whole } = useWholeYear();
  const t = s.now;
  const store = isStore(s.kind);
  const note = live ? null : remark(s);
  const about = s.shift?.about ? " (estimate)" : "";
  const pattern = (s.kind === "wind" && whole?.patterns[s.id]) || null;
  const why = whyPaid(s, pattern !== null);
  return (
    <section
      aria-label={s.name}
      aria-live={play.running ? "off" : "polite"}
      className="flex flex-col gap-3 rounded-2xl border-2 px-4 py-3"
      style={{ borderColor: INK[s.kind] }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="display text-2xl">{s.name}</h2>
          <p className="text-[15px] text-muted">
            {SITE_NAMES[s.kind]},{" "}
            {t.gwh >= WORTH_SAYING
              ? `${nth(rank.at)} of ${rank.of} by output${live ? " so far today" : ""}`
              : `${t.gwh > 0 ? "hardly any" : "no"} output${live ? " so far today" : ""}`}
          </p>
        </div>
        <Portrait s={s} whole={at === null} />
      </div>
      <dl className="grid grid-cols-2 gap-2">
        <Stat
          name={`${store ? "Discharged" : "Generated"}${live ? " so far" : ""}${about}`}
          is={energy(t.gwh)}
          more={`${num(s.flatOut * 100)}% capacity factor`}
        />
        <Stat
          name={store ? "Discharge GWA" : "GWA"}
          is={t.gwa === null ? "None" : pounds(t.gwa)}
          more={nextTo(t.gwa, avg)}
        />
        {store && (
          <>
            <Stat
              name={`Charged${live ? " so far" : ""}${about}`}
              is={t.filled ? energy(t.filled) : filling ? "None" : "No data yet"}
              more={null}
            />
            <Stat
              name="Charge GWA"
              is={t.filledAt === null ? (filling ? "None" : "No data yet") : pounds(t.filledAt)}
              more={nextTo(t.filledAt, avg)}
            />
            {t.gwa !== null && t.filledAt !== null && (
              <Stat
                wide
                name="Spread"
                is={pounds(t.gwa - t.filledAt)}
                more="a MWh, discharge GWA less charge GWA"
              />
            )}
          </>
        )}
        <Stat name="Turned down" {...changed(t.down, t.downPaid)} />
        <Stat name="Turned up" {...changed(t.up, t.upPaid)} />
      </dl>
      <div>
        {day ? (
          <RanChart
            s={s}
            ran={ranIn(s, day)}
            about={s.shift?.about ?? false}
            at={at}
            onAt={play.pick}
          />
        ) : year ? (
          <OverYear s={s} year={year} days={days} />
        ) : (
          <p role="status" className="grid min-h-[20rem] place-items-center rounded-xl bg-soft p-4">
            {isError
              ? "Couldn’t load its year."
              : year === null
                ? "It didn’t run over the past year."
                : "Loading its year…"}
          </p>
        )}
      </div>
      <TookIn s={s} soFar={live} known={!store || filling}>
        {[why, note].map((line) => line && <p key={line}>{line}</p>)}
      </TookIn>
      {s.shift?.about && !planned && (
        <p className="text-sm text-muted">
          Some of its meter readings for this day are missing or wrong, so these figures use its
          plans and any changes NESO asked for.
        </p>
      )}
      {s.kind === "wind" && year && whole && (
        <Paid
          name={s.name}
          year={year}
          pattern={pattern}
          dates={days.map((d) => d.date)}
          ring={day?.date ?? null}
        />
      )}
      <p className="text-sm text-muted">
        Capacity factor is measured against its highest output in the past year, {num(s.most)} MW.{" "}
        {s.near && " Its place on the map is approximate."}
      </p>
    </section>
  );
}
