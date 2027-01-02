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
    title: "Forward contracts",
    what: "Generators and suppliers agree a price months or years in advance. These deals are private.",
  },
  {
    when: "The day before",
    title: "Day-ahead auction",
    what: "Two exchanges, Nord Pool and EPEX SPOT, hold auctions for the next day’s power. Everyone whose offer is accepted gets the same price, set by the last one needed.",
  },
  {
    when: "On the day",
    title: "Intraday trading",
    what: "Companies keep trading as forecasts change and plants break down. The average price of these trades is the market price on this site, and the one you guess in the game.",
  },
  {
    when: "An hour before",
    title: "Gate closure",
    what: "The deadline for telling the National Energy System Operator (NESO) what you plan to generate or use. Some trading carries on after this, but plans can’t be changed.",
  },
  {
    when: "The half hour",
    title: "Balancing",
    what: "NESO pays some stations to change their plans, so that supply matches demand and the power lines aren’t overloaded.",
  },
  {
    when: "Afterwards",
    title: "Settlement",
    what: "Elexon compares what each company generated or used with what it had sold or bought. Any difference is charged or paid at the system price.",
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
    what: "The support scheme before CfDs. Wind farms get certificates for what they generate, worth about £69 each this year, on top of the market price. Onshore farms get about one per MWh, and offshore farms nearer two. It closed to new projects in March 2017 and ends in 2037.",
  },
  {
    name: "Power purchase agreement",
    what: "A long-term private contract to sell to one buyer, usually a supplier or a large company, at an agreed price.",
  },
  {
    name: "Capacity Market",
    what: "Payment for being available when demand is high, whether or not the station has to run. The last auction, for the year from October 2029, cleared at £27 per kW.",
  },
];

function Market({ days }: { days: Day[] }) {
  return (
    <>
      <Part
        title="When power is traded"
        says={
          <p>
            Power is sold for a particular half hour, and the same MWh can be traded several times
            before it’s generated.
          </p>
        }
      >
        <Timeline />
      </Part>
      <Part
        title="Hedging"
        says={
          <>
            <p>
              Suppliers agree prices with their customers in advance, so a jump in the market price
              could cost them a lot of money. To avoid that, they buy most of their power early.
              This is called <strong>hedging</strong>.
            </p>
            <p>Move the slider to see what a supplier would have paid over the past year.</p>
          </>
        }
      >
        <HedgeChart days={days} />
      </Part>
      <Part
        title="Contracts for Difference"
        says={
          <>
            <p>
              A wind farm costs a lot to build and very little to run, and its income depends on the
              market price. That makes it hard to borrow the money to build one.
            </p>
            <p>
              To fix this, the government auctions <strong>Contracts for Difference</strong> (CfDs).
              A CfD sets a <strong>strike price</strong> for 15 years, or 20 in the newest
              contracts, and it rises with inflation. When the market price is below the strike
              price, the wind farm gets a top-up to make up the difference. When it’s above, the
              wind farm pays the difference back.
            </p>
          </>
        }
      >
        <ContractChart days={days} />
        <p>
          A CfD only pays for power that’s generated, and that affects what a wind farm charges to
          turn down.{" "}
          <Link href="/why/balancing" className="font-semibold underline underline-offset-2">
            See how
          </Link>
        </p>
      </Part>
      <Part
        title="Other income"
        says={
          <p>
            Stations can be paid in other ways too. None of these are included in the income shown
            on the map.
          </p>
        }
      >
        <Terms all={OTHERS} />
      </Part>
      <Next
        title="Balancing the grid"
        says="What happens when supply and demand don’t match."
        href="/why/balancing"
        go="How balancing works"
      />
      <Sources
        all={[
          { ...GUIDE, what: "for how trading and contracts work" },
          {
            href: "https://www.elexon.co.uk/bsc/glossary/gate-closure/",
            name: "Elexon",
            what: "for when gate closure is",
          },
          {
            href: "https://www.nordpoolgroup.com/4a65f2/globalassets/download-center/rules-and-regulations/product-specifications_gb-market_valid-from-14.9.2021.pdf",
            name: "Nord Pool",
            what: "for how late trading can carry on",
          },
          {
            href: "https://www.gov.uk/government/publications/contracts-for-difference-cfd-allocation-round-7-results/contracts-for-difference-allocation-round-7-results-accessible-webpage",
            name: "The government’s results for the seventh CfD auction",
            what: "for the latest strike prices",
          },
          {
            href: "https://en.wikipedia.org/wiki/Contracts_for_Difference_(UK_energy)",
            name: "Wikipedia",
            what: "for how long the contracts last",
          },
          {
            href: "https://modoenergy.com/research/en/gb-cfd-negative-price-wind-solar",
            name: "Modo Energy",
            what: "for what happens to CfDs when prices are negative",
          },
          {
            href: "https://www.ofgem.gov.uk/data/renewables-obligation-buy-out-price-and-mutualisation-threshold-and-ceilings-2026-2027",
            name: "Ofgem",
            what: "for the value of a certificate, April 2026 to March 2027",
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
    title="How power is bought and sold"
    help="When it’s traded, and how hedging and contracts fix the price."
  >
    {(days) => <Market days={days} />}
  </WhyFrame>
);
