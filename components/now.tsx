"use client";

import { useEffect, useState } from "react";

import { Bubble, WhoTo } from "@/components/bubble";
import { usePlaying } from "@/components/charts";
import { StationMap, useStations } from "@/components/map";
import { LiveScene } from "@/components/scene";
import { Quiet } from "@/components/ui";
import { blowOf, nowSays, pounds, type Cast, type NowMood } from "@/lib/cast";
import { type Day } from "@/lib/day";
import type { Live, Station, StationKind } from "@/lib/station";
import { num } from "@/lib/units";

const EVERY = 5 * 60_000;
const TIME = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
});

/** Today so far, which keeps itself up to date for as long as it's being looked at. */
export function Now({ days }: { days: Day[] }) {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    let gone = false;
    const ask = () => {
      if (document.hidden) return;
      fetch("/now")
        .then((r) =>
          r.ok ? (r.json() as Promise<Live>) : Promise.reject(new Error(String(r.status))),
        )
        .then(
          (got) => {
            if (gone) return;
            setLive(got);
            setFailed(false);
          },
          () => !gone && setFailed(true),
        );
    };
    ask();
    const again = setInterval(ask, EVERY);
    return () => {
      gone = true;
      clearInterval(again);
    };
  }, [tries]);
  if (live) return <Today days={days} live={live} stale={failed} />;
  return (
    <div
      role="status"
      className="grid min-h-[60vw] place-items-center gap-3 rounded-xl bg-soft px-4 py-3 text-center sm:min-h-[400px]"
    >
      {failed ? (
        <div>
          <p className="font-bold">Elexon’s not picking up</p>
          <p>Give it a minute and try again. The days that have been are all still here.</p>
          <Quiet className="mt-3" onClick={() => (setFailed(false), setTries(tries + 1))}>
            Try again
          </Quiet>
        </div>
      ) : (
        <p>Ringing round every power station…</p>
      )}
    </div>
  );
}

/** How they're all getting on, from what their stations are up to this minute. */
function moodOf(live: Live, stations: Station[]): NowMood {
  const now = (kind: StationKind, of: (s: Station) => number) =>
    stations.reduce((n, s) => (s.kind === kind ? n + of(s) : n), 0);
  const generating = (s: Station) => live.all[s.id]?.mw?.at(-1) ?? 0;
  return {
    at: live.at,
    wind: live.wind,
    gas: live.gas,
    blow: blowOf(live.wind * 24),
    sun: Math.min(
      1,
      now("solar", generating) /
        Math.max(
          1,
          now("solar", (s) => s.most),
        ),
    ),
    gasPart: live.gas / Math.max(1, live.total),
    battery: now("battery", generating),
  };
}

function Today({ days, live, stale }: { days: Day[]; live: Live; stale: boolean }) {
  const last = live.price.length - 1;
  // Nothing's been picked until it has, so it stays on now as the day moves on
  const [at, setAt] = useState<number | null | "now">("now");
  const play = usePlaying(live.price.length, at === "now" ? last : at, (to) =>
    setAt(to === last ? "now" : to),
  );
  const stations = useStations();
  const [who, setWho] = useState<Cast>("gail");
  const mood = stations && moodOf(live, stations);
  return (
    <>
      {mood && (
        <>
          <div className="overflow-hidden rounded-2xl">
            <LiveScene mood={mood} onPick={setWho} className="mx-auto block w-full max-w-[560px]" />
          </div>
          <WhoTo who={who} onWho={setWho} />
          <div aria-live="polite">
            <Bubble says={nowSays(who, mood)} />
          </div>
        </>
      )}
      <p className="font-semibold" role="status">
        At {TIME.format(new Date(live.at)).replace(" ", "")}: {num(live.wind, 1)} GW of wind,{" "}
        {num(live.gas, 1)} GW of gas, and {pounds(live.price[last])} a MWh.
        {stale && " That’s the last we heard."}
      </p>
      <StationMap days={days} day={live} live={live} play={play} />
    </>
  );
}
