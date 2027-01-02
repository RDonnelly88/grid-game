"use client";

import Link from "next/link";
import { useState } from "react";

import { AskingChart } from "@/components/asking";
import { PriceChart, ToldFigure } from "@/components/charts";
import { Line, alongDay } from "@/components/frame";
import { MonthsChart } from "@/components/months";
import { StopsChart, patternSays } from "@/components/pattern";
import { Rich } from "@/components/rich";
import { Pick } from "@/components/ui";
import { BANDS, Figures, GUIDE, Next, Part, Sources, WhyFrame } from "@/components/why-frame";
import { average, clock, dayName, type Day } from "@/lib/day";
import { look } from "@/lib/looking";
import { HOLDERS, contractOf, stops, type Pattern } from "@/lib/pattern";
import { useStationDay, useStationYear, useStations, useWholeYear } from "@/lib/queries";
import { changedIn, type Shift, type Station } from "@/lib/station";
import { money, num, pounds } from "@/lib/units";

/** £/MWh: near enough to the market price */
const CLOSE = 30;

/** How far north Newcastle is. The lines over the border come down to there and Carlisle, which is level with it */
const NEWCASTLE = 54.97;
/** How much of it was the given side of there, in words */
function side(
  which: "north" | "south",
  stations: Station[],
  all: Record<string, Shift>,
  kind: "wind" | "gas",
  way: "down" | "up",
) {
  let [up, both] = [0, 0];
  for (const s of stations) {
    if (s.kind !== kind) continue;
    const mwh = (all[s.id]?.[way] ?? []).reduce((a, b) => a + b, 0);
    both += mwh;
    if (s.lat > NEWCASTLE) up += mwh;
  }
  const part = both ? ((which === "north" ? up : both - up) / both) * 100 : 0;
  return part > 99.95 ? "All" : part >= 99 ? "Nearly all" : `${num(part)}%`;
}

/** The day the most wind was told to stop, and what was done about it. */
function BigDay({ day }: { day: Day }) {
  const [at, setAt] = useState<number | null>(null);
  const { data: stations } = useStations();
  const { data: on, isError } = useStationDay(day.date);
  const told =
    isError || on === null
      ? null
      : on && stations && changedIn(on.all, stations.all, day.price.length);
  const { windOff, gasOn, total } = day.grid;
  return (
    <>
      <h3 className="display text-xl">The biggest day for it: {dayName(day.date)}</h3>
      <Figures
        all={[
          { name: "Wind off", is: num(windOff), more: "GWh" },
          { name: "Gas on", is: num(gasOn), more: "GWh" },
          { name: "Cost", is: money(total * 1e6), more: "for the day" },
        ]}
      />
      <ToldFigure
        told={told}
        grid={[day.grid]}
        even={false}
        hours={0.5}
        whole="the day"
        along={alongDay(day.price.length)}
        at={at}
        onAt={setAt}
      />
      <p>
        {on && stations && (
          <>
            <strong>{side("north", stations.all, on.all, "wind", "down")}</strong> of the wind that
            was told to stop was further north than Newcastle.{" "}
            <strong>{side("south", stations.all, on.all, "gas", "up")}</strong> of the gas that was
            asked for was further south.{" "}
          </>
        )}
        <Link
          href="/map"
          onClick={() => look({ span: "day", date: day.date, show: "moved" })}
          className="font-semibold underline underline-offset-2"
        >
          See it on the map
        </Link>
      </p>
    </>
  );
}

const HOWS = {
  falls: "Falls with price",
  high: "Stays high",
  low: "Stays low",
} as const;
type How = keyof typeof HOWS;

/** £/MWh between a steady one's usual lowest and highest, for the chart to look as flat as it says */
const TIGHT = 10;

/** Each of the ways a wind farm's price to stop goes, on the one that was told to stop the most of those that do. */
function Patterns({
  stations,
  patterns,
  days,
}: {
  stations: Station[];
  patterns: Partial<Record<string, Pattern>>;
  days: Day[];
}) {
  const [how, setHow] = useState<How>("falls");
  const found = stations.flatMap((s) => {
    const pattern = patterns[s.id];
    return pattern ? [{ s, pattern }] : [];
  });
  const like = found.filter((f) => f.pattern.how === how).toSorted((a, b) => b.s.down - a.s.down);
  const one =
    like.find((f) => how === "falls" || f.pattern.to - f.pattern.from <= TIGHT) ?? like.at(0);
  const { data: year } = useStationYear(one?.s.id ?? null);
  const falls = found.filter((f) => f.pattern.how === "falls");
  const held = falls.filter((f) => contractOf(f.s.name)).length;
  const said = one && patternSays(one.s.name, one.pattern);
  return (
    <div className="flex flex-col gap-3">
      <Pick
        label="Which pattern"
        options={Object.keys(HOWS) as How[]}
        names={HOWS}
        value={how}
        onChange={setHow}
      />
      {one && said ? (
        <>
          <h3 className="display text-xl">
            {one.s.name}, and {num(like.length - 1)} more like it
          </h3>
          {year ? (
            <StopsChart
              key={one.s.id}
              stops={stops(year)}
              pattern={one.pattern}
              dates={days.map((d) => d.date)}
              ring={null}
              name={one.s.name}
            />
          ) : (
            <div className="min-h-[258px] rounded-xl bg-soft" />
          )}
          <p>
            <Rich>{`${said.says} ${said.fits}`}</Rich>
          </p>
        </>
      ) : (
        <p>None of them went like that over the past year.</p>
      )}
      <p className="text-[15px] text-muted">
        {num(found.length)} wind farms were told to stop often enough to see a pattern.
        {held > 0 &&
          ` ${held === falls.length ? `All ${num(held)}` : `${num(held)} of the ${num(falls.length)}`} whose price falls are down in the government’s lists as having a Contract for Difference.`}{" "}
        For the rest we’re going by the numbers, and haven’t seen anybody’s paperwork. Every wind
        farm’s own is on its card on the map.
      </p>
    </div>
  );
}

/** What everyone who was out paid that day, next to the market price. */
function OutOfBalance({ day }: { day: Day }) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <figure>
      <figcaption className="mb-1 text-[15px]">
        <span className="font-bold">
          {dayName(day.date)}
          {at !== null && `, ${clock(at)}`}, £ a MWh
        </span>
        <span className="flex flex-wrap gap-x-4">
          <Line className="h-1 rounded-full bg-chart">
            Market price
            {at !== null && <strong className="tabular-nums">{pounds(day.price[at])}</strong>}
          </Line>
          <Line className="h-0.5 rounded-full bg-text">
            System price
            {at !== null && <strong className="tabular-nums">{pounds(day.system[at])}</strong>}
          </Line>
          <Line className="border-t-2 border-dotted border-muted">
            Average market price <strong className="tabular-nums">{pounds(average(day))}</strong>
          </Line>
        </span>
      </figcaption>
      <PriceChart
        price={day.price}
        system={day.system}
        avg={average(day)}
        along={alongDay(day.price.length)}
        at={at}
        onAt={setAt}
      />
    </figure>
  );
}

function Balancing({ days }: { days: Day[] }) {
  const { data: stations } = useStations();
  const { data: year } = useWholeYear();
  const big = days.reduce((a, b) => (b.grid.windOff > a.grid.windOff ? b : a));
  const spread = (d: Day) => Math.max(...d.system) - Math.min(...d.system);
  const wild = days.reduce((a, b) => (spread(b) > spread(a) ? b : a));
  const top = Math.max(...wild.system);
  const gaps = days.flatMap((d) => d.price.map((p, i) => Math.abs(p - d.system[i])));
  const near = (gaps.filter((g) => g <= CLOSE).length / gaps.length) * 100;
  return (
    <>
      <Part
        title="Stop there, start here"
        says={
          <>
            <p>
              Power has to be generated the moment it’s used, and it has to fit down the wires. An
              hour before each half hour, everybody’s plans are fixed. From then on it’s up to the
              National Energy System Operator to make it work, by paying people to change their
              plans. That’s the <strong>balancing mechanism</strong>.
            </p>
            <p>
              On a windy day there’s more power in Scotland than the wires south can carry. So wind
              farms up there are told to stop, and gas plants nearer the cities are asked to start.
              Nobody’s using any less: it’s the same power, from somewhere else.
            </p>
          </>
        }
      >
        <BigDay day={big} />
      </Part>
      <Part
        title="Everybody names their own price"
        says={
          <p>
            There isn’t one balancing price. Each station says what it wants to generate more,
            called an <strong>offer</strong>, and to generate less, called a <strong>bid</strong>.
            If it’s picked, that’s what it gets.
          </p>
        }
      >
        {stations ? (
          <AskingChart stations={stations.all} />
        ) : (
          <div className="min-h-[420px] rounded-xl bg-soft" />
        )}
      </Part>
      <Part
        title="Why some cost more to stop than others"
        says={
          <p>
            A wind farm’s sold its power already, and keeps the money. What it loses by stopping is
            any support payment on top, so what it asks for gives away what sort it’s on. Each dot’s
            a day.
          </p>
        }
      >
        {stations && year ? (
          <Patterns stations={stations.all} patterns={year.patterns} days={days} />
        ) : (
          <div className="min-h-[420px] rounded-xl bg-soft" />
        )}
      </Part>
      <Part
        title="What it came to"
        says={
          <p>
            Most of the money doesn’t go to wind farms for stopping. It goes to gas plants for
            generating more. Some of that’s in place of the wind, and some’s for everything else
            that doesn’t go to plan.
          </p>
        }
      >
        <MonthsChart days={days} />
        <p>
          The operator’s own sums put all its balancing at <strong>£3.1bn</strong> in the year to
          March 2026, and about <strong>£2bn</strong> of that was down to full wires. That’s a
          different twelve months, and it counts help that’s paid for in other ways too.
        </p>
      </Part>
      <Part
        title="If you didn’t do what you said"
        says={
          <>
            <p>
              A supplier that bought 100 MWh, and whose customers used 105, still has to pay for the
              other 5. It pays the <strong>system price</strong>, which comes from what the operator
              had to pay to fill the gap. There’s one for the whole country, each half hour.
            </p>
            <p>
              {num(near)}% of the time it was within £{CLOSE} of the market price. But it got up to{" "}
              <strong>{pounds(top)}</strong> at {clock(wild.system.indexOf(top))} on{" "}
              {dayName(wild.date)}, which is why everybody tries so hard to get it right.
            </p>
          </>
        }
      >
        <OutOfBalance day={wild} />
      </Part>
      <Next
        title="See who’s being told to stop"
        says="Every big power station, right now or on any day of the past year."
        href="/map"
        go="Open the map"
      />
      <Sources
        all={[
          { ...GUIDE, what: "for how balancing and the system price work" },
          {
            href: "https://www.neso.energy/news/balancing-act-part-2-outturn",
            name: "The National Energy System Operator",
            what: "for what balancing cost it in all, and why",
          },
          {
            href: "https://www.ofgem.gov.uk/publications/compliance-dorenell-windfarm-limited-tclc",
            name: "Ofgem",
            what: "for what a wind farm with a Contract for Difference loses when it’s told to stop",
          },
          BANDS,
          ...HOLDERS.map(({ year: given, href }) => ({
            href,
            name: `The government’s ${given} list`,
            what: "for who was given a Contract for Difference",
          })),
        ]}
      />
    </>
  );
}

/** What the balancing mechanism's for, who it pays and how much. */
export const BalancingPage = () => (
  <WhyFrame
    title="How the grid’s kept in balance"
    help="Who’s told to stop, who’s asked to start, and what everybody’s paid for it."
  >
    {(days) => <Balancing days={days} />}
  </WhyFrame>
);
