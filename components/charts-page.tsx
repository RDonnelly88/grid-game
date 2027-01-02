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
        See it on the map
      </Link>
    </p>
  </div>
);

const Balancing = ({ lines }: { lines: string[] }) => (
  <section aria-label="What balancing cost" className="flex flex-col gap-1.5">
    <h2 className="display text-2xl">What balancing cost</h2>
    {lines.map((l) => (
      <p key={l}>
        <Rich>{l}</Rich>
      </p>
    ))}
    <p className="text-sm text-muted">
      It pays for some help in other ways too, like having stations on standby, so its whole bill’s
      bigger.
    </p>
  </section>
);

/** What's usual is the average over the month up to it. */
const usual = (days: Day[], at: number) => averageOver(days.slice(Math.max(0, at - 29), at + 1));
const usually = (days: Day[], at: number) =>
  `Over the 30 days to then it averaged ${pounds(usual(days, at))}.`;

function Today({ days }: { days: Day[] }) {
  const { data: live, isError, refetch } = useLive();
  const told = useTold(live?.all, live?.price.length ?? 0);
  if (!live) {
    return (
      <Waiting
        failed={isError && "Elexon’s not picking up. The days that have been are all still here."}
        onAgain={() => void refetch()}
      >
        Fetching today so far…
      </Waiting>
    );
  }
  return (
    <>
      <Head
        title={dayName(live.date)}
        says={`${headline(live, usual(days, days.length - 1))}, so far`}
        more={`As of ${timeOf(live.at)}${isError ? ", which is the last we heard" : ""}. ${standfirst([live])} ${usually(days, days.length - 1)}`}
      />
      <Played day={live} told={told} whole="today so far" />
      <Earned over={[live]} days={[...days, live]} ring={live.date} />
      <Balancing lines={gridSays([live], "So far today")} />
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
      <Balancing lines={gridSays([day], "Over the day")} />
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
      <Balancing lines={gridSays(days, "Over the year")} />
      <Numbers days={days} name="The year" />
    </>
  );
}

const COUNTED = [
  "**Wind** is the farms that are metered nationally. Smaller ones feed the local network, and generate getting on for a quarter as much again.",
  "**Solar** is an estimate, as nobody meters every roof. It does count the roofs.",
  "**From abroad** is what came in down the cables, less what went out.",
  "**Batteries** are the big ones, which are on the map too. Smaller ones are in with the rest.",
  "**The rest** is mostly wood pellets, with some hydro.",
];

/** What generated the power, what was stored, and what it all cost. */
export function ChartsPage() {
  return (
    <main className={MAIN}>
      <PageHead
        title="Charts"
        help="Where Britain’s power came from, what the batteries did and what it cost: today so far, any day, or the whole year."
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
            What’s counted?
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
