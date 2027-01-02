/**
 * Says which of Elexon's units aren't on the map, as the words of a GitHub issue, or says nothing if there are
 * none that haven't been brought up before:
 *
 *   npm run -s units:new -- raised.md > issue.md
 *
 * raised.md is what the earlier issues said, if there are any. It only reads the database, with DATABASE_URL.
 */
import { readFileSync } from "node:fs";

import postgres from "postgres";

import { daysAfter, londonNow } from "@/lib/daily";
import { fetchUnlisted, WORTH_IT, type Unlisted } from "@/lib/elexon";
import type { Listed } from "@/lib/station";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("This reads which units are on the map, so it needs DATABASE_URL.");
  process.exit(1);
}
const [before] = process.argv.slice(2);
const raised = before ? readFileSync(before, "utf8") : "";
const code = (unit: string) => `\`${unit}\``;
/** Somebody else wrote these, and in an issue an @ or a | would do something. */
const plain = (text: string) => text.replaceAll(/[^\p{L}\p{N}_.,&()'/+-]+/gu, " ").trim() || "–";

const line = (u: Unlisted) =>
  [
    "",
    code(u.unit),
    plain(u.name),
    plain(u.company),
    plain(u.fuel),
    Math.round(u.allowed),
    Math.round(u.able),
    u.sites.join(" or ") || "–",
    "",
  ]
    .join(" | ")
    .trim();

const sql = postgres(url, {
  ssl: url.includes("localhost") ? false : "require",
  max: 1,
  prepare: false,
  connect_timeout: 30,
});
try {
  const stations = await sql<
    (Listed & { name: string })[]
  >`select id, name, kind, units from gridgame.stations order by id`;
  const all = await fetchUnlisted(daysAfter(londonNow(new Date()).date, -1), stations);
  const fresh = all.filter((u) => !raised.includes(code(u.unit)));
  if (fresh.length) {
    console.log(`Elexon has these units and the map doesn't. Each one could give ${WORTH_IT} MW or more yesterday, or looks to be part of a site that's already on there.

| Unit | Elexon's name for it | Company | Fuel | Allowed, MW | Could give yesterday, MW | Looks to be part of |
| --- | --- | --- | --- | ---: | ---: | --- |
${fresh.map(line).join("\n")}

To put one on the map, add it to \`sql/sites.sql\`, or add the unit there to the site it's part of, and say where its name and place came from. Run that on the database, then run the Daily days job, which gets its past year too.

Close this when they've all been looked at. Each unit's only brought up once.`);
  }
} catch (error) {
  // Only the message, never the error itself, which can carry the connection string
  console.error(`Couldn't look for new units: ${(error as Error).message}`);
  process.exitCode = 1;
} finally {
  await sql.end();
}
