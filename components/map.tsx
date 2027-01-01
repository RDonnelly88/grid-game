"use client";

import { Pause, Play } from "lucide-react";
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";

import { DATA, useWidth, type Playing } from "@/components/charts";
import { Ron } from "@/components/people";
import { Pick, Quiet } from "@/components/ui";
import { pounds } from "@/lib/cast";
import { cn } from "@/lib/cn";
import { BRITAIN, MAP, NEARBY } from "@/lib/coast";
import { average, averageOver, clock, dayName, type Day } from "@/lib/day";
import {
  KIND_NAMES,
  dayTotals,
  fileOf,
  type Live,
  type Priced,
  type Shift,
  type Station,
  type StationDay,
  type Stations,
  type StationKind,
  type Totals,
} from "@/lib/station";
import { money, num } from "@/lib/units";

/* ---------- Getting hold of it ---------- */

const kept = new Map<string, Promise<unknown>>();
/** Each file's only fetched the once. One that fails can be asked for again. */
function get<T>(path: string) {
  const before = kept.get(path);
  if (before) return before as Promise<T>;
  const now = fetch(DATA + path).then((r) =>
    r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status))),
  );
  kept.set(path, now);
  now.catch(() => kept.delete(path));
  return now;
}

type Got<T> = { path: string; value: T | null };
/** Null while it's coming, and "none" if it can't be had. */
// oxlint-disable-next-line typescript/no-unnecessary-type-parameters -- what each file holds is the caller's to say
function useFile<T>(path: string | null): T | null | "none" {
  const [got, setGot] = useState<Got<T> | null>(null);
  useEffect(() => {
    if (!path) return;
    let gone = false;
    get<T>(path).then(
      (value) => !gone && setGot({ path, value }),
      () => !gone && setGot({ path, value: null }),
    );
    return () => {
      gone = true;
    };
  }, [path]);
  if (!path || got?.path !== path) return null;
  return got.value ?? "none";
}

/** Every station, once they're here. */
export function useStations() {
  const got = useFile<Stations>("stations.json");
  return got === "none" || !got ? null : got.all;
}

/* ---------- What's shown ---------- */

const SHOWS = { made: "Generated", earned: "Earned (GWA)", moved: "Balancing" } as const;
type Show = keyof typeof SHOWS;

const INK: Record<StationKind, string> = {
  wind: "var(--source-wind)",
  solar: "var(--source-solar)",
  nuclear: "var(--source-nuclear)",
  gas: "var(--source-gas)",
  biomass: "var(--source-other)",
  hydro: "var(--source-other)",
  pumped: "var(--source-other)",
  battery: "var(--source-other)",
};
/** The rest share a colour, as they do on the charts */
const GROUPS = {
  wind: ["wind"],
  solar: ["solar"],
  nuclear: ["nuclear"],
  gas: ["gas"],
  rest: ["biomass", "hydro", "pumped", "battery"],
} as const satisfies Record<string, readonly StationKind[]>;
type Group = keyof typeof GROUPS;
const GROUP_NAMES: Record<Group, string> = {
  wind: "Wind",
  solar: "Solar",
  nuclear: "Nuclear",
  gas: "Gas",
  rest: "Hydro, batteries, biomass",
};
const groupOf = (k: StationKind) =>
  (Object.keys(GROUPS) as Group[]).find((g) => (GROUPS[g] as readonly StationKind[]).includes(k))!;

/** Under or over the average price, in five steps */
const STEPS = [
  { to: 80, ink: "var(--map-low)", name: "Under 80%" },
  { to: 95, ink: "var(--map-lowish)", name: "80 to 95%" },
  { to: 105, ink: "var(--map-even)", name: "About average" },
  { to: 120, ink: "var(--map-highish)", name: "105 to 120%" },
  { to: Number.POSITIVE_INFINITY, ink: "var(--map-high)", name: "Over 120%" },
];
const stepOf = (part: number) => STEPS.find((s) => part < s.to)!;
const LESS = "var(--map-low)";
const MORE = "var(--map-high)";

const PLACES = {
  all: "All of it",
  highlands: "Highlands",
  scotland: "South Scotland",
  north: "The north",
  south: "The south",
} as const;
type Place = keyof typeof PLACES;
const SHAPE = MAP.height / MAP.width;
const LOOK: Record<Place, { x: number; y: number; w: number }> = {
  all: { x: 0, y: 0, w: MAP.width },
  highlands: { x: 135, y: 215, w: 345 },
  scotland: { x: 165, y: 465, w: 250 },
  north: { x: 250, y: 505, w: 330 },
  south: { x: 160, y: 665, w: 310 },
};

type Seen = Station & {
  now: Totals;
  shift?: Shift;
  /** MW: over the day, or at the time that's picked */ mw: number;
  less: number;
  more: number;
};

function look(
  stations: Station[],
  day: Priced | null,
  all: StationDay["all"] | null,
  at: number | null,
  hours: number,
): Seen[] {
  return stations.map((s) => {
    if (!day || !all) {
      return {
        ...s,
        now: s,
        mw: (s.gwh * 1000) / hours,
        less: (s.down * 1000) / hours,
        more: (s.up * 1000) / hours,
      };
    }
    const shift = all[s.id];
    const now = dayTotals(shift, day);
    const halves = day.price.length;
    const of = (list: number[] | undefined, whole: number) =>
      at === null ? whole : (list?.[at] ?? 0);
    return {
      ...s,
      now,
      shift,
      mw: of(shift?.mw, (now.gwh * 2000) / halves),
      less: at === null ? (now.down * 2000) / halves : of(shift?.down, 0) * 2,
      more: at === null ? (now.up * 2000) / halves : of(shift?.up, 0) * 2,
    };
  });
}

/* ---------- The map ---------- */

const radius = (mw: number, show: Show) =>
  Math.sqrt(Math.max(0, mw)) * (show === "moved" ? 1.35 : 0.92);
const vane = "M-0.700 0C-2 -4 -1.400 -10 0 -15C1 -10 1.400 -4 0.700 0Z";

function Mark({
  s,
  show,
  avg,
  zoom,
  picked,
}: {
  s: Seen;
  show: Show;
  avg: number;
  zoom: number;
  picked: boolean;
}) {
  const by = zoom ** 0.55;
  const size = (mw: number) => radius(mw, show) / by;
  const dot = 2.2 / by;
  const ring = (r: number) =>
    picked && (
      <circle r={r + 4 / by} fill="none" className="stroke-text" strokeWidth={2.4 / zoom ** 0.7} />
    );
  const at = `translate(${s.x} ${s.y})`;
  if (show === "moved") {
    const big = Math.max(size(s.less), size(s.more));
    if (big < 0.8 / by) {
      return (
        <g transform={at}>
          <circle r={dot * 0.8} className="fill-muted" opacity="0.35" />
          {ring(dot)}
        </g>
      );
    }
    return (
      <g transform={at}>
        {s.less > 0 && (
          <circle
            r={Math.max(dot, size(s.less))}
            fill={LESS}
            opacity="0.82"
            className="stroke-card"
            strokeWidth={1 / by}
          />
        )}
        {s.more > 0 && (
          <circle
            r={Math.max(dot, size(s.more))}
            fill={MORE}
            opacity="0.82"
            className="stroke-card"
            strokeWidth={1 / by}
          />
        )}
        {ring(big)}
      </g>
    );
  }
  const r = size(s.mw);
  if (s.mw < 0.5) {
    return (
      <g transform={at}>
        <circle r={dot * 0.8} className="fill-muted" opacity="0.35" />
        {ring(dot)}
      </g>
    );
  }
  const fill =
    show === "earned"
      ? s.now.gwa === null || avg <= 1
        ? "var(--map-even)"
        : stepOf((s.now.gwa / avg) * 100).ink
      : INK[s.kind];
  const turns = s.kind === "wind" && r * zoom > 7;
  return (
    <g transform={at}>
      <circle
        r={Math.max(dot, r)}
        fill={fill}
        opacity="0.88"
        className="stroke-card"
        strokeWidth={1 / by}
      />
      {turns && (
        <g transform={`scale(${r / 17})`}>
          <g
            className="blades"
            style={
              {
                "--spin": `${(1.6 / Math.max(0.12, Math.min(1, s.mw / s.most))).toFixed(1)}s`,
              } as CSSProperties
            }
          >
            <circle r="15" fill="none" />
            {[0, 120, 240].map((a) => (
              <path key={a} d={vane} fill="#ffffff" transform={`rotate(${a})`} />
            ))}
          </g>
          <circle r="1.800" fill="#ffffff" />
        </g>
      )}
      {ring(Math.max(dot, r))}
    </g>
  );
}

function Drawing({
  seen,
  show,
  avg,
  place,
  picked,
  onPick,
  label,
}: {
  seen: Seen[];
  show: Show;
  avg: number;
  place: Place;
  picked: number | null;
  onPick: (id: number) => void;
  label: string;
}) {
  const view = LOOK[place];
  const zoom = MAP.width / view.w;
  const from = useRef<{ x: number; y: number } | null>(null);
  const sizeOf = (s: Seen) => (show === "moved" ? Math.max(s.less, s.more) : s.mw);
  const tap = (e: PointerEvent<SVGSVGElement>) => {
    const start = from.current;
    from.current = null;
    // A scroll that began on the map isn't a tap
    if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return;
    const box = e.currentTarget.getBoundingClientRect();
    const per = view.w / box.width;
    const [x, y] = [view.x + (e.clientX - box.left) * per, view.y + (e.clientY - box.top) * per];
    // The nearest edge wins, so a wee one beside a big one can still be got at
    const far = (s: Seen) =>
      Math.hypot(s.x - x, s.y - y) - (radius(sizeOf(s), show) / zoom ** 0.55) * 0.6;
    const near = seen.reduce((a, b) => (far(a) < far(b) ? a : b));
    if (far(near) < 26 * per) onPick(near.id);
  };
  // Biggest first, so the wee ones are on top, and whichever's picked is on top of them all
  const order = [...seen].toSorted(
    (a, b) => Number(a.id === picked) - Number(b.id === picked) || sizeOf(b) - sizeOf(a),
  );
  return (
    <svg
      viewBox={`${view.x} ${view.y} ${view.w} ${view.w * SHAPE}`}
      role="img"
      aria-label={label}
      className="block w-full cursor-pointer touch-pan-y rounded-xl select-none"
      style={{ background: "var(--map-sea)" }}
      onPointerDown={(e) => (from.current = { x: e.clientX, y: e.clientY })}
      onPointerUp={tap}
    >
      <path d={NEARBY} fill="var(--map-near)" />
      <path
        d={BRITAIN}
        fill="var(--map-land)"
        stroke="var(--map-shore)"
        strokeWidth={1.4 / zoom}
        strokeLinejoin="round"
      />
      {/* Ron's gone to have a look at Dogger Bank */}
      <g transform="translate(560 262)" aria-hidden>
        <g className="bob">
          <g transform="translate(2 -9) scale(1.300)">
            <Ron />
          </g>
          <path d="M-26 -4H30L22 12H-17Z" fill="#e3202c" />
          <path d="M-26 -4H30L28 1H-23.500Z" fill="#ffcb2e" />
        </g>
        <path
          d="M-40 14q8 -6 16 0t16 0t16 0t16 0t16 0"
          fill="none"
          stroke="#ffffff"
          strokeWidth="2.500"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
      {order.map((s) => (
        <Mark key={s.id} s={s} show={show} avg={avg} zoom={zoom} picked={s.id === picked} />
      ))}
    </svg>
  );
}

function Key({ show, off, onOff }: { show: Show; off: Set<Group>; onOff: (g: Group) => void }) {
  if (show === "made") {
    return (
      <div role="group" aria-label="What to show" className="flex flex-wrap gap-1.5">
        {(Object.keys(GROUPS) as Group[]).map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={!off.has(g)}
            onClick={() => onOff(g)}
            className={cn(
              "flex min-h-11 items-center gap-2 rounded-lg border border-edge px-3 text-[15px] hover:bg-soft",
              off.has(g) && "line-through opacity-50",
            )}
          >
            <span
              aria-hidden
              className="size-3.5 rounded-full"
              style={{ background: INK[GROUPS[g][0]] }}
            />
            {GROUP_NAMES[g]}
          </button>
        ))}
      </div>
    );
  }
  const items =
    show === "moved"
      ? [
          { ink: LESS, name: "Told to generate less" },
          { ink: MORE, name: "Asked to generate more" },
        ]
      : STEPS;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[15px]">
      {items.map((s) => (
        <li key={s.name} className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 rounded-full" style={{ background: s.ink }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/* ---------- One station ---------- */

/** What it generated through the day, and what it would've if it hadn't been told to stop. */
function ShiftChart({
  s,
  day,
  live,
  at,
  onAt,
}: {
  s: Seen;
  day: Priced;
  live: boolean;
  at: number | null;
  onAt: (n: number | null) => void;
}) {
  const { ref, width } = useWidth();
  const [H, L] = [112, 44];
  const halves = day.price.length;
  // Today's drawn with room for the rest of it
  const wide = live ? Math.max(48, halves) : halves;
  const mw = Array.from({ length: halves }, (_, i) => s.shift?.mw?.[i] ?? 0);
  // Told to generate less, a battery or a pumped hydro station fills up, which isn’t something it would have generated
  const held = s.now.down >= 0.05 && s.kind !== "battery" && s.kind !== "pumped";
  const could = mw.map((n, i) => n + (held ? (s.shift?.down?.[i] ?? 0) * 2 : 0));
  const top = Math.max(...could, 1) * 1.08;
  const x = (i: number) => L + (i / wide) * (width - L - 4);
  const y = (n: number) => 6 + (1 - n / top) * (H - 28);
  const steps = (all: number[]) =>
    all
      .map((n, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(n).toFixed(1)}H${x(i + 1).toFixed(1)}`)
      .join("");
  const point = (e: PointerEvent<SVGSVGElement>) =>
    onAt(
      Math.max(
        0,
        Math.min(
          halves - 1,
          Math.floor(
            ((e.clientX - e.currentTarget.getBoundingClientRect().left - L) / (width - L - 4)) *
              wide,
          ),
        ),
      ),
    );
  return (
    <figure ref={ref}>
      <figcaption className="flex flex-wrap gap-x-4 text-sm">
        <span className="flex items-center gap-1.5">
          <span aria-hidden className="size-3 rounded-[3px]" style={{ background: INK[s.kind] }} />
          {s.shift?.about ? "Generated, about, MW" : "Generated, MW"}
        </span>
        {held && (
          <span className="flex items-center gap-1.5">
            <span aria-hidden className="w-5 border-t-2 border-dashed border-text" />
            If it hadn’t been told to generate less
          </span>
        )}
      </figcaption>
      <svg
        width={width}
        height={H}
        role="img"
        aria-label={`${s.name} generated at most ${num(Math.max(...mw))} MW, and on average ${num((s.now.gwh * 2000) / halves)}.`}
        className="block touch-pan-y select-none"
        onPointerDown={point}
        onPointerMove={(e) => (e.buttons || e.pointerType === "mouse") && point(e)}
      >
        {[0, top / 1.08].map((n) => (
          <g key={n}>
            <line x1={L} x2={width - 4} y1={y(n)} y2={y(n)} className="stroke-edge" />
            <text
              x={L - 6}
              y={y(n) + 4}
              textAnchor="end"
              className="fill-muted text-[13px] tabular-nums"
            >
              {num(n)}
            </text>
          </g>
        ))}
        <path d={`${steps(mw)}V${y(0)}H${L}Z`} fill={INK[s.kind]} />
        {held && (
          <path
            d={steps(could)}
            fill="none"
            className="stroke-text"
            strokeWidth="2"
            strokeDasharray="4 4"
          />
        )}
        {at !== null && (
          <rect
            x={x(at)}
            y="2"
            width={Math.max(2, x(1) - x(0))}
            height={H - 24}
            className="fill-text"
            opacity="0.25"
          />
        )}
        {[0, 12, 24, 36].map((h) => (
          <text
            key={h}
            x={x(h)}
            y={H - 4}
            textAnchor={h ? "middle" : "start"}
            className="fill-muted text-[13px]"
          >
            {clock(h).replace("12pm", "Midday")}
          </text>
        ))}
      </svg>
    </figure>
  );
}

function remark(s: Seen, one: boolean) {
  const t = s.now;
  if (s.kind === "wind" && t.down > t.gwh && t.down > 0.2) {
    return "Ready and willing, and told to sit still. It’s wires we’re short of, not wind.";
  }
  if (t.gwh === 0 && s.kind === "gas") {
    return one ? "Not needed. Bernie’s delighted." : "Hardly needed.";
  }
  if (t.gwh === 0) return one ? "Had the day off." : "Had the year off.";
  if (t.up > t.gwh * 0.4 && s.kind === "gas") {
    return "A lot of that was by request, to fill in where the wires can’t reach.";
  }
  if (s.kind === "battery") return "Buys low, sells high, has a nap. Celia’s very proud.";
  if (s.kind === "pumped") {
    return "Water at the top, water at the bottom, and everybody’s kettle in between.";
  }
  return null;
}

const SAVED: Record<StationKind, string> = {
  wind: "It had already sold that power and kept the money, so it gave some of it back.",
  solar: "It had already sold that power and kept the money, so it gave some of it back.",
  nuclear: "It had already sold that power and kept the money, so it gave some of it back.",
  gas: "It had already sold that power and kept the money. Not generating it saved on gas, so it paid some of the saving back.",
  biomass:
    "It had already sold that power and kept the money. Not generating it saved on fuel, so it paid some of the saving back.",
  hydro:
    "It had already sold that power and kept the money. It got to keep the water too, so it paid some of that back.",
  pumped: "Mostly that’s it buying cheap power to pump water back up with.",
  battery: "Mostly that’s it buying cheap power to fill up with.",
};

/** Who paid who for being moved, how much, and why. Nothing's said about pennies. */
function paidFor(
  kind: StationKind,
  way: "less" | "more",
  gwh: number,
  paid: number,
  year: boolean,
) {
  if (Math.abs(paid) < 500 || gwh < 0.05) return null;
  const sum = `${money(Math.abs(paid))} (${pounds(Math.abs(paid) / (gwh * 1000))} a MWh)`;
  // Over a year it can go both ways, and this is what's left
  const it = year ? "All in, it" : "It";
  if (way === "more") {
    return paid > 0
      ? `${it} was paid ${sum} to generate more.`
      : `${it} paid ${sum} to generate more.`;
  }
  if (paid < 0) return `${it} paid ${sum} to generate less. ${SAVED[kind]}`;
  return `${it} was paid ${sum} to generate less.${kind === "wind" || kind === "solar" ? " There’s no fuel to save, and it can miss out on support payments for what it doesn’t generate." : ""}`;
}

function Card({
  s,
  day,
  live,
  planned,
  avg,
  play,
}: {
  s: Seen;
  day: Priced | null;
  live: boolean;
  planned: boolean;
  avg: number;
  play: Playing;
}) {
  const at = day ? play.at : null;
  const t = s.now;
  const note = live ? null : remark(s, day !== null);
  const about = s.shift?.about ? "About " : "";
  const paid = [
    paidFor(s.kind, "less", t.down, t.downPaid, day === null),
    paidFor(s.kind, "more", t.up, t.upPaid, day === null),
  ].filter((l) => l !== null);
  const rows: [string, string][] = [
    [live ? "Generated so far" : "Generated", `${about}${num(t.gwh, t.gwh < 10 ? 1 : 0)} GWh`],
  ];
  if (t.gwa !== null) {
    rows.push([
      "Earned (GWA)",
      `${about}${pounds(t.gwa)} a MWh${avg > 1 ? `, ${num((t.gwa / avg) * 100)}% of the average` : ""}`,
    ]);
  }
  if (t.down >= 0.05) {
    rows.push(["Told to generate less", `${num(t.down, t.down < 10 ? 1 : 0)} GWh`]);
  }
  if (t.up >= 0.05) rows.push(["Asked for more", `${num(t.up, t.up < 10 ? 1 : 0)} GWh`]);
  if (t.down < 0.05 && t.up < 0.05) rows.push(["Balancing", "Left to get on with it"]);
  return (
    <div
      aria-live={play.running ? "off" : "polite"}
      className="rounded-2xl border-2 px-4 py-3"
      style={{ borderColor: INK[s.kind] }}
    >
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="display text-2xl">{s.name}</span>
        <span className="text-[15px] text-muted">
          {KIND_NAMES[s.kind]}
          {at !== null && day
            ? `, ${num(s.mw)} MW ${live && at === day.price.length - 1 ? "now" : `at ${clock(at)}`}`
            : ""}
        </span>
      </p>
      <dl className="mt-1.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[15px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-muted">{k}</dt>
            <dd className="font-semibold">{v}</dd>
          </div>
        ))}
      </dl>
      {paid.map((line) => (
        <p key={line} className="mt-2 text-[15px]">
          {line}
        </p>
      ))}
      {day && s.shift && (
        <div className="mt-3">
          <ShiftChart s={s} day={day} live={live} at={at} onAt={play.pick} />
        </div>
      )}
      {note && <p className="mt-2">{note}</p>}
      {s.shift?.about && !planned && (
        <p className="mt-2 text-sm text-muted">
          Some of its meter readings are missing for this day, so this goes by what it planned and
          what it was told to change.
        </p>
      )}
      {day && s.gwa !== null && (
        <p className="mt-2 text-[15px] text-muted">
          Over the year it generated {num(s.gwh)} GWh at {pounds(s.gwa)} a MWh
          {s.down >= 1 ? `, and was told not to generate ${num(s.down)} more` : ""}.
        </p>
      )}
      {s.near && (
        <p className="mt-2 text-sm text-muted">
          Drawn at the nearest town, so it’s only roughly there.
        </p>
      )}
    </div>
  );
}

const LISTS: Record<Show, { name: string; by: (s: Seen) => number; says: (s: Seen) => string }[]> =
  {
    made: [
      {
        name: "Generated the most",
        by: (s) => s.now.gwh,
        says: (s) => `${num(s.now.gwh, s.now.gwh < 10 ? 1 : 0)} GWh`,
      },
    ],
    earned: [
      {
        name: "Earned the most a MWh",
        by: (s) => s.now.gwa ?? 0,
        says: (s) => pounds(s.now.gwa ?? 0),
      },
      {
        name: "Earned the least",
        by: (s) => -(s.now.gwa ?? 0),
        says: (s) => pounds(s.now.gwa ?? 0),
      },
    ],
    moved: [
      {
        name: "Told to generate less",
        by: (s) => s.now.down,
        says: (s) => `${num(s.now.down, s.now.down < 10 ? 1 : 0)} GWh`,
      },
      {
        name: "Asked for more",
        by: (s) => s.now.up,
        says: (s) => `${num(s.now.up, s.now.up < 10 ? 1 : 0)} GWh`,
      },
    ],
  };

/** Somewhere that only ran for ten minutes can earn anything, so what's earned is only ranked for the ones that generated a fair bit. */
const counts = (s: Seen, show: Show, day: boolean) =>
  show !== "earned" || (s.now.gwa !== null && s.now.gwh >= (day ? 0.3 : 30));

const COLUMNS = ["Output, GWh", "GWA", "Told less, GWh", "Told more, GWh"];
function Table({ seen, by }: { seen: Seen[]; by: (s: Seen) => number }) {
  const [open, setOpen] = useState(false);
  return (
    <details onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary className="min-h-11 cursor-pointer py-2.5 font-semibold underline underline-offset-3">
        All {seen.length} in numbers
      </summary>
      {open && (
        <div
          className="max-h-[60vh] overflow-auto rounded-xl border border-edge"
          // Somewhere that scrolls has to be reachable by keyboard
          // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex
          tabIndex={0}
          role="region"
          aria-label="Every station in numbers"
        >
          <table className="w-full text-sm tabular-nums">
            <thead className="sticky top-0 bg-card">
              <tr>
                {["Station", ...COLUMNS].map((c, i) => (
                  <th
                    key={c}
                    scope="col"
                    className={cn("px-2 py-2 align-bottom", i ? "text-right" : "text-left")}
                  >
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...seen]
                .toSorted((a, b) => by(b) - by(a))
                .map((s) => (
                  <tr key={s.id} className="border-t border-edge">
                    <th scope="row" className="px-2 py-1.5 text-left font-semibold">
                      {s.name}
                      <span className="block font-normal text-muted">{KIND_NAMES[s.kind]}</span>
                    </th>
                    {[
                      num(s.now.gwh, 1),
                      s.now.gwa === null ? "" : pounds(s.now.gwa),
                      num(s.now.down, 1),
                      num(s.now.up, 1),
                    ].map((v, i) => (
                      <td key={COLUMNS[i]} className="px-2 py-1.5 text-right">
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  );
}

function Lists({
  seen,
  show,
  picked,
  onPick,
  day,
}: {
  seen: Seen[];
  show: Show;
  picked: number | null;
  onPick: (id: number) => void;
  day: boolean;
}) {
  return (
    <div className={cn("grid gap-4", LISTS[show].length > 1 && "sm:grid-cols-2")}>
      {LISTS[show].map(({ name, by, says }) => (
        <div key={name}>
          <h4 className="font-bold">{name}</h4>
          <ol className="mt-1">
            {seen
              .filter((s) => counts(s, show, day) && (show === "earned" || by(s) >= 0.05))
              .toSorted((a, b) => by(b) - by(a))
              .slice(0, 5)
              .map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    aria-pressed={picked === s.id}
                    onClick={() => onPick(s.id)}
                    className={cn(
                      "flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left text-[15px] hover:bg-soft",
                      picked === s.id && "bg-soft font-semibold",
                    )}
                  >
                    <span
                      aria-hidden
                      className="size-3 shrink-0 rounded-full"
                      style={{ background: INK[s.kind] }}
                    />
                    <span className="min-w-0 flex-1">{s.name}</span>
                    <span className="tabular-nums">{says(s)}</span>
                  </button>
                </li>
              ))}
          </ol>
        </div>
      ))}
    </div>
  );
}

/** Every big power station, on the day or over the year, and what each was up to. */
export function StationMap({
  days,
  day,
  live,
  play,
}: {
  days: Day[];
  day: Priced | null;
  live?: Live;
  play: Playing;
}) {
  const slider = useId();
  const find = useId();
  const stations = useFile<Stations>("stations.json");
  const week = useFile<StationDay[]>(day && !live ? `map/${fileOf(day.date)}.json` : null);
  const [show, setShow] = useState<Show>("made");
  const [place, setPlace] = useState<Place>("all");
  const [off, setOff] = useState<Set<Group>>(new Set());
  const [chosen, setChosen] = useState<number | null>(null);
  const at = day ? play.at : null;
  const found =
    day && Array.isArray(week) ? (week.find((d) => d.date === day.date) ?? "none") : week;
  const all = live
    ? live.all
    : found && found !== "none" && !Array.isArray(found)
      ? found.all
      : found;
  const planned =
    live !== undefined || (found !== null && typeof found === "object" && "planned" in found);
  const some = useMemo(
    () => (stations && stations !== "none" ? days.filter((d) => d.date <= stations.to) : days),
    [days, stations],
  );
  const avg = useMemo(() => (day ? average(day) : averageOver(some)), [day, some]);
  const ready = stations && stations !== "none" && (!day || (all !== null && all !== "none"));
  const seen = useMemo(
    () =>
      stations && stations !== "none" && (!day || (all !== null && all !== "none"))
        ? look(stations.all, day, day ? (all as StationDay["all"]) : null, at, some.length * 24)
        : [],
    [stations, day, all, at, some.length],
  );
  if (stations === "none" || all === "none") {
    return (
      <div className="rounded-xl bg-soft px-4 py-3">
        <p className="font-bold">No map for this one</p>
        <p>
          {stations === "none" || !stations || !day
            ? "It wouldn’t load. Try the page again."
            : "Elexon hasn’t got what each station generated that day. The days either side are fine."}
        </p>
      </div>
    );
  }
  if (!ready) {
    return (
      <p
        role="status"
        className="grid min-h-[60vw] place-items-center rounded-xl bg-soft px-4 py-3 sm:min-h-[400px]"
      >
        Finding everyone on the map…
      </p>
    );
  }
  const shown = show === "made" ? seen.filter((s) => !off.has(groupOf(s.kind))) : seen;
  const lead = shown
    .filter((s) => counts(s, show, day !== null))
    .toSorted((a, b) => LISTS[show][0].by(b) - LISTS[show][0].by(a))[0];
  // Gail goes first, where there's a choice
  const gail =
    show === "made"
      ? shown
          .filter((s) => s.kind === "wind" && s.now.gwh > 0)
          .toSorted((a, b) => b.now.gwh - a.now.gwh)[0]
      : null;
  const picked = shown.find((s) => s.id === chosen) ?? gail ?? lead;
  return (
    <div className="flex flex-col gap-3">
      <Pick
        label="What the map shows"
        options={Object.keys(SHOWS) as Show[]}
        names={SHOWS}
        value={show}
        onChange={setShow}
      />
      <p className="text-[15px]">
        {show === "made"
          ? `The bigger the circle, the more it ${at === null ? "generated" : "was generating"}.`
          : show === "earned"
            ? `What each station’s MWh earned at the market index price, against the average of ${pounds(avg)}. The bigger the circle, the more it generated.`
            : "The balancing mechanism: who the National Energy System Operator told to turn down, and who it asked to generate more. Often it’s because the wires in between are full."}
      </p>
      <Key
        show={show}
        off={off}
        onOff={(g) => {
          const next = new Set(off);
          if (!next.delete(g)) next.add(g);
          setOff(next);
        }}
      />
      {planned && (
        <p className="rounded-xl bg-soft px-4 py-3 text-[15px]">
          <strong>Near enough, not exact.</strong> Every station has to say what it’s about to
          generate. This is that, plus what the grid’s told it to change. The meters take about a
          week to be read{live ? "" : ", and then they’ll be used instead"}.
        </p>
      )}
      {day && (
        <div className="flex items-center gap-2">
          <Quiet
            aria-label={play.running ? "Stop" : "Play the day on the map"}
            className="w-11 shrink-0 px-0"
            onClick={play.toggle}
          >
            {play.running ? (
              <Pause className="size-4" aria-hidden />
            ) : (
              <Play className="size-4" aria-hidden />
            )}
          </Quiet>
          <label htmlFor={slider} className="sr-only">
            Time of day
          </label>
          <input
            id={slider}
            type="range"
            min={-1}
            max={day.price.length - 1}
            value={at ?? -1}
            aria-valuetext={at === null ? (live ? "Today so far" : "The whole day") : clock(at)}
            onChange={(e) => play.pick(Number(e.target.value) < 0 ? null : Number(e.target.value))}
            className="h-11 min-w-0 flex-1 accent-chart"
          />
          <output
            htmlFor={slider}
            className="w-20 text-right text-[15px] font-semibold tabular-nums"
          >
            {at === null
              ? live
                ? "So far"
                : "All day"
              : live && at === day.price.length - 1
                ? "Now"
                : clock(at)}
          </output>
        </div>
      )}
      <div className="mx-auto w-full max-w-[460px]">
        <Drawing
          seen={shown}
          show={show}
          avg={avg}
          place={place}
          picked={picked?.id ?? null}
          onPick={setChosen}
          label={`Map of ${shown.length} power stations${day ? ` on ${dayName(day.date)}` : " over the year"}. The lists below say the same.`}
        />
      </div>
      <Pick
        label="Where to look"
        options={Object.keys(PLACES) as Place[]}
        names={PLACES}
        value={place}
        onChange={setPlace}
      />
      <div className="flex items-center gap-2">
        <label htmlFor={find} className="shrink-0 font-semibold">
          Find one
        </label>
        <select
          id={find}
          value={picked?.id ?? ""}
          onChange={(e) => setChosen(Number(e.target.value))}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-edge bg-card px-3 text-base"
        >
          {[...shown]
            .toSorted((a, b) => a.name.localeCompare(b.name))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
        </select>
      </div>
      {picked && (
        <Card
          s={picked}
          day={day}
          live={live !== undefined}
          planned={planned}
          avg={avg}
          play={play}
        />
      )}
      <Lists
        seen={shown}
        show={show}
        picked={picked?.id ?? null}
        onPick={setChosen}
        day={day !== null}
      />
      <Table seen={shown} by={LISTS[show][0].by} />
      <p className="text-sm text-muted">
        These are the stations that sell straight into the national market. Rooftop solar and most
        smaller sites don’t, so they’re not here. What they earned is before any contract or
        subsidy.
      </p>
    </div>
  );
}
