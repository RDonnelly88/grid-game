import Link from "next/link";

import { Terms } from "@/components/terms";
import { Card, MAIN, PageHead } from "@/components/ui";

const FRESH = [
  {
    name: "Live",
    what: "National figures are a few minutes old. Station figures are estimates from each station’s plans and any changes NESO asked for.",
  },
  {
    name: "The day after",
    what: "Generation, prices and balancing for the day before arrive during the morning. Guesses are scored once they’re all in.",
  },
  {
    name: "After about a week",
    what: "Meter readings replace the estimates for each station.",
  },
  {
    name: "After a month",
    what: "Corrected meter readings replace the first ones, and aren’t changed again.",
  },
];

const PRICES = [
  {
    name: "Market price",
    what: "The market index price: the average price of trades in the run-up to each half hour. This is the price you guess, and the one GWA is based on. It isn’t the day-ahead price.",
  },
  {
    name: "System price",
    what: "What companies pay or receive when they generate or use a different amount from what they traded. There is one for the whole country each half hour.",
  },
  {
    name: "Balancing prices",
    what: "What each station is paid to turn up or down. Every station sets its own, and they’re shown on the map.",
  },
  {
    name: "GWA",
    what: "Generation-weighted average: the average market price, weighted by how much a station generated in each half hour. Batteries and pumped hydro have one for discharging and one for charging.",
  },
];

export function About() {
  return (
    <main className={MAIN}>
      <PageHead title="About" help="How the game works, and where the data comes from." />
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="display text-2xl">The game</h2>
          <div className="mt-2 flex max-w-[66ch] flex-col gap-3">
            <p>
              Guess how much wind power Britain will generate tomorrow, and the average price. You
              have until midnight, and there are up to 50 points for each. Results come in the
              morning after the day is over.
            </p>
            <p>
              You can also{" "}
              <Link href="/week" className="font-bold underline underline-offset-2">
                play a past week
              </Link>
              .
            </p>
            <p>
              For a game about running a wind company, try{" "}
              <a
                href="https://playturbinetycoon.vercel.app"
                target="_blank"
                rel="noopener"
                className="font-bold underline underline-offset-2"
              >
                Turbine Tycoon
              </a>
              .
            </p>
          </div>
        </Card>
        <Card>
          <h2 className="display text-2xl">Prices</h2>
          <Terms all={PRICES} />
        </Card>
        <Card>
          <h2 className="display text-2xl">When the data is updated</h2>
          <Terms all={FRESH} />
        </Card>
        <Card>
          <h2 className="display text-2xl">What’s included</h2>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
            <li>
              Wind covers wind farms metered nationally. Smaller ones on local networks generate
              nearly a quarter as much again.
            </li>
            <li>
              Solar is an estimate. The charts include rooftop panels, but the map only shows large
              sites.
            </li>
            <li>
              Imports are net: power coming in through the interconnectors, less power going out.
            </li>
            <li>
              Batteries covers the large ones shown on the map. Others are counted under “Other”.
            </li>
            <li>
              Station income is worked out from the market price, so it isn’t what the owner was
              actually paid.
            </li>
            <li>
              Balancing costs only cover the balancing mechanism. The National Energy System
              Operator (NESO) also buys other services, so its total bill is higher.
            </li>
            <li>
              Estimates for wind farms can be well out until the meter readings arrive, because
              their plans are forecasts. Estimates for gas plants are usually close.
            </li>
            <li>
              Some meter readings are missing or wrong. Where we’ve used an estimate instead, the
              station’s card says so.
            </li>
          </ul>
        </Card>
        <Card>
          <h2 className="display text-2xl">Privacy</h2>
          <p className="mt-2 max-w-[66ch]">
            Your guesses and scores are saved on your device. We count visits, without cookies or
            names.
          </p>
        </Card>
      </div>
    </main>
  );
}
