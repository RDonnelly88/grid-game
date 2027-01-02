"use client";

import Link from "next/link";
import { useState } from "react";

import {
  DayCharts,
  Numbers,
  WhichPrice,
  YearCharts,
  usePlaying,
  type Charted,
  type Told,
} from "@/components/charts";
import { WithDays } from "@/components/days";
import { Earned } from "@/components/earned";
import { LookAt, useLooking } from "@/components/looking";
import { timeOf } from "@/components/now";
import { Rich } from "@/components/rich";
import { Card, MAIN, PageHead, Waiting } from "@/components/ui";
import { averageOver, dated, dayName, type Day } from "@/lib/day";
import { look } from "@/lib/looking";
import { useLive, useStationDay, useStations, useWholeYear } from "@/lib/queries";
import { changedIn, type Shift } from "@/lib/station";
import { gridSays, headline, standfirst } from "@/lib/story";
import { pounds } from "@/lib/units";

/** What the grid told everybody to change through a day, from what it told each station. */
function useTold(all: Record<string, Shift> | null | undefined, halves: number): Told {
  const { data: stations } = useStations();
  if (all === null) return null;
  return all && stations && changedIn(all, stations.all, halves);
}

function Played({
  day,
  told,
  whole,
}: {
  day: Charted & Pick<Day, "grid">;
  told: Told;
  whole: string;
}) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <DayCharts
      day={day}
      play={usePlaying(day.price.length, at, setAt)}
      told={{ flows: told, grid: [day.grid] }}
      whole={whole}
    />
  );
}

/** What it's all of, what it was like, and the same thing on the map. */
const Head = ({ title, says, more }: { title: string; says: string; more: string }) => (
  <div>
    <h2 className="display text-3xl">{title}</h2>
    <p className="mt-1 font-semibold">{says}</p>
    <p className="mt-1">
      {more}{" "}
      <Link href="/map" className="font-semibold underline underline-offset-2">
        See this on the map
      </Link>
    </p>
  </div>
);

const Balancing = ({ lines }: { lines: string[] }) => (
  <section aria-label="Cost of balancing" className="flex flex-col gap-1.5">
    <h2 className="display text-2xl">Cost of balancing</h2>
    {lines.map((l) => (
      <p key={l}>
        <Rich>{l}</Rich>
      </p>
    ))}
    <p className="text-sm text-muted">
      NESO also buys other services, such as keeping power plants on standby, so its total bill is
      higher.
    </p>
  </section>
);

/** What's usual is the average over the month up to it. */
const usual = (days: Day[], at: number) => averageOver(days.slice(Math.max(0, at - 29), at + 1));
const usually = (days: Day[], at: number) => `The 30-day average was ${pounds(usual(days, at))}.`;

function Today({ days }: { days: Day[] }) {
  const { data: live, isError, refetch } = useLive();
  const told = useTold(live?.all, live?.price.length ?? 0);
  if (!live) {
    return (
      <Waiting
        failed={isError && "Can’t reach Elexon. You can still look at past days."}
        onAgain={() => void refetch()}
      >
        Loading today…
      </Waiting>
    );
  }
  return (
    <>
      <Head
        title={dayName(live.date)}
        says={`${headline(live, usual(days, days.length - 1))}, so far`}
        more={`As of ${timeOf(live.at)}${isError ? ", the latest we have" : ""}. ${standfirst([live])} ${usually(days, days.length - 1)}`}
      />
      <Played day={live} told={told} whole="today so far" />
      <Earned over={[live]} days={[...days, live]} ring={live.date} />
      <Balancing lines={gridSays([live], "So far today,")} />
      <Numbers days={[live]} name="Today so far" />
    </>
  );
}

function OneDay({ days, at }: { days: Day[]; at: number }) {
  const day = days[at];
  const { data: stations, isError } = useStationDay(day.date);
  const told = useTold(isError || stations === null ? null : stations?.all, day.price.length);
  return (
    <>
      <Head
        title={dayName(day.date)}
        says={headline(day, usual(days, at))}
        more={`${standfirst([day])} ${usually(days, at)}`}
      />
      <Played key={day.date} day={day} told={told} whole="the day" />
      <Earned over={[day]} days={days} ring={day.date} />
      <Balancing lines={gridSays([day], "Over the day,")} />
      <Numbers days={[day]} name="The day" />
    </>
  );
}

function AllYear({ days: all }: { days: Day[] }) {
  const { data: year, isError } = useWholeYear();
  // Yesterday might not be in with the rest of the year yet
  const days = year ? all.slice(0, year.told.to.wind.length) : all;
  return (
    <>
      <Head
        title="The past year"
        says={`${dated(days[0].date)} to ${dated(days[days.length - 1].date)}`}
        more={standfirst(days)}
      />
      <YearCharts
        days={days}
        told={{ flows: isError ? null : year?.told, grid: days.map((d) => d.grid) }}
        onDay={(date) => look({ span: "day", date })}
      />
      <Earned over={days} days={days} ring={null} />
      <Balancing lines={gridSays(days, "Over the year,")} />
      <Numbers days={days} name="The year" />
    </>
  );
}

const COUNTED = [
  "**Wind** covers wind farms metered nationally. Smaller ones on local networks generate nearly a quarter as much again.",
  "**Solar** is an estimate that includes rooftop panels.",
  "**Imports** are net: power coming in through the interconnectors, less power going out.",
  "**Batteries** covers the large ones shown on the map. Smaller ones are counted under “Other”.",
  "**Biomass** is added up from the sites on the map, and Drax generates most of it.",
  "**Other** is hydro, and whatever Elexon only lists as “other”.",
];

/** What generated the power, what was stored, and what it all cost. */
export function ChartsPage() {
  return (
    <main className={MAIN}>
      <PageHead
        title="Charts"
        help="Generation, prices, storage and balancing for today, any day or the whole year."
      />
      <WithDays>{(days) => <Charts days={days} />}</WithDays>
    </main>
  );
}

function Charts({ days }: { days: Day[] }) {
  const { span, at } = useLooking(days);
  return (
    <Card className="flex flex-col gap-6">
      <LookAt days={days} span={span} at={at} />
      {span === "now" ? (
        <Today days={days} />
      ) : span === "day" ? (
        <OneDay days={days} at={at} />
      ) : (
        <AllYear days={days} />
      )}
      <div className="flex flex-col gap-2">
        <WhichPrice />
        <details className="rounded-xl bg-soft px-4 py-1 text-[15px]">
          <summary className="min-h-11 cursor-pointer py-2.5 font-semibold">
            What’s included
          </summary>
          <ul className="flex flex-col gap-1.5 pb-3">
            {COUNTED.map((l) => (
              <li key={l}>
                <Rich>{l}</Rich>
              </li>
            ))}
          </ul>
        </details>
      </div>
    </Card>
  );
}
