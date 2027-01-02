"use client";

import Link from "next/link";

import { ContractChart } from "@/components/contract";
import { HedgeChart } from "@/components/hedge";
import { Terms } from "@/components/terms";
import { BANDS, GUIDE, Next, Part, Sources, WhyFrame } from "@/components/why-frame";
import type { Day } from "@/lib/day";

/** Every time a MWh can change hands, from the first to the last. */
const STEPS = [
  {
    when: "Years ahead",
    title: "Private deals",
    what: "Suppliers buy, and generators sell, months or years before. It fixes the price, so neither of them gets a shock. Nobody has to say what they paid.",
  },
  {
    when: "The day before",
    title: "An auction",
    what: "Two exchanges, Nord Pool and EPEX SPOT, auction off the next day. By now there’s a good forecast for the wind. Everyone who gets in gets the same price, which is what the last one needed asked for.",
  },
  {
    when: "On the day",
    title: "Last-minute swaps",
    what: "The wind picks up, or something breaks, so they keep on trading. What those deals averaged is the market price on this site, and it’s the one you’re guessing.",
  },
  {
    when: "An hour before",
    title: "The gate closes",
    what: "Plans are fixed. Everybody’s told the National Energy System Operator what they’re going to generate or use. A bit of trading carries on after that, but it’s too late to change what you’ve said.",
  },
  {
    when: "The half hour",
    title: "Balancing",
    what: "It won’t add up exactly, and the wires might not carry it all. So the operator pays some to change their plans.",
  },
  {
    when: "Afterwards",
    title: "Settling up",
    what: "Elexon checks what everybody generated or used against what they’d sold or bought. Anybody who’s out pays, or gets, the system price for the difference.",
  },
];

const Timeline = () => (
  <ol>
    {STEPS.map((s, i) => (
      <li
        key={s.when}
        className="relative grid grid-cols-[2rem_minmax(0,1fr)] gap-x-3 pb-5 last:pb-0"
      >
        {i < STEPS.length - 1 && (
          <span aria-hidden className="absolute top-8 bottom-0 left-[15px] w-0.5 bg-edge" />
        )}
        <span
          aria-hidden
          className="display relative grid size-8 place-items-center rounded-full bg-sun text-lg text-ink"
        >
          {i + 1}
        </span>
        <div>
          <p className="text-sm font-semibold text-muted">{s.when}</p>
          <h3 className="text-lg leading-tight font-bold">{s.title}</h3>
          <p className="mt-1">{s.what}</p>
        </div>
      </li>
    ))}
  </ol>
);

const OTHERS = [
  {
    name: "Renewables Obligation",
    what: "What wind farms went on before there were CfDs. They get certificates for what they generate, worth about £69 each this year, on top of whatever the power sells for. It’s about one a MWh on land, and nearer two at sea. It closed to new ones in March 2017, and the last of it runs out in 2037.",
  },
  {
    name: "Power purchase agreement",
    what: "A long private contract with the one buyer, which could be a supplier or any big company that wants the power. The price is between the two of them.",
  },
  {
    name: "Capacity Market",
    what: "Paid for being there when it’s needed, whether or not it’s called on. The last auction, for the year from October 2029, came out at £27 for every kW it can give.",
  },
  {
    name: "Balancing",
    what: "Paid by the grid to change plans at the last minute, at a price each station names for itself.",
  },
];

function Market({ days }: { days: Day[] }) {
  return (
    <>
      <Part
        title="Sold again and again"
        says={
          <p>
            You can’t see a MWh, and it’s used the moment it’s generated. But it can change hands
            plenty of times before that. It’s all sold for a particular time, down to the half hour.
          </p>
        }
      >
        <Timeline />
      </Part>
      <Part
        title="Why buy early?"
        says={
          <>
            <p>
              A supplier’s promised its customers a price, and then has to go and get the power. If
              it waited for the day, one cold, still week could cost it a fortune. So it buys most
              of it long before. That’s called <strong>hedging</strong>.
            </p>
            <p>Move the slider, and see what the past year would have cost it.</p>
          </>
        }
      >
        <HedgeChart days={days} />
      </Part>
      <Part
        title="A price that’s promised"
        says={
          <>
            <p>
              A wind farm costs a fortune to build and next to nothing to run, and it’s paid
              whatever power’s going for when it happens to blow. That’s a hard thing to borrow
              money against.
            </p>
            <p>
              So new ones bid in an auction for a <strong>Contract for Difference</strong>, or CfD.
              It settles one price for 15 years, or 20 in the newest ones, which goes up with
              inflation. When power sells for less than that, the farm’s topped up to it. When it
              sells for more, the farm pays the extra back.
            </p>
          </>
        }
      >
        <ContractChart days={days} />
        <p>
          It’s only on what’s generated, and the newest ones get nothing while the price is under
          £0. That changes what a farm asks for{" "}
          <Link href="/why/balancing" className="font-semibold underline underline-offset-2">
            when it’s told to stop
          </Link>
          .
        </p>
      </Part>
      <Part
        title="What else they’re paid"
        says={
          <p>
            What a station sells its power for isn’t all it gets. None of this is in what the map
            says they earned.
          </p>
        }
      >
        <Terms all={OTHERS} />
      </Part>
      <Next
        title="What if it doesn’t add up?"
        says="Then somebody’s told to stop, and somebody else is asked to start."
        href="/why/balancing"
        go="How balancing works"
      />
      <Sources
        all={[
          { ...GUIDE, what: "for how it’s traded, and what each contract does" },
          {
            href: "https://www.elexon.co.uk/bsc/glossary/gate-closure/",
            name: "Elexon",
            what: "for when the gate closes",
          },
          {
            href: "https://www.nordpoolgroup.com/4a65f2/globalassets/download-center/rules-and-regulations/product-specifications_gb-market_valid-from-14.9.2021.pdf",
            name: "Nord Pool",
            what: "for how late they can go on trading",
          },
          {
            href: "https://www.gov.uk/government/publications/contracts-for-difference-cfd-allocation-round-7-results/contracts-for-difference-allocation-round-7-results-accessible-webpage",
            name: "The government’s results for the seventh CfD auction",
            what: "for what the newest contracts were given at",
          },
          {
            href: "https://en.wikipedia.org/wiki/Contracts_for_Difference_(UK_energy)",
            name: "Wikipedia",
            what: "for how long the contracts last",
          },
          {
            href: "https://modoenergy.com/research/en/gb-cfd-negative-price-wind-solar",
            name: "Modo Energy",
            what: "for what happens to them when the price goes under £0",
          },
          {
            href: "https://www.ofgem.gov.uk/data/renewables-obligation-buy-out-price-and-mutualisation-threshold-and-ceilings-2026-2027",
            name: "Ofgem",
            what: "for what a certificate’s worth, April 2026 to March 2027",
          },
          BANDS,
          {
            href: "https://www.neso.energy/what-we-do/energy-markets/cm-cfd-delivery-body/capacity-market",
            name: "The National Energy System Operator",
            what: "for the last Capacity Market auction",
          },
        ]}
      />
    </>
  );
}

/** How power's traded, and what the contracts are for. */
export const MarketPage = () => (
  <WhyFrame
    title="How power’s bought and sold"
    help="Who buys it, when, and why hardly anybody waits for the price on the day."
  >
    {(days) => <Market days={days} />}
  </WhyFrame>
);
