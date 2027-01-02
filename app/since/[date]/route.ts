import { daysAfter, londonNow } from "@/lib/daily";
import { fetchOver, unitListings } from "@/lib/elexon";
import type { Listed, Since } from "@/lib/station";
import stations from "@/public/days/units.json";

/*
 * The days that have finished since the last one the site was built with, from Elexon. There's usually only
 * yesterday, and only until the morning's build. Any more than a week of them and something's the matter.
 */
const MOST = 7;

export const maxDuration = 60;

export async function GET(_: Request, { params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  const { date: today } = londonNow(new Date());
  const missing = Array.from({ length: MOST + 1 }, (_, n) => n).find(
    (n) => daysAfter(today, -1 - n) === date,
  );
  if (missing === undefined) {
    return new Response(null, { status: 404, headers: { "Cache-Control": "public, s-maxage=60" } });
  }
  const since: Since = { days: [], stations: [] };
  try {
    const { fuels } = missing ? await unitListings(stations as Listed[]) : { fuels: new Map() };
    for (let n = 1; n <= missing; n++) {
      // A gap in yesterday may only be late. By the day after, it isn't coming
      const { day, station } = await fetchOver(
        daysAfter(date, n),
        stations as Listed[],
        fuels,
        n === missing,
      );
      since.days.push(day);
      since.stations.push(station);
    }
  } catch (error) {
    // They have to run on from one to the next, so it stops at the first that isn't in
    console.error("Couldn’t get all the days since", date, error);
  }
  const done = since.days.length === missing;
  return Response.json(since, {
    headers: {
      "Cache-Control": `public, max-age=60, s-maxage=${done ? 1800 : 300}, stale-while-revalidate=300`,
    },
  });
}
