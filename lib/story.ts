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
        ? "Light wind"
        : "Hardly any wind";

/** What's known of a day, which can be as far as it's got. */
type Sofar = Omit<Day, "forecast">;

/** What sort of day it was, next to the days around it. */
export function headline(d: Pick<Day, "price" | "made" | "gave">, usual: number) {
  const part = average(d) / usual;
  const price =
    part < 0.8
      ? "cheaper than usual"
      : part > 1.2
        ? "more expensive than usual"
        : "about the usual price";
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
      ? `${over} the National Energy System Operator (NESO) paid wind farms, power plants and batteries about **${money(total * 1e6)}** through the balancing mechanism to change their plans.`
      : `${over} the National Energy System Operator (NESO) made **${money(-total * 1e6)}** from balancing, because sites paid it more to turn down than it paid others to turn up.`,
  ];
  if (windOff >= 10) {
    lines.push(
      `Wind farms were turned down by **${energy(windOff)}**, and ${windPaid >= 0 ? `were paid about **${money(windPaid * 1e6)}**` : `paid back about **${money(-windPaid * 1e6)}** of what they’d sold that power for`}. That was ${num((100 * windOff) / (windOff + wind))}% of what they could have generated. The usual reason is that the power lines are full.`,
    );
  } else lines.push("Hardly any wind was turned down.");
  if (gasOn >= 5) {
    lines.push(
      `Gas plants were turned up by **${energy(gasOn)}**, ${gasPaid >= 0 ? `at a cost of about **${money(gasPaid * 1e6)}**` : "at no extra cost"}.`,
    );
  }
  const others = total - windPaid - gasPaid;
  // Or the two of them would come to more than the whole lot, and it'd look like a mistake
  if (total >= 0 && others < -0.05) {
    lines.push(
      `All the other sites together paid NESO about **${money(-others * 1e6)}**, because turning down saves them fuel.`,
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
      `The forecast was ${num(gap)} GWh too high, ${off > gap * 0.75 ? "mostly" : "partly"} because ${num(off)} GWh of wind was turned down.`,
    );
  } else if (gap > 20) lines.push(`The forecast was ${num(gap)} GWh too high.`);
  else if (gap < -20) lines.push(`There was ${num(-gap)} GWh more wind than forecast.`);
  else lines.push("The wind forecast was about right.");
  const [up, more, name] = [
    average(day) - average(before),
    wind - gwh(before, "wind"),
    weekday(day.date),
  ];
  const by = pounds(Math.abs(up));
  if (Math.abs(up) < 6) lines.push("The price was about the same as the day before.");
  else if (up > 0) {
    lines.push(
      more < -25
        ? `There was less wind than the day before, so more gas was needed and the price rose by ${by}.`
        : name === "Monday"
          ? `The price rose by ${by}, which is common on a Monday as demand picks up after the weekend.`
          : `The price rose by ${by}, and it wasn’t because of less wind.`,
    );
  } else {
    lines.push(
      more > 25
        ? `There was more wind than the day before, and the price fell by ${by}.`
        : name === "Saturday" || name === "Sunday"
          ? `The price fell by ${by}. Demand is usually lower on a ${name}.`
          : `The price fell by ${by}, and it wasn’t because of more wind.`,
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
  const than = `${weekday(last.date)}’s ${num(had)} GWh`;
  const over = lately.filter((d) => forecastGwh(d) > gwh(d, "wind") * 1.05).length;
  const lines = [
    `**${num(wind)} GWh** of wind is forecast, ${Math.abs(more) < 25 ? `much the same as ${than}` : `${Math.abs(more) > had / 4 ? "a lot" : "a bit"} ${more > 0 ? "more" : "less"} than ${than}`}. Britain has been using about ${num(Math.round(mean(lately.map(usedGwh)) / 10) * 10)} GWh of power a day.`,
  ];
  if (over >= lately.length / 2) {
    lines.push(
      `The forecast was too high on **${over === lately.length ? "each" : over} of the last ${lately.length} days**. It doesn’t allow for wind farms being turned down.`,
    );
  }
  const day = weekday(next.date);
  if (day === "Saturday" || day === "Sunday") {
    lines.push(`It’s a **${day}**, and prices are often lower at the weekend.`);
  }
  if (day === "Monday") {
    lines.push("It’s a **Monday**, and prices are often higher than at the weekend.");
  }
  return lines;
}
