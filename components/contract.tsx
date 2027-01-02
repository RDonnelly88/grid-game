"use client";

import { Fragment, useId, useState } from "react";

import { Frame, Line, alongDays, stepped } from "@/components/frame";
import { Slider } from "@/components/ui";
import { Figures } from "@/components/why-frame";
import { EVENED, average, dayName, even, type Day } from "@/lib/day";
import { withContract } from "@/lib/market";
import { num, pounds, toThePenny } from "@/lib/units";

/** £ a MWh, in 2024 money: about what each kind was given in the last auction. The last two are wind */
const LAST = [
  { name: "Solar", at: 65 },
  { name: "Onshore", at: 72 },
  { name: "Offshore", at: 91 },
];
const [LEAST, MOST] = [40, 160];

/** What a contract at one price would have done for a wind farm over the past year. */
const pence = (n: number) => Math.round(n * 100) / 100;

export function ContractChart({ days }: { days: Day[] }) {
  const [agreed, setAgreed] = useState(91);
  const [at, setAt] = useState<number | null>(null);
  const slider = useId();
  const clip = useId();
  const price = even(days.map(average));
  const { market, up, back, under } = withContract(days, agreed);
  const all = up - back;
  const ended = market + all;
  const short = agreed - ended;
  const top = Math.max(...price, MOST);
  const on = at === null ? null : price[at];
  const gap = on === null ? 0 : agreed - on;
  return (
    <div className="flex flex-col gap-3">
      <div>
        <p className="flex items-baseline justify-between gap-3">
          <label htmlFor={slider} className="font-bold">
            Strike price{" "}
          </label>
          <output htmlFor={slider} className="display text-2xl tabular-nums">
            {pounds(agreed)}
          </output>
        </p>
        <Slider
          id={slider}
          min={LEAST}
          max={MOST}
          value={agreed}
          aria-valuetext={`${pounds(agreed)} a MWh`}
          onChange={(e) => setAgreed(Number(e.target.value))}
          className="w-full"
        />
        <p className="text-[15px] text-muted">Results of the latest auction:</p>
        <p className="flex flex-wrap gap-x-4 text-[15px]">
          {LAST.map((l) => (
            <button
              key={l.name}
              type="button"
              onClick={() => setAgreed(l.at)}
              className="min-h-11 underline decoration-dotted underline-offset-3"
            >
              {l.name}: <strong>{pounds(l.at)}</strong>
            </button>
          ))}
        </p>
      </div>
      <Figures
        all={[
          { name: "Sold for", is: toThePenny(market), more: "a MWh on average" },
          {
            name: all < 0 ? "Paid back" : "Topped up",
            // From the other two as they're shown, so the three of them add up
            is: toThePenny(Math.abs(pence(ended) - pence(market))),
            more: "a MWh",
          },
          { name: "Ended up with", is: toThePenny(ended), more: "a MWh" },
        ]}
      />
      {short >= 0.005 && (
        <p>
          <strong>
            Why that’s {toThePenny(short)} less than {pounds(agreed)}:
          </strong>{" "}
          the market price was below £0 for {num(under.hours)} hours of the year, and the newest
          CfDs pay no top-up in those hours. A wind farm that kept running got about{" "}
          {pounds(under.price)} a MWh then instead of {pounds(agreed)}, on {num(under.part * 100)}%
          of its power. One that switched off for those hours would have averaged the full{" "}
          {pounds(agreed)}.
        </p>
      )}
      <figure>
        <figcaption className="mb-1 text-[15px]">
          <span className="font-bold">Market price, £ a MWh{EVENED.heading}</span>
          <span className="flex flex-wrap gap-x-4">
            <Line className="h-3.5 rounded-[4px] bg-[var(--map-lowish)]">Topped up</Line>
            <Line className="h-3.5 rounded-[4px] bg-[var(--map-highish)]">Pays it back</Line>
            <Line className="border-t-2 border-dashed border-text">Strike price</Line>
          </span>
          <span aria-live="polite" className="block min-h-[3rem] sm:min-h-[1.5rem]">
            {at !== null && on !== null
              ? `${dayName(days[at].date)}: the 7-day average is ${pounds(on)}, so it ${gap >= 0 ? "gets a top-up of" : "pays back"} ${pounds(Math.abs(gap))}.`
              : "Drag along the chart to see any day."}
          </span>
        </figcaption>
        <Frame
          height={230}
          low={Math.min(0, ...price)}
          top={top}
          lines={4}
          along={alongDays(days)}
          filled={days.length}
          at={at}
          onAt={setAt}
          label={`The market price over the year against a strike price of ${pounds(agreed)} a MWh. A wind farm would have been topped up ${pounds(up)} a MWh when it was under, and paid back ${pounds(back)} when it was over.`}
        >
          {(to) => {
            const between = `${stepped(to, price)}V${to.y(agreed)}H${to.x(0)}Z`;
            const wide = to.x(days.length) - to.x(0);
            return (
              <Fragment>
                <clipPath id={`${clip}-under`}>
                  <rect x={to.x(0)} y={to.y(agreed)} width={wide} height="400" />
                </clipPath>
                <clipPath id={`${clip}-over`}>
                  <rect x={to.x(0)} y="0" width={wide} height={to.y(agreed)} />
                </clipPath>
                <path d={between} fill="var(--map-lowish)" clipPath={`url(#${clip}-under)`} />
                <path d={between} fill="var(--map-highish)" clipPath={`url(#${clip}-over)`} />
                <path
                  d={stepped(to, price)}
                  fill="none"
                  className="stroke-chart"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
                <line
                  x1={to.x(0)}
                  x2={to.x(days.length)}
                  y1={to.y(agreed)}
                  y2={to.y(agreed)}
                  className="stroke-text"
                  strokeWidth="2"
                  strokeDasharray="6 4"
                />
              </Fragment>
            );
          }}
        </Frame>
        <p className="mt-2 text-sm text-muted">
          This assumes a wind farm that ran in the same half hours as all the others. Over the year
          its top-ups came to {toThePenny(up)} a MWh and it paid back {toThePenny(back)}. Real CfDs
          use the day-ahead price, so their figures would be a little different. The auction results
          are in 2024 prices.
        </p>
      </figure>
    </div>
  );
}
