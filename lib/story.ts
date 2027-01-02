import {
  allGwh,
  average,
  averageOver,
  forecastGwh,
  gwh,
  mean,
  usedGwh,
  weekday,
  type Day,
  type Forecast,
  type Made,
} from "./day";
import { energy, money, num, pounds } from "./units";

/* What a real day was like, in words. All of it's worked out from the day. */

/** GWh of wind in a day */
const WINDY = 300;
const BREEZY = 200;
const LIGHT = 110;
const windWord = (wind: number) =>
  wind >= WINDY
    ? "Very windy"
    : wind >= BREEZY
      ? "Windy"
      : wind >= LIGHT
        ? "A light wind"
        : "Hardly any wind";

/** What's known of a day, which can be as far as it's got. */
type Sofar = Omit<Day, "forecast">;

/** What sort of day it was, next to the days around it. */
export function headline(d: Pick<Day, "price" | "made" | "gave">, usual: number) {
  const part = average(d) / usual;
  const price =
    part < 0.8 ? "cheaper than usual" : part > 1.2 ? "dearer than usual" : "about the usual price";
  // As if it kept on like that, for a day that's not over
  return `${windWord((gwh(d, "wind") * 48) / d.price.length)}, and ${price}`;
}

const TOPS = { wind: "Wind", gas: "Gas", nuclear: "Nuclear", solar: "Solar" } as const;
/** What generated the most over some days, and what power cost. */
export function standfirst(days: Pick<Day, "price" | "made" | "gave">[]) {
  const from = (m: Made) => days.reduce((n, d) => n + gwh(d, m), 0);
  const all = days.reduce((n, d) => n + allGwh(d), 0);
  const top = (Object.keys(TOPS) as (keyof typeof TOPS)[]).reduce((a, b) =>
    from(a) >= from(b) ? a : b,
  );
  return `${TOPS[top]} generated the most, with ${num((from(top) / all) * 100)}% of ${energy(all)}. Power averaged ${pounds(averageOver(days))} a MWh.`;
}

/** What the people who run the grid had to do over some days, and why. */
export function gridSays(days: Pick<Sofar, "grid" | "made" | "gave">[], over: string) {
  const all = (of: (d: (typeof days)[number]) => number) => days.reduce((n, d) => n + of(d), 0);
  const [total, windOff, windPaid, gasOn, gasPaid] = (
    ["total", "windOff", "windPaid", "gasOn", "gasPaid"] as const
  ).map((k) => all((d) => d.grid[k]));
  const wind = all((d) => gwh(d, "wind"));
  const lines = [
    total >= 0
      ? `${over} the National Energy System Operator paid out about **${money(total * 1e6)}** through the balancing mechanism, to get power stations to change what they’d planned.`
      : `${over} the National Energy System Operator came out **${money(-total * 1e6)}** ahead, as stations paid it more to generate less than it paid others to generate more.`,
  ];
  if (windOff >= 10) {
    lines.push(
      `Wind farms were told to generate **${energy(windOff)}** less, ${windPaid >= 0 ? `for about **${money(windPaid * 1e6)}**` : `and paid about **${money(-windPaid * 1e6)}** back, out of what they’d already sold that power for`}. That’s ${num((100 * windOff) / (windOff + wind))}% of what they could have generated, and it’s usually because the wires to where it’s wanted are full.`,
    );
  } else lines.push("Hardly any wind had to be switched off.");
  if (gasOn >= 5) {
    lines.push(
      `Gas plants were asked for **${energy(gasOn)}** more, ${gasPaid >= 0 ? `for about **${money(gasPaid * 1e6)}**` : "and it cost nothing extra"}.`,
    );
  }
  const others = total - windPaid - gasPaid;
  // Or the two of them would come to more than the whole lot, and it'd look like a mistake
  if (total >= 0 && others < -0.05) {
    lines.push(
      `Between them, everybody else paid in about **${money(-others * 1e6)}**, as it saves them fuel to generate less.`,
    );
  }
  return lines;
}

/** Why the wind wasn't what was forecast, and why the price moved, in a line or two. */
export function why(before: Day, day: Day) {
  const wind = gwh(day, "wind");
  const [gap, off] = [forecastGwh(day) - wind, day.grid.windOff];
  const lines: string[] = [];
  if (gap > 20 && off > gap * 0.4) {
    lines.push(
      `The forecast was ${num(gap)} GWh too high, ${off > gap * 0.75 ? "mostly" : "partly"} because ${num(off)} GWh of wind was told to stop.`,
    );
  } else if (gap > 20) lines.push(`The forecast was ${num(gap)} GWh too high.`);
  else if (gap < -20) lines.push(`It blew ${num(-gap)} GWh harder than forecast.`);
  else lines.push("The wind did about what the forecast said it would.");
  const [up, more, name] = [
    average(day) - average(before),
    wind - gwh(before, "wind"),
    weekday(day.date),
  ];
  const by = pounds(Math.abs(up));
  if (Math.abs(up) < 6) lines.push("The price hardly moved from the day before.");
  else if (up > 0) {
    lines.push(
      more < -25
        ? `There was less wind than the day before, so gas filled in, and power went up ${by}.`
        : name === "Monday"
          ? `Power went up ${by}, as it often does on a Monday when everyone’s back at work.`
          : `Power went up ${by}, without less wind to explain it.`,
    );
  } else {
    lines.push(
      more > 25
        ? `There was more wind than the day before, and power came down ${by}.`
        : name === "Saturday" || name === "Sunday"
          ? `Power came down ${by}. It was a ${name}, when less gets used.`
          : `Power came down ${by}, without more wind to explain it.`,
    );
  }
  return lines.join(" ");
}

/** What there is to go on for a day that's still to come. `lately` is the last week or so of whole days. */
export function clues(lately: Day[], next: Pick<Forecast, "date" | "forecast">) {
  const last = lately[lately.length - 1];
  const wind = forecastGwh(next);
  const had = gwh(last, "wind");
  const more = wind - had;
  const than = `${weekday(last.date)}’s ${num(had)}`;
  const over = lately.filter((d) => forecastGwh(d) > gwh(d, "wind") * 1.05).length;
  const lines = [
    `**${num(wind)} GWh** of wind is forecast, ${Math.abs(more) < 25 ? `much the same as ${than}` : `${Math.abs(more) > had / 4 ? "a lot" : "a bit"} ${more > 0 ? "more" : "less"} than ${than}`}. All of Britain’s been using about ${num(Math.round(mean(lately.map(usedGwh)) / 10) * 10)} GWh a day.`,
  ];
  if (over >= lately.length / 2) {
    lines.push(
      `The forecast was too high on **${over} of the last ${lately.length} days**. It doesn’t know which turbines will be told to stop.`,
    );
  }
  const day = weekday(next.date);
  if (day === "Saturday" || day === "Sunday") {
    lines.push(`It’s a **${day}**, when offices are shut and power’s often cheaper.`);
  }
  if (day === "Monday") lines.push("It’s a **Monday**, which is often dearer than the weekend.");
  return lines;
}
