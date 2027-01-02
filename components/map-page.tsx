"use client";

import Link from "next/link";
import { useState } from "react";

import { usePlaying } from "@/components/charts";
import { WithDays } from "@/components/days";
import { LookAt, useLooking } from "@/components/looking";
import { StationMap } from "@/components/map";
import { timeOf } from "@/components/now";
import { Card, PageHead, WIDE, Waiting } from "@/components/ui";
import { useView, type Looking } from "@/hooks/use-view";
import { average, averageOver, clock, dated, dayName, gwh, type Day } from "@/lib/day";
import { look, type Show } from "@/lib/looking";
import { useLive, useStations } from "@/lib/queries";
import type { Live } from "@/lib/station";
import { num, pounds } from "@/lib/units";

/** What was going on in one half hour. */
const during = (d: Pick<Day, "made" | "price">, at: number) =>
  `${num(d.made.wind[at], 1)} GW of wind, ${num(d.made.gas[at], 1)} GW of gas, and ${pounds(d.price[at])} a MWh.`;

function Today({
  days,
  live,
  stale,
  looking,
  show,
}: {
  days: Day[];
  live: Live;
  stale: boolean;
  looking: Looking;
  show: Show;
}) {
  const last = live.price.length - 1;
  // Nothing's been picked until it has, so it stays on now as the day moves on
  const [at, setAt] = useState<number | null | "now">("now");
  const play = usePlaying(live.price.length, at === "now" ? last : at, (to) =>
    setAt(to === last ? "now" : to),
  );
  // There's no slider for what they earned
  const then = show !== "earned" && at !== null && at !== "now" ? at : null;
  return (
    <>
      <p className="font-semibold" role={then === null ? "status" : undefined}>
        At {then === null ? timeOf(live.at) : clock(then)}: {during(live, then ?? last)}
        {stale && " That’s the last we heard."}
      </p>
      <StationMap days={days} day={live} live={live} play={play} looking={looking} show={show} />
    </>
  );
}

function Now({ days, looking, show }: { days: Day[]; looking: Looking; show: Show }) {
  const { data: live, isError, refetch } = useLive();
  if (live) {
    return <Today days={days} live={live} stale={isError} looking={looking} show={show} />;
  }
  return (
    <Waiting
      failed={isError && "Elexon’s not picking up. The days that have been are all still here."}
      onAgain={() => void refetch()}
    >
      Ringing round every power station…
    </Waiting>
  );
}

function OneDay({
  days,
  day,
  looking,
  show,
}: {
  days: Day[];
  day: Day;
  looking: Looking;
  show: Show;
}) {
  const [at, setAt] = useState<number | null>(null);
  return (
    <>
      <p className="font-semibold">
        {dayName(day.date)}
        {at !== null && show !== "earned"
          ? ` at ${clock(at)}: ${during(day, at)}`
          : `: ${num(gwh(day, "wind"))} GWh of wind, and ${pounds(average(day))} a MWh.`}{" "}
        <Link
          href="/charts"
          onClick={() => look({ span: "day", date: day.date })}
          className="underline underline-offset-2"
        >
          See its charts
        </Link>
      </p>
      <StationMap
        days={days}
        day={day}
        play={usePlaying(day.price.length, at, setAt)}
        looking={looking}
        show={show}
      />
    </>
  );
}

const STILL = { at: null, running: false, toggle: () => {}, pick: () => {} };
function AllYear({ days: all, looking, show }: { days: Day[]; looking: Looking; show: Show }) {
  const { data: stations } = useStations();
  // Yesterday might not be in with the rest of the year yet
  const days = stations ? all.filter((d) => d.date <= stations.to) : all;
  return (
    <>
      <p className="font-semibold">
        {dated(days[0].date)} to {dated(days[days.length - 1].date)}: {pounds(averageOver(days))} a
        MWh on average.
      </p>
      <StationMap days={days} day={null} play={STILL} looking={looking} show={show} />
    </>
  );
}

/** Every big power station: today, on any day, or over the year. */
export function MapPage() {
  return (
    <main className={WIDE}>
      <PageHead
        title="Map"
        help="Every big power station in Britain: what it generated, what it earned for it, and when it was told to stop. Tap a circle to see what it was up to."
      />
      <WithDays>{(days) => <Stations days={days} />}</WithDays>
    </main>
  );
}

function Stations({ days }: { days: Day[] }) {
  const { span, at, day, show } = useLooking(days);
  // Kept here, so going from day to day stays on the same part of the map
  const looking = useView();
  return (
    <Card className="flex flex-col gap-4">
      <LookAt days={days} span={span} at={at} />
      {span === "now" ? (
        <Now days={days} looking={looking} show={show} />
      ) : span === "day" ? (
        <OneDay key={day.date} days={days} day={day} looking={looking} show={show} />
      ) : (
        <AllYear days={days} looking={looking} show={show} />
      )}
    </Card>
  );
}
