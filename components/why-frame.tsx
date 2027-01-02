"use client";

import { ArrowRight } from "lucide-react";
import { motion } from "motion/react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { WithDays } from "@/components/days";
import { Card, GO, MAIN, PageHead } from "@/components/ui";
import { cn } from "@/lib/cn";
import type { Day } from "@/lib/day";
import { SLIDE } from "@/lib/motion";

const PARTS: { href: Route; name: string }[] = [
  { href: "/why", name: "Wind and sun" },
  { href: "/why/market", name: "The market" },
  { href: "/why/balancing", name: "Balancing" },
];

/** One of the pages that explain it all, with the way to the others. */
export function WhyFrame({
  title,
  help,
  children,
}: {
  title: string;
  help: string;
  children: (days: Day[]) => ReactNode;
}) {
  const path = usePathname();
  return (
    <main className={MAIN}>
      <PageHead title={title} help={help} />
      <nav aria-label="What’s explained" className="mb-4 flex gap-1 rounded-xl bg-bar p-1">
        {PARTS.map(({ href, name }) => (
          <Link
            key={href}
            href={href}
            aria-current={path === href ? "page" : undefined}
            className={cn(
              "relative grid min-h-11 flex-1 place-items-center rounded-lg px-1 text-center text-[15px] font-semibold",
              path === href ? "text-ink" : "text-white hover:bg-white/10",
            )}
          >
            {path === href && (
              <motion.span
                layoutId="part"
                aria-hidden
                className="absolute inset-0 rounded-lg bg-sun"
                transition={SLIDE}
              />
            )}
            <span className="relative">{name}</span>
          </Link>
        ))}
      </nav>
      <WithDays>{(days) => <div className="flex flex-col gap-4">{children(days)}</div>}</WithDays>
    </main>
  );
}

/** One thing that's explained. */
export const Part = ({
  title,
  says,
  children,
}: {
  title: string;
  says: ReactNode;
  children?: ReactNode;
}) => (
  <Card className="flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      <h2 className="display text-2xl">{title}</h2>
      {says}
    </div>
    {children}
  </Card>
);

/** What to read or do after it. */
export const Next = ({
  title,
  says,
  href,
  go,
}: {
  title: string;
  says: string;
  href: Route;
  go: string;
}) => (
  <Card className="flex flex-col gap-3">
    <div>
      <h2 className="display text-2xl">{title}</h2>
      <p className="mt-1">{says}</p>
    </div>
    <Link href={href} className={`${GO} self-start`}>
      {go}
      <ArrowRight className="size-5" aria-hidden />
    </Link>
  </Card>
);

/** A figure, and what it's of. */
export const Figures = ({ all }: { all: { name: string; is: string; more: string }[] }) => (
  <dl className="grid grid-cols-[repeat(auto-fit,minmax(4.75rem,1fr))] gap-2">
    {all.map(({ name, is, more }) => (
      // Its rows are the whole lot's, so the figures line up where a name next door takes two lines
      <div
        key={name}
        className="row-span-3 grid grid-rows-subgrid gap-0 rounded-xl bg-soft px-2.5 py-2 sm:px-3"
      >
        <dt className="text-sm text-muted">{name}</dt>
        <dd className="contents">
          <span className="display text-xl tabular-nums sm:text-2xl">{is}</span>
          <span className="text-sm">{more}</span>
        </dd>
      </div>
    ))}
  </dl>
);

/** Who says so, for whatever isn't worked out from the year's own numbers. */
export const Sources = ({ all }: { all: { href: string; name: string; what: string }[] }) => (
  <Card>
    <h2 className="display text-xl">Where that’s from</h2>
    <p className="mt-1 text-[15px]">
      The charts are all worked out from this site’s own year of Elexon’s numbers. The rest is from:
    </p>
    <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-[15px]">
      {all.map(({ href, name, what }) => (
        <li key={href}>
          <a
            href={href}
            target="_blank"
            rel="noopener"
            className="font-semibold underline underline-offset-2"
          >
            {name}
          </a>
          , {what}
        </li>
      ))}
    </ul>
  </Card>
);

/** Steve Sommerville's guide, which a lot of what's explained goes by */
export const BANDS = {
  href: "https://www.gov.uk/government/news/written-ministerial-statement-on-the-renewables-obligation-banding-review",
  name: "The government’s review of certificates",
  what: "for how many a wind farm gets",
};
export const GUIDE = {
  href: "https://stevesommerville.com/",
  name: "Steve Sommerville’s “How the GB electricity system works”",
};
