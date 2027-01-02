"use client";

import { ArrowDown, Expand, Minus, Pause, Play, Plus } from "lucide-react";
import { useEffect, useId, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import type { Playing } from "@/components/charts";
import { useLookingAt } from "@/components/looking";
import { Ron } from "@/components/people";
import { StationCard } from "@/components/station-card";
import { Pick, Quiet, Slider } from "@/components/ui";
import type { Looking } from "@/hooks/use-view";
import { cn } from "@/lib/cn";
import { BRITAIN, NEARBY } from "@/lib/coast";
import { average, averageOver, clock, dayName, type Day } from "@/lib/day";
import { SHOWS, look, type Show } from "@/lib/looking";
import { useStationDay, useStations, useWholeYear } from "@/lib/queries";
import { INK, WORTH_SAYING, fillingIn, pricedAt, seeAll, type Seen } from "@/lib/seen";
import { KIND_NAMES, type Live, type Priced, type StationKind } from "@/lib/station";
import { STEPS, stepOf } from "@/lib/steps";
import { energy, money, num, pounds } from "@/lib/units";
import { ALL, CLOSEST, SHAPE, closer, moved, showing, zoomOf, type View } from "@/lib/view";

/* ---------- What's shown ---------- */

/** Hydro and biomass share a colour, as they do on the charts */
const GROUPS = {
  wind: ["wind"],
  solar: ["solar"],
  nuclear: ["nuclear"],
  gas: ["gas"],
  battery: ["battery"],
  pumped: ["pumped"],
  rest: ["biomass", "hydro"],
} as const satisfies Record<string, readonly StationKind[]>;
type Group = keyof typeof GROUPS;
const GROUP_NAMES: Record<Group, string> = {
  wind: "Wind",
  solar: "Solar",
  nuclear: "Nuclear",
  gas: "Gas",
  battery: "Batteries",
  pumped: "Pumped hydro",
  rest: "Hydro, biomass",
};
const groupOf = (k: StationKind) =>
  (Object.keys(GROUPS) as Group[]).find((g) => (GROUPS[g] as readonly StationKind[]).includes(k))!;

const LESS = "var(--map-low)";
const MORE = "var(--map-high)";

/* ---------- The map ---------- */

/** MW, for the circles that say how big is how much */
const SIZES = [
  { mw: 2000, name: "2 GW" },
  { mw: 200, name: "200 MW" },
];

const radius = (mw: number, show: Show) =>
  Math.sqrt(Math.abs(mw)) * (show === "moved" ? 1.35 : 0.92);
const vane = "M-0.700 0C-2 -4 -1.400 -10 0 -15C1 -10 1.400 -4 0.700 0Z";
/** The smallest anything's drawn, so it can be seen */
const DOT = 2.2;
/** How much smaller the circles are drawn as it gets closer. They grow on the screen, but slower than the land between them. */
const shrunk = (view: View) => 1 / zoomOf(view) ** 0.55;

/** One station, drawn about (0, 0). */
function Mark({
  s,
  show,
  avg,
  turns,
  picked,
}: {
  s: Seen;
  show: Show;
  avg: number;
  turns: boolean;
  picked: boolean;
}) {
  const ring = (r: number) =>
    picked && <circle r={r + 4} fill="none" className="stroke-text" strokeWidth="2.400" />;
  const still = (
    <>
      <circle r={DOT * 0.8} className="fill-muted" opacity="0.35" />
      {ring(DOT)}
    </>
  );
  if (show === "moved") {
    const [less, more] = [radius(s.less, show), radius(s.more, show)];
    if (Math.max(less, more) < 0.8) return still;
    return (
      <>
        {[
          { r: less, ink: LESS },
          { r: more, ink: MORE },
        ].map(
          ({ r, ink }) =>
            r > 0 && (
              <circle
                key={ink}
                r={Math.max(DOT, r)}
                fill={ink}
                opacity="0.82"
                className="stroke-card"
                strokeWidth="1"
              />
            ),
        )}
        {ring(Math.max(less, more))}
      </>
    );
  }
  if (Math.abs(s.mw) < 0.5) return still;
  const r = Math.max(DOT, radius(s.mw, show));
  if (s.mw < 0) {
    return (
      <>
        <circle r={r} className="fill-card" stroke={INK[s.kind]} strokeWidth="3.500" />
        {ring(r)}
      </>
    );
  }
  const fill =
    show === "earned"
      ? s.now.gwa === null || avg <= 1
        ? "var(--map-even)"
        : stepOf((s.now.gwa / avg) * 100).ink
      : INK[s.kind];
  return (
    <>
      <circle r={r} fill={fill} opacity="0.88" className="stroke-card" strokeWidth="1" />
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
      {ring(r)}
    </>
  );
}

type Point = { x: number; y: number };
const apart = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const halfway = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
/** Where on the map a point on the screen is. */
const spotAt = (v: View, box: DOMRect, p: Point) => ({
  x: v.x + ((p.x - box.left) * v.w) / box.width,
  y: v.y + ((p.y - box.top) * v.w) / box.width,
});
/** Where the fingers on it, or the mouse, have got to, and how to follow them. */
function useHands({ view, put }: Looking, onTap: (at: Point, box: DOMRect) => void) {
  const down = useRef(new Map<number, Point>());
  const tap = useRef<Point | null>(null);
  const off = (e: PointerEvent<SVGSVGElement>) => down.current.delete(e.pointerId);
  return {
    // All of it's in view to begin with, so one finger on it is somebody scrolling past
    className: zoomOf(view) > 1 ? "cursor-grab touch-none active:cursor-grabbing" : "touch-pan-y",
    onPointerDown: (e: PointerEvent<SVGSVGElement>) => {
      const at = { x: e.clientX, y: e.clientY };
      down.current.set(e.pointerId, at);
      tap.current = down.current.size === 1 ? at : null;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent<SVGSVGElement>) => {
      const from = down.current.get(e.pointerId);
      if (!from) return;
      const to = { x: e.clientX, y: e.clientY };
      const other = [...down.current].find(([id]) => id !== e.pointerId)?.[1];
      const box = e.currentTarget.getBoundingClientRect();
      down.current.set(e.pointerId, to);
      if (tap.current && apart(tap.current, to) > 10) tap.current = null;
      put((v) => {
        const [was, is] = other ? [halfway(from, other), halfway(to, other)] : [from, to];
        const near = other
          ? closer(v, apart(to, other) / Math.max(1, apart(from, other)), spotAt(v, box, was))
          : v;
        const per = near.w / box.width;
        return moved(near, (was.x - is.x) * per, (was.y - is.y) * per);
      });
    },
    onPointerUp: (e: PointerEvent<SVGSVGElement>) => {
      off(e);
      if (tap.current) onTap(tap.current, e.currentTarget.getBoundingClientRect());
      tap.current = null;
    },
    onPointerCancel: (e: PointerEvent<SVGSVGElement>) => {
      off(e);
      tap.current = null;
    },
  };
}

/** A notch of a mouse wheel, or a pinch on a trackpad, which comes as lots of wee ones with Ctrl held down. */
const wheeled = (e: WheelEvent) => {
  const by = e.deltaY * (e.deltaMode === WheelEvent.DOM_DELTA_LINE ? 16 : 1);
  return Math.exp(-Math.max(-30, Math.min(30, by)) * 0.012);
};

const CORNER =
  "grid size-11 place-items-center rounded-lg border border-edge bg-card text-text hover:bg-soft disabled:text-muted disabled:opacity-60";

function Drawing({
  seen,
  show,
  avg,
  looking,
  picked,
  onPick,
  label,
}: {
  seen: Seen[];
  show: Show;
  avg: number;
  looking: Looking;
  picked: number | null;
  onPick: (id: number) => void;
  label: string;
}) {
  const { view, put, glide } = looking;
  const map = useRef<SVGSVGElement>(null);
  const zoom = zoomOf(view);
  const scale = shrunk(view);
  const sizeOf = (s: Seen) => (show === "moved" ? Math.max(s.less, s.more) : Math.abs(s.mw));
  const hands = useHands(looking, (at, box) => {
    const spot = spotAt(view, box, at);
    // The nearest edge wins, so a wee one beside a big one can still be got at
    const far = (s: Seen) => apart(s, spot) - radius(sizeOf(s), show) * scale * 0.6;
    const near = seen.reduce((a, b) => (far(a) < far(b) ? a : b));
    if (far(near) < (26 * view.w) / box.width) onPick(near.id);
  });
  useEffect(() => {
    const svg = map.current;
    if (!svg) return;
    const nearer = (times: number, e: MouseEvent) => {
      const box = svg.getBoundingClientRect();
      const at = { x: e.clientX, y: e.clientY };
      return (v: View) => closer(v, times, spotAt(v, box, at));
    };
    const turn = (e: WheelEvent) => {
      // Without Ctrl it's somebody scrolling down the page
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      put(nearer(wheeled(e), e));
    };
    const twice = (e: MouseEvent) => glide(nearer(2, e));
    // React's own can't stop the browser zooming the whole page
    svg.addEventListener("wheel", turn, { passive: false });
    svg.addEventListener("dblclick", twice);
    return () => {
      svg.removeEventListener("wheel", turn);
      svg.removeEventListener("dblclick", twice);
    };
  }, [put, glide]);
  // Biggest first, so the wee ones are on top, and whichever's picked is on top of them all
  const order = seen.toSorted(
    (a, b) => Number(a.id === picked) - Number(b.id === picked) || sizeOf(b) - sizeOf(a),
  );
  return (
    <div className="relative">
      <svg
        ref={map}
        {...hands}
        viewBox={`${view.x} ${view.y} ${view.w} ${view.w * SHAPE}`}
        role="img"
        aria-label={label}
        className={cn("block w-full rounded-xl select-none", hands.className)}
        style={{ background: "var(--map-sea)" }}
      >
        <path d={NEARBY} fill="var(--map-near)" />
        <path
          d={BRITAIN}
          fill="var(--map-land)"
          stroke="var(--map-shore)"
          strokeWidth={1.4 / zoom}
          strokeLinejoin="round"
        />
        {/* The cat's gone to have a look at Dogger Bank */}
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
        {/* They change size as it gets closer, so it's only said of the whole of it */}
        {zoom === 1 && (
          <g transform={`translate(64 ${ALL.w * SHAPE - 24})`} className="fill-none stroke-text">
            {SIZES.map(({ mw, name }) => {
              const r = radius(mw, show);
              return (
                <g key={name}>
                  <circle cy={-r} r={r} strokeWidth="1.500" />
                  <path d={`M0 ${-2 * r}H62`} strokeWidth="1" />
                  <text
                    x="66"
                    y={-2 * r + 7}
                    className="fill-text stroke-none text-[21px] tabular-nums"
                  >
                    {name}
                  </text>
                </g>
              );
            })}
          </g>
        )}
        {order.map((s) => (
          <g key={s.id} transform={`translate(${s.x} ${s.y}) scale(${scale})`}>
            <Mark
              s={s}
              show={show}
              avg={avg}
              turns={s.kind === "wind" && radius(s.mw, show) * scale * zoom > 7}
              picked={s.id === picked}
            />
          </g>
        ))}
      </svg>
      <div role="group" aria-label="Zoom" className="absolute top-2 right-2 flex gap-1.5">
        {zoom > 1 && (
          <button
            type="button"
            aria-label="Show all of it"
            className={CORNER}
            onClick={() => glide(() => ALL)}
          >
            <Expand className="size-5" aria-hidden />
          </button>
        )}
        <button
          type="button"
          aria-label="Zoom out"
          disabled={zoom <= 1}
          className={CORNER}
          onClick={() => glide((v) => closer(v, 0.5))}
        >
          <Minus className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Zoom in"
          disabled={zoom >= CLOSEST}
          className={CORNER}
          onClick={() => glide((v) => closer(v, 2))}
        >
          <Plus className="size-5" aria-hidden />
        </button>
      </div>
    </div>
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
      {show === "earned" && <li className="w-full font-semibold">Next to the average price</li>}
      {items.map((s) => (
        <li key={s.name} className="flex items-center gap-2">
          <span aria-hidden className="size-3.5 rounded-full" style={{ background: s.ink }} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** What the map's showing, for the one station. */
function inShort({ now }: Seen, show: Show) {
  if (show === "made") return `Generated ${energy(now.gwh)}`;
  if (show === "earned") {
    return now.gwa === null ? "Nothing to earn on" : `${pounds(now.gwa)} a MWh`;
  }
  const all = [
    { gwh: now.down, way: "less" },
    { gwh: now.up, way: "more" },
  ].filter((m) => m.gwh >= WORTH_SAYING);
  return all.length
    ? `Told to generate ${all.map((m) => `${energy(m.gwh)} ${m.way}`).join(", ")}`
    : "Wasn’t told to change";
}

/** Which one's picked, at the foot of the screen where its card's too far down to see. */
const Found = ({ s, says, onMore }: { s: Seen; says: string; onMore: () => void }) => (
  <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 flex items-center gap-2 rounded-xl border border-edge bg-card py-1 pr-1 pl-3 shadow-lg sm:bottom-2 lg:hidden">
    <span
      aria-hidden
      className="size-3 shrink-0 rounded-full"
      style={{ background: INK[s.kind] }}
    />
    <p className="min-w-0 flex-1 text-[15px] leading-tight">
      <strong className="block truncate">{s.name}</strong>
      <span className="tabular-nums">{says}</span>
    </p>
    <Quiet className="shrink-0 px-3" onClick={onMore}>
      See more
      <ArrowDown className="size-4" aria-hidden />
    </Quiet>
  </div>
);

/* ---------- All of them, in order ---------- */

const LISTS: Record<Show, { name: string; by: (s: Seen) => number; says: (s: Seen) => string }[]> =
  {
    made: [{ name: "Generated the most", by: (s) => s.now.gwh, says: (s) => energy(s.now.gwh) }],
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
        says: (s) =>
          `${energy(s.now.down)} at ${pounds(pricedAt(s.now.down, s.now.downPaid) ?? 0)}`,
      },
      {
        name: "Asked for more",
        by: (s) => s.now.up,
        says: (s) => `${energy(s.now.up)} at ${pounds(pricedAt(s.now.up, s.now.upPaid) ?? 0)}`,
      },
    ],
  };

/** Somewhere that only ran for ten minutes can earn anything, so what's earned is only ranked for the ones that generated a fair bit. */
const counts = (s: Seen, show: Show, day: boolean) =>
  show !== "earned" || (s.now.gwa !== null && s.now.gwh >= (day ? 0.3 : 30));

const COLUMNS = [
  "Output, GWh",
  "GWA",
  "Told less, GWh",
  "Price of less",
  "Told more, GWh",
  "Price of more",
  "At the market price",
  "For balancing",
];
const priced = (gwh: number, paid: number) => {
  const at = pricedAt(gwh, paid);
  return at === null ? "" : pounds(at);
};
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
                      priced(s.now.down, s.now.downPaid),
                      num(s.now.up, 1),
                      priced(s.now.up, s.now.upPaid),
                      s.now.sold === null ? "" : money(s.now.sold),
                      money(s.now.downPaid + s.now.upPaid),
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
          <h2 className="font-bold">{name}</h2>
          <ol className="mt-1">
            {seen
              .filter((s) => counts(s, show, day) && (show === "earned" || by(s) >= WORTH_SAYING))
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

/** What's on the map, in a line or two. */
const explained = (show: Show, at: number | null, avg: number, over: string) => {
  if (show === "made") {
    return `The bigger the circle, the more it ${at === null ? "generated" : "was generating"}. A hollow one’s filling up.`;
  }
  if (show === "earned") {
    return `The GWA is the average price each station got ${over}, counting each half hour by how much it generated in it. We count them all at the market price, so what sets them apart is when they generate. The average was ${pounds(avg)}.`;
  }
  return "Who the National Energy System Operator told to turn down, and who it asked to generate more, often because the wires in between were full. Each station names its own price for it, so they’re all different. A minus is what the station paid back.";
};

/** Every big power station, on the day or over the year, and what each was up to. */
export function StationMap({
  days,
  day,
  live,
  play,
  looking,
  show,
}: {
  days: Day[];
  day: Priced | null;
  live?: Live;
  play: Playing;
  looking: Looking;
  show: Show;
}) {
  const slider = useId();
  const find = useId();
  const { data: stations, isError: lost } = useStations();
  const { data: found, isError: missing } = useStationDay(day && !live ? day.date : null);
  const { data: whole } = useWholeYear();
  const [off, setOff] = useState<Set<Group>>(new Set());
  const { station: chosen } = useLookingAt();
  const setChosen = (station: number) => look({ station });
  const card = useRef<HTMLDivElement>(null);
  const all = live ? live.all : found?.all;
  const planned = live !== undefined || (found ? "planned" in found : false);
  if (lost || missing || (day && found === null)) {
    return (
      <div className="rounded-xl bg-soft px-4 py-3">
        <p className="font-bold">No map for this one</p>
        <p>
          {lost || !day
            ? "It wouldn’t load. Try the page again."
            : "Elexon hasn’t got what each station generated that day. The days either side are fine."}
        </p>
      </div>
    );
  }
  if (!stations || (day && !all)) {
    return (
      <p
        role="status"
        className="grid min-h-[60vw] place-items-center rounded-xl bg-soft px-4 py-3 sm:min-h-[400px]"
      >
        Finding everyone on the map…
      </p>
    );
  }
  // In any one half hour there's only the one price, so what was earned is only ever over them all
  const timed = day !== null && show !== "earned";
  const at = timed ? play.at : null;
  const some = days.filter((d) => d.date <= stations.to);
  const avg = day ? average(day) : averageOver(some);
  const seen = seeAll(stations.all, day, all ?? null, at, some.length * 24, whole?.sold);
  const shown = show === "made" ? seen.filter((s) => !off.has(groupOf(s.kind))) : seen;
  const lead = shown
    .filter((s) => counts(s, show, day !== null))
    .toSorted((a, b) => LISTS[show][0].by(b) - LISTS[show][0].by(a))[0];
  // A wind farm goes first, where there's a choice
  const windy =
    show === "made"
      ? shown
          .filter((s) => s.kind === "wind" && s.now.gwh > 0)
          .toSorted((a, b) => b.now.gwh - a.now.gwh)[0]
      : null;
  const picked = shown.find((s) => s.id === chosen) ?? windy ?? lead;
  const same = seen.filter((s) => s.kind === picked?.kind);
  /** Picked by name, so it might not be in view */
  const goTo = (id: number) => {
    setChosen(id);
    const s = shown.find((x) => x.id === id);
    if (s) looking.glide((v) => showing(v, s));
  };
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3">
        <Pick
          label="What the map shows"
          options={Object.keys(SHOWS) as Show[]}
          names={SHOWS}
          value={show}
          onChange={(to) => look({ show: to })}
        />
        <p className="max-w-[75ch] text-[15px]">
          {explained(show, at, avg, live ? "so far today" : day ? "over the day" : "over the year")}
        </p>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,460px)_minmax(0,1fr)] lg:gap-8">
        <div className="mx-auto flex w-full max-w-[460px] flex-col gap-3 lg:sticky lg:top-4">
          {timed && (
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
              <Slider
                id={slider}
                min={-1}
                max={day.price.length - 1}
                value={at ?? -1}
                aria-valuetext={at === null ? (live ? "Today so far" : "The whole day") : clock(at)}
                onChange={(e) =>
                  play.pick(Number(e.target.value) < 0 ? null : Number(e.target.value))
                }
                className="flex-1"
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
          {/* On a phone it goes under the map, so the map isn't pushed down the screen */}
          <div className="max-lg:order-1">
            <Key
              show={show}
              off={off}
              onOff={(g) => {
                const next = new Set(off);
                if (!next.delete(g)) next.add(g);
                setOff(next);
              }}
            />
          </div>
          <Drawing
            seen={shown}
            show={show}
            avg={avg}
            looking={looking}
            picked={picked?.id ?? null}
            onPick={setChosen}
            label={`Map of ${shown.length} power stations${day ? ` on ${dayName(day.date)}` : " over the year"}. The lists say the same.`}
          />
          {picked && (
            <Found
              s={picked}
              says={inShort(picked, show)}
              onMore={() => card.current?.scrollIntoView()}
            />
          )}
          <p className="text-sm text-muted max-lg:order-1">
            <span className="pointer-coarse:hidden">Hold Ctrl and scroll to zoom.</span>
            <span className="hidden pointer-coarse:inline">Pinch to zoom.</span> Drag to move about.
          </p>
          {planned && (
            <p className="rounded-xl bg-soft px-4 py-3 text-[15px] max-lg:order-1">
              <strong>Near enough, not exact.</strong> Every station has to say what it’s about to
              generate. This is that, plus what the grid’s told it to change. The meters take about
              a week to be read{live ? "" : ", and then they’ll be used instead"}.
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor={find} className="shrink-0 font-semibold">
              Find one
            </label>
            <select
              id={find}
              value={picked?.id ?? ""}
              onChange={(e) => goTo(Number(e.target.value))}
              className="min-h-11 min-w-0 flex-1 rounded-lg border border-edge bg-card px-3 text-base"
            >
              {shown
                .toSorted((a, b) => a.name.localeCompare(b.name))
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
            </select>
          </div>
          {!shown.length && (
            <p role="status" className="rounded-xl bg-soft px-4 py-3">
              Everything’s switched off. Press one of the kinds by the map to bring it back.
            </p>
          )}
          <div ref={card} className="scroll-mt-4">
            {picked && (
              <StationCard
                // What's picked out on its charts belongs to the one station
                key={picked.id}
                s={picked}
                rank={{
                  at: same.filter((s) => s.now.gwh > picked.now.gwh).length + 1,
                  of: same.length,
                }}
                days={some}
                day={day}
                live={live !== undefined}
                planned={planned}
                avg={avg}
                filling={fillingIn(seen)}
                at={at}
                play={play}
              />
            )}
          </div>
          <Lists
            seen={shown}
            show={show}
            picked={picked?.id ?? null}
            onPick={goTo}
            day={day !== null}
          />
        </div>
      </div>
      <Table seen={shown} by={LISTS[show][0].by} />
      <p className="text-sm text-muted">
        These are the stations that sell straight into the national market. Rooftop solar and most
        smaller sites don’t, so they’re not here. What they earned is before any contract or
        subsidy.
      </p>
    </div>
  );
}
