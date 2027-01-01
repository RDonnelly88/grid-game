"use client";

import { ArrowDown, Minus, Plus } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useRef, useState, type ReactNode } from "react";

import { Bubble, WhoTo } from "@/components/bubble";
import { ChallengeButton, HeadToHead, Offer } from "@/components/challenge";
import { DayCharts, ForecastChart, usePlaying } from "@/components/charts";
import { Counter } from "@/components/counter";
import { EarnedChart, Year } from "@/components/earned";
import { Explore } from "@/components/explore";
import { StationMap } from "@/components/map";
import { Speaker } from "@/components/people";
import { Rich } from "@/components/rich";
import { Scene } from "@/components/scene";
import { Go, Quiet, Verdict } from "@/components/ui";
import { useStored } from "@/hooks/use-stored";
import {
  bernieSays,
  celiaSays,
  gailSays,
  gridSays,
  headline,
  islaSays,
  pounds,
  raySays,
  standfirst,
  why,
  type Cast,
} from "@/lib/cast";
import { readChallenge, stillHere } from "@/lib/challenge";
import { average, dayName, forecastGwh, gwh, weekday, type Day } from "@/lib/day";
import { POP, SETTLE } from "@/lib/motion";
import { useDays } from "@/lib/queries";
import { NAME } from "@/lib/site";
import type { Store } from "@/lib/store";
import { num } from "@/lib/units";
import {
  FULL,
  KINDS,
  LOSE,
  MOST,
  ROUNDS,
  banked,
  ending,
  pickWeek,
  readGame,
  results,
  type Call,
  type Game,
  type Kind,
  type Settled,
} from "@/lib/week";

const PLAYING: Store<Game | null> = { key: "grid-game.week", read: readGame, initial: null };
const BEST: Store<number | null> = {
  key: "grid-game.points",
  read: (v) => (typeof v === "number" ? v : null),
  initial: null,
};

const SAYS: Record<Cast, (d: Day) => string[]> = {
  gail: gailSays,
  ray: raySays,
  celia: celiaSays,
  bernie: bernieSays,
};

/** How yesterday's call went. */
function Outcome({
  r,
  call,
  before,
  day,
  fresh,
}: {
  r: Settled;
  call: Call;
  before: Day;
  day: Day;
  fresh: boolean;
}) {
  return (
    <motion.section
      aria-label="How your call went"
      initial={fresh ? { scale: 0.9, opacity: 0 } : false}
      animate={{ scale: 1, opacity: 1 }}
      transition={POP}
    >
      <Verdict
        tone={r.total >= 80 ? "good" : r.total >= 45 ? "fair" : "bad"}
        title={`${r.total} out of ${FULL * 2}`}
      >
        <ul className="flex flex-col gap-2">
          <li>
            <strong>Wind: {num(r.wind)} GWh.</strong> You said {num(call.wind)}, so you were{" "}
            {num(r.windOff)} out. That’s {r.windPoints} points. The forecast was{" "}
            {num(Math.abs(r.forecast - r.wind))} out.
          </li>
          <li>
            <strong>Price: {pounds(r.price)} a MWh.</strong> You said {pounds(call.price)}, so you
            were {pounds(r.priceOff)} out. That’s {r.pricePoints} points.
          </li>
          <li>{why(before, day)}</li>
        </ul>
      </Verdict>
    </motion.section>
  );
}

function Dial({
  label,
  value,
  set,
  low,
  high,
  by,
  unit,
  marks,
}: {
  label: string;
  value: number;
  set: (n: number) => void;
  low: number;
  high: number;
  by: number;
  unit: (n: number) => string;
  marks: { name: string; at: number }[];
}) {
  const to = (n: number) => set(Math.min(high, Math.max(low, n)));
  return (
    <div>
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-bold">{label}</span>
        <output className="display text-3xl tabular-nums">{unit(value)}</output>
      </p>
      <div className="mt-1 flex items-center gap-2">
        <Quiet
          aria-label={`${label}: less`}
          className="w-11 shrink-0 px-0"
          onClick={() => to(value - by)}
        >
          <Minus className="size-4" aria-hidden />
        </Quiet>
        <input
          type="range"
          aria-label={label}
          aria-valuetext={unit(value)}
          min={low}
          max={high}
          step={1}
          value={value}
          onChange={(e) => to(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 accent-chart"
        />
        <Quiet
          aria-label={`${label}: more`}
          className="w-11 shrink-0 px-0"
          onClick={() => to(value + by)}
        >
          <Plus className="size-4" aria-hidden />
        </Quiet>
      </div>
      <p className="flex flex-wrap gap-x-4 text-[15px] text-muted">
        {marks.map((m) => (
          <button
            key={m.name}
            type="button"
            onClick={() => to(Math.round(m.at))}
            className="min-h-9 underline decoration-dotted underline-offset-3"
          >
            {m.name}: <span className="font-semibold tabular-nums">{unit(m.at)}</span>
          </button>
        ))}
      </p>
    </div>
  );
}

function Guess({ days, at, onCall }: { days: Day[]; at: number; onCall: (c: Call) => void }) {
  const [today, tomorrow] = [days[at], days[at + 1]];
  const [wind, setWind] = useState(Math.round(forecastGwh(tomorrow)));
  const [price, setPrice] = useState(Math.round(average(today)));
  return (
    <section
      id="call"
      aria-label="Your call for tomorrow"
      className="flex scroll-mt-16 flex-col gap-5"
    >
      <h2 className="display text-3xl">What’ll {weekday(tomorrow.date)} bring?</h2>
      <div>
        <Speaker />
        <div className="mt-2 flex flex-col gap-1.5">
          {islaSays(days.slice(at - 6, at + 1), tomorrow).map((l) => (
            <p key={l}>
              <Rich>{l}</Rich>
            </p>
          ))}
        </div>
      </div>
      <ForecastChart today={today} tomorrow={tomorrow} />
      <Dial
        label="Wind tomorrow"
        value={wind}
        set={setWind}
        low={0}
        high={600}
        by={5}
        unit={(n) => `${num(n)} GWh`}
        marks={[
          { name: "Today", at: gwh(today, "wind") },
          { name: "Forecast", at: forecastGwh(tomorrow) },
        ]}
      />
      <Dial
        label="Average price tomorrow"
        value={price}
        set={setPrice}
        low={0}
        high={Math.max(200, Math.ceil((average(today) * 2) / 50) * 50)}
        by={1}
        unit={(n) => pounds(n)}
        marks={[{ name: "Today", at: average(today) }]}
      />
      <p className="text-[15px] text-muted">
        There’s {FULL} points for each. You lose one for every {LOSE.gwh} GWh you’re out, and one
        for every {pounds(LOSE.pounds)}. The price is the day’s average of the market index price.
      </p>
      <Go className="w-full" onClick={() => onCall({ wind, price })}>
        Lock it in and go to bed
      </Go>
    </section>
  );
}

function Report({
  days,
  on,
  at,
  onAt,
  who,
  onWho,
}: {
  days: Day[];
  on: number;
  at: number | null;
  onAt: (n: number | null) => void;
  who: Cast;
  onWho: (w: Cast) => void;
}) {
  const day = days[on];
  const play = usePlaying(day.price.length, at, onAt);
  return (
    <>
      <section aria-label="Who did what" className="flex flex-col gap-3">
        <WhoTo who={who} onWho={onWho} />
        <div aria-live="polite">
          <Bubble says={SAYS[who](day)} />
        </div>
      </section>
      <DayCharts day={day} play={play}>
        <EarnedChart days={days} at={on} />
      </DayCharts>
      <section aria-label="Every power station" className="flex flex-col gap-3">
        <h3 className="display text-3xl">Station by station</h3>
        <StationMap key={day.date} days={days} day={day} play={play} />
      </section>
      <section className="rounded-xl bg-soft px-4 py-3">
        <h3 className="display text-xl">Keeping the lights steady</h3>
        <div className="mt-1 flex flex-col gap-1.5">
          {gridSays(day).map((l) => (
            <p key={l}>
              <Rich>{l}</Rich>
            </p>
          ))}
        </div>
      </section>
    </>
  );
}

function How() {
  return (
    <ol className="flex list-decimal flex-col gap-1 pl-5">
      <li>See how the day went, and who generated the power.</li>
      <li>Say how windy tomorrow will be, and the average price.</li>
      <li>Find out how close you were, and why it went the way it did.</li>
    </ol>
  );
}

function Pick({ onPick, best }: { onPick: (k: Kind) => void; best: number | null }) {
  return (
    <section className="flex flex-col gap-4">
      <div>
        <h1 className="display text-5xl">{NAME}</h1>
        <p className="mt-2 text-lg">
          Guess tomorrow’s wind and what power will cost. Every day in here really happened.
        </p>
      </div>
      <How />
      <div>
        <h2 className="display text-xl">Pick a week</h2>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(Object.keys(KINDS) as Kind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => onPick(k)}
              className="rounded-xl border-2 border-edge px-4 py-3 text-left hover:bg-soft"
            >
              <span className="display block text-lg">{KINDS[k].name}</span>
              <span className="block text-[15px] text-muted">{KINDS[k].says}</span>
            </button>
          ))}
        </div>
      </div>
      {best !== null && (
        <p className="text-muted">
          Your best week so far: {best} out of {MOST}.
        </p>
      )}
    </section>
  );
}

function End({
  all,
  week,
  game,
  fresh,
  onAgain,
}: {
  all: Settled[];
  week: Day[];
  game: Game;
  fresh: boolean;
  onAgain: () => void;
}) {
  const total = banked(all);
  const e = ending(total);
  const [wind, price] = [
    all.reduce((n, r) => n + r.windPoints, 0),
    all.reduce((n, r) => n + r.pricePoints, 0),
  ];
  const beat = all.filter((r) => r.windOff < Math.abs(r.forecast - r.wind)).length;
  return (
    <section aria-label="How the week went" className="flex flex-col gap-4">
      <div>
        <h1 className="display text-4xl">{e.title}</h1>
        <p className="mt-1 text-lg">{e.says}</p>
      </div>
      <p className="display text-5xl tabular-nums">
        <Counter value={total} from={fresh ? 0 : total} />{" "}
        <span className="text-2xl text-muted">out of {MOST}</span>
      </p>
      {game.beat !== undefined && <HeadToHead mine={total} theirs={game.beat} fresh={fresh} />}
      <figure>
        <figcaption className="flex flex-wrap gap-x-4 text-[15px]">
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-3.5 rounded-[4px]"
              style={{ background: "var(--source-wind)" }}
            />
            Wind, {wind}
          </span>
          <span className="flex items-center gap-2">
            <span
              aria-hidden
              className="size-3.5 rounded-[4px]"
              style={{ background: "var(--source-abroad)" }}
            />
            Price, {price}
          </span>
        </figcaption>
        <ul className="mt-2 flex flex-col gap-1">
          {all.map((r, i) => (
            <li
              key={week[i].date}
              className="grid grid-cols-[3rem_minmax(0,1fr)_2.5rem] items-center gap-2 tabular-nums"
            >
              <span>{weekday(week[i].date).slice(0, 3)}</span>
              <span className="flex h-5 gap-0.5 rounded-r-[4px] bg-soft">
                <motion.span
                  initial={fresh ? { width: 0 } : false}
                  animate={{ width: `${r.windPoints}%` }}
                  transition={{ ...SETTLE, delay: i * 0.08 }}
                  style={{ background: "var(--source-wind)" }}
                />
                <motion.span
                  className="rounded-r-[4px]"
                  initial={fresh ? { width: 0 } : false}
                  animate={{ width: `${r.pricePoints}%` }}
                  transition={{ ...SETTLE, delay: i * 0.08 }}
                  style={{ background: "var(--source-abroad)" }}
                />
              </span>
              <span className="text-right font-semibold">{r.total}</span>
            </li>
          ))}
        </ul>
      </figure>
      <p>
        You were closer than the official wind forecast on{" "}
        <strong>
          {beat} of the {all.length} days
        </strong>
        .
      </p>
      <Verdict tone="fair" title="For next time">
        <p>
          {beat < 4
            ? "The forecast’s often too high, as it doesn’t know which turbines will be told to stop when the wires are full. The windier it is, the more you should knock off."
            : price < 250
              ? "For the price, start from today’s and move it by how the wind’s changing. Then look at the calendar, as Mondays are often dearer and Saturdays cheaper."
              : "You’ve got the hang of this. Try a week that’s all over the place."}
        </p>
      </Verdict>
      <div className="flex flex-col gap-2 sm:flex-row">
        <Go onClick={onAgain}>Play another week</Go>
        <ChallengeButton from={game.from} beat={total} />
      </div>
    </section>
  );
}

function Week({
  days,
  start,
  game,
  set,
  onAgain,
  best,
}: {
  days: Day[];
  start: number;
  game: Game;
  set: (g: Game) => void;
  onAgain: () => void;
  best: (n: number) => void;
}) {
  const [at, setAt] = useState<number | null>(null);
  const [who, setWho] = useState<Cast>("gail");
  // Whether the last call was made on this visit. One from before is just there
  const [fresh, setFresh] = useState(false);
  const top = useRef<HTMLElement>(null);
  const n = game.calls.length;
  const day = days[start + n];
  const all = results(days, start, game.calls);
  const total = banked(all);
  const over = n === ROUNDS;
  const last = all[n - 1];
  const go = (c: Call) => {
    const calls = [...game.calls, c];
    set({ ...game, calls });
    setFresh(true);
    if (calls.length === ROUNDS) best(banked(results(days, start, calls)));
    setAt(null);
    setWho("gail");
    top.current?.scrollIntoView();
  };
  return (
    <main ref={top}>
      <div className="sticky top-0 z-20 flex min-h-12 items-center justify-between gap-3 bg-bar px-4 text-white">
        <p className="font-semibold">{over ? "Week done" : `Night ${n + 1} of ${ROUNDS}`}</p>
        <p className="tabular-nums">
          <strong>
            <Counter value={total} />
          </strong>{" "}
          {game.beat === undefined || over ? "points" : `of ${game.beat} to beat`}
        </p>
        {!over && (
          <button
            type="button"
            onClick={() => document.querySelector("#call")?.scrollIntoView()}
            className="flex min-h-11 items-center gap-1 font-semibold underline underline-offset-3"
          >
            Your call
            <ArrowDown className="size-4" aria-hidden />
          </button>
        )}
      </div>
      <div className="relative overflow-hidden">
        <Scene day={day} at={at} onPick={setWho} className="mx-auto block w-full max-w-[560px]" />
      </div>
      <div className="relative mx-auto -mt-3 flex max-w-[720px] flex-col gap-7 rounded-t-2xl bg-card px-4 pt-5 pb-10 text-text sm:mb-10 sm:rounded-2xl sm:px-7">
        {over && (
          <End
            all={all}
            week={days.slice(start + 1, start + ROUNDS + 1)}
            game={game}
            fresh={fresh}
            onAgain={onAgain}
          />
        )}
        <header>
          <p className="font-semibold text-muted">{dayName(day.date)}</p>
          {over ? (
            <h2 className="display text-3xl">{headline(day)}</h2>
          ) : (
            <h1 className="display text-4xl text-balance">{headline(day)}</h1>
          )}
          <p className="mt-1.5 text-[17px]">{standfirst(day)}</p>
        </header>
        {last && (
          <Outcome
            key={n}
            r={last}
            call={game.calls[n - 1]}
            before={days[start + n - 1]}
            day={day}
            fresh={fresh}
          />
        )}
        <Report days={days} on={start + n} at={at} onAt={setAt} who={who} onWho={setWho} />
        {!over && <Guess key={day.date} days={days} at={start + n} onCall={go} />}
      </div>
    </main>
  );
}

/** What's there before a week starts: a day's weather, and a card below it. */
function Front({ day, children }: { day: Day; children: ReactNode }) {
  return (
    <main>
      <div className="relative overflow-hidden">
        <Scene day={day} at={null} className="mx-auto block w-full max-w-[560px]" />
      </div>
      <div className="relative mx-auto -mt-3 max-w-[720px] rounded-t-2xl bg-card px-4 pt-6 pb-10 text-text sm:mb-10 sm:rounded-2xl sm:px-7">
        {children}
      </div>
    </main>
  );
}

export function GridGame() {
  const { data: days, isError, refetch } = useDays();
  const { value: game, set: setGame } = useStored(PLAYING);
  const { value: best, set: setBest } = useStored(BEST);
  // Every page is drawn without an address first, and the days aren't in by then, so this is only ever seen in a browser
  const [asked, setAsked] = useState(() =>
    typeof window === "undefined" ? null : readChallenge(window.location.search),
  );
  const answer = () => {
    setAsked(null);
    // Or it'd be asked again every time the page was opened
    window.history.replaceState(null, "", window.location.pathname);
    window.scrollTo(0, 0);
  };
  const start = useMemo(
    () => (days && game ? days.findIndex((d) => d.date === game.from) : -1),
    [days, game],
  );
  if (!days) {
    return (
      <main className="mx-auto max-w-[720px] px-4 py-16 text-center">
        <h1 className="display text-5xl">{NAME}</h1>
        <p role="status" className="mt-3">
          {isError ? "The days wouldn’t load." : "Fetching a year of weather…"}
        </p>
        {isError && (
          <Go className="mt-4" onClick={() => void refetch()}>
            Try again
          </Go>
        )}
      </main>
    );
  }
  const challenge = asked && stillHere(days, asked) ? asked : null;
  if (challenge) {
    const same = game?.from === challenge.from ? game : null;
    return (
      <Front day={days.find((d) => d.date === challenge.from)!}>
        <Offer
          challenge={challenge}
          losing={!same && !!game && start >= 0 && game.calls.length % ROUNDS > 0}
          onTake={() => {
            // Already on it, or done with it: what they've called stands
            setGame({ ...challenge, calls: same?.calls ?? [] });
            answer();
          }}
          onLeave={answer}
        >
          <How />
        </Offer>
      </Front>
    );
  }
  if (game && start >= 0) {
    return (
      <Week
        key={game.from}
        days={days}
        start={start}
        game={game}
        set={setGame}
        onAgain={() => setGame(null)}
        best={(n) => setBest(best === null ? n : Math.max(best, n))}
      />
    );
  }
  const windy = days.reduce((a, b) => (gwh(a, "wind") > gwh(b, "wind") ? a : b));
  return (
    <Front day={windy}>
      {asked && (
        <p role="status" className="mb-5 rounded-xl bg-fair-soft px-4 py-3">
          <strong>That week’s blown away.</strong> Only the past year’s kept, so the one you were
          sent is gone. Pick another and send that back.
        </p>
      )}
      <Pick
        best={best}
        onPick={(k) => {
          setGame({ from: days[pickWeek(days, k, Math.random())].date, calls: [] });
          answer();
        }}
      />
      <Explore days={days} />
      <Year days={days} />
    </Front>
  );
}
