import { Card, MAIN, PageHead } from "@/components/ui";

const FRESH = [
  {
    when: "Right now",
    what: "What each station said it was about to generate, plus what the grid’s told it to change. It’s about ten minutes old.",
  },
  {
    when: "The next morning",
    what: "Yesterday’s power mix, prices and balancing are all in, and it can be played.",
  },
  {
    when: "A week or so on",
    what: "The meters have been read, so each station shows what it really generated.",
  },
  {
    when: "After a month",
    what: "The readings have been checked and corrected, and that’s the one that’s kept.",
  },
];

export function About() {
  return (
    <main className={MAIN}>
      <PageHead
        title="About"
        help="What this is, where the numbers come from, and how far to trust them."
      />
      <div className="flex flex-col gap-4">
        <Card>
          <h2 className="display text-2xl">What this is</h2>
          <div className="mt-2 flex max-w-[66ch] flex-col gap-3">
            <p>
              A guessing game about Britain’s power. Every day in it really happened. You see how
              one went, then say how windy the next one was and what power cost.
            </p>
            <p>
              Gail, Ray, Celia, Bernie and Isla are made up. The numbers they’re so pleased with
              aren’t.
            </p>
            <p>
              If you’d rather run the company, try{" "}
              <a
                href="https://playturbinetycoon.vercel.app"
                target="_blank"
                rel="noopener"
                className="font-bold underline underline-offset-2"
              >
                Turbine Tycoon
              </a>
              . Ron’s in that one too.
            </p>
          </div>
        </Card>
        <Card>
          <h2 className="display text-2xl">How fresh it is</h2>
          <dl className="mt-2">
            {FRESH.map((f) => (
              <div
                key={f.when}
                className="border-t border-edge py-3 first:border-0 sm:grid sm:grid-cols-[150px_1fr] sm:gap-4"
              >
                <dt className="font-bold">{f.when}</dt>
                <dd>{f.what}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card>
          <h2 className="display text-2xl">What to watch for</h2>
          <ul className="mt-2 flex list-disc flex-col gap-2 pl-5">
            <li>
              The price is the market index price: the average that power changed hands for just
              before each half hour. It’s not the day-ahead price, and it’s before any contract or
              subsidy.
            </li>
            <li>
              What a station earned (its GWA) is worked out from that one price, so it’s not what
              its owner was really paid.
            </li>
            <li>
              A wind farm’s plan is a forecast, so until the meters are in it can be a fair bit out.
              Gas is usually spot on.
            </li>
            <li>
              Rooftop solar and most small sites aren’t on the map, as they don’t sell straight into
              the national market.
            </li>
            <li>
              Now and again a meter isn’t read, or a price is missing. Where that’s been filled in
              for a station, it says “about”.
            </li>
          </ul>
        </Card>
        <Card>
          <h2 className="display text-2xl">What’s kept</h2>
          <p className="mt-2 max-w-[66ch]">
            Your week and your best score stay on your own device. Visits are counted, without
            cookies or names.
          </p>
        </Card>
      </div>
    </main>
  );
}
