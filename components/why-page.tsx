"use client";

import { Bands } from "@/components/bands";
import { DuckCurve } from "@/components/duck";
import { DurationCurves } from "@/components/duration";
import { Scene } from "@/components/scene";
import { Next, Part, WhyFrame } from "@/components/why-frame";
import { average, dayName, gwh, type Day } from "@/lib/day";
import { num, pounds } from "@/lib/units";
import { bands, ducks, windiestAndCalmest } from "@/lib/why";

/** What a day looked like, and what it cost. */
const Postcard = ({ day, name }: { day: Day; name: string }) => (
  <figure className="min-w-0 overflow-hidden rounded-xl border border-edge">
    <div className="relative aspect-[2/1] overflow-hidden">
      <Scene day={day} at={null} className="block w-full" />
    </div>
    <figcaption className="px-4 py-3">
      <p className="flex items-baseline justify-between gap-3">
        <span className="font-bold">{name}</span>
        <span className="display text-2xl tabular-nums">{pounds(average(day))}</span>
      </p>
      <p className="text-[15px] text-muted">
        {dayName(day.date)}, {num(gwh(day, "wind"))} GWh of wind
      </p>
    </figcaption>
  </figure>
);

function Reasons({ days }: { days: Day[] }) {
  const [windiest, calmest] = windiestAndCalmest(days);
  const [wind, solar] = [bands(days, "wind"), bands(days, "solar")];
  const most = Math.max(...[...wind, ...solar].map((b) => b.price));
  return (
    <>
      <Part
        title="How the price is set"
        says={
          <p>
            Power stations are used in order of cost, cheapest first. Wind and solar have no fuel to
            pay for, so they go first. In the day-ahead auction, the last station needed sets the
            price for everyone, and that is often a gas plant. On a windy day fewer gas plants are
            needed, so the price falls.
          </p>
        }
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-4 sm:grid-cols-2">
          <Postcard day={windiest} name="Windiest day" />
          <Postcard day={calmest} name="Calmest day" />
        </div>
        <p className="text-sm text-muted">Average price over the day, £ a MWh.</p>
      </Part>
      <Part
        title="Price against wind and solar"
        says={
          <p>
            Every half hour of the past year, grouped by how much of Britain’s power came from wind
            or solar, with the average price for each group. Tap a bar for details.
          </p>
        }
      >
        <div className="grid grid-cols-[minmax(0,1fr)] gap-8 sm:grid-cols-2 sm:gap-12">
          <Bands all={wind} most={most} what="wind" title="Wind" note="Average price, £ a MWh" />
          <Bands
            all={solar}
            most={most}
            what="solar"
            title="Solar"
            note="Average price, £ a MWh, in daylight hours. Prices are higher in winter, when there is less sun, so part of this is the season."
          />
        </div>
      </Part>
      <Part
        title="Duration curves"
        says={
          <p>
            This sorts every half hour of the year from the highest output to the lowest. A flat
            curve means steady output, and a steep one means it varies a lot. The colours show what
            power cost in those half hours.
          </p>
        }
      >
        <DurationCurves days={days} />
      </Part>
      <Part
        title="The duck curve"
        says={
          <p>
            Solar peaks around midday and drops off as people get home and demand rises. Take solar
            away from total demand and the line that’s left dips in the middle of the day, then
            climbs steeply in the evening. It’s called the <strong>duck curve</strong> because of
            its shape.
          </p>
        }
      >
        <DuckCurve all={ducks(days)} />
        <p>
          Batteries make their money from this. They charge in the middle of the day, when power is
          cheap, and discharge in the evening peak.
        </p>
      </Part>
      <Next
        title="How power is traded"
        says="Most of it is sold well before the day it’s generated."
        href="/why/market"
        go="Read about the market"
      />
    </>
  );
}

/** Why wind and sun make power cheaper, from the year's own half hours. */
export const WhyPage = () => (
  <WhyFrame
    title="Why prices move"
    help="How wind and solar change the price, and why evenings cost the most."
  >
    {(days) => <Reasons days={days} />}
  </WhyFrame>
);
