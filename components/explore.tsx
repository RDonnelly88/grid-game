"use client";

import { useState } from "react";

import { usePlaying } from "@/components/charts";
import { StationMap } from "@/components/map";
import { Now } from "@/components/now";
import { Pick } from "@/components/ui";
import { pounds } from "@/lib/cast";
import { average, dayName, gwh, type Day } from "@/lib/day";
import { num } from "@/lib/units";

const SPANS = { now: "Right now", day: "Pick a day", year: "Whole year" } as const;
/** The one-file build can't reach anything live */
const ALONE = process.env.NEXT_PUBLIC_ONE_FILE === "yes";

/** The map on its own, for the year or any day of it. */
export function Explore({ days }: { days: Day[] }) {
  const [span, setSpan] = useState<keyof typeof SPANS>(ALONE ? "day" : "now");
  const [date, setDate] = useState(days[days.length - 1].date);
  const [at, setAt] = useState<number | null>(null);
  const day = days.find((d) => d.date === date) ?? days[0];
  const play = usePlaying(day.price.length, at, setAt);
  return (
    <section
      aria-label="Map of every power station"
      className="mt-8 flex flex-col gap-3 border-t border-edge pt-6"
    >
      <h2 className="display text-3xl">Every power station, on a map</h2>
      <p>
        See who generated what, what they earned for it, and who was told to stop. Tap a circle to
        see what it was up to.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <Pick
          label="Over how long"
          options={(Object.keys(SPANS) as (keyof typeof SPANS)[]).filter(
            (s) => s !== "now" || !ALONE,
          )}
          names={SPANS}
          value={span}
          onChange={setSpan}
        />
        {span === "day" && (
          <input
            type="date"
            aria-label="Which day"
            value={date}
            min={days[0].date}
            max={days[days.length - 1].date}
            onChange={(e) => {
              if (!days.some((d) => d.date === e.target.value)) return;
              play.pick(null);
              setDate(e.target.value);
            }}
            className="min-h-11 rounded-lg border border-edge bg-card px-3 text-base font-semibold"
          />
        )}
      </div>
      {span === "day" && (
        <p className="font-semibold">
          {dayName(day.date)}: {num(gwh(day, "wind"))} GWh of wind, and {pounds(average(day))} a
          MWh.
        </p>
      )}
      {span === "now" ? (
        <Now days={days} />
      ) : (
        <StationMap days={days} day={span === "day" ? day : null} play={play} />
      )}
    </section>
  );
}
