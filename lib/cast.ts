import { hash } from "@/lib/random";
import { money, num } from "@/lib/units";

import {
  allGwh,
  average,
  batteryDay,
  clock,
  earned,
  forecastGwh,
  gwh,
  share,
  weekday,
  type Day,
} from "./day";

/* Who's in it, and what they've got to say about a real day. Everything they say is worked out from the day. */

export const CAST = {
  gail: { name: "Gail", role: "Wind" },
  ray: { name: "Ray", role: "Solar" },
  celia: { name: "Celia", role: "Battery" },
  bernie: { name: "Bernie", role: "Gas" },
} as const;
export type Cast = keyof typeof CAST;

/** GWh of wind in a day */
const GALE = 340;
const BREEZY = 220;
const LIGHT = 110;
export type Blow = "gale" | "breezy" | "light" | "calm";
export const blowOf = (wind: number): Blow =>
  wind >= GALE ? "gale" : wind >= BREEZY ? "breezy" : wind >= LIGHT ? "light" : "calm";

export const pounds = (n: number) => `${n < -0.5 ? "−" : ""}£${num(Math.abs(n))}`;
const some = <T>(d: Day, who: string, all: readonly T[]) =>
  all[hash(`${d.date}:${who}`) % all.length];

const GAIL: Record<Blow, readonly string[]> = {
  gale: [
    "I have not stopped. My scarf’s in Norway.",
    "WHEEEEEEE. Sorry. I’m told I’ve to say “strong output”.",
    "Best day of my life. Again.",
  ],
  breezy: [
    "That was a proper shift. Hair’s a mess, no regrets.",
    "A good steady blow. I could do that all week.",
    "Lovely day for it. I hummed the whole way through.",
  ],
  light: [
    "A bit stop and start. I got through a whole crossword.",
    "Not my biggest day, but I kept the kettles on.",
    "Just a wee breeze. I’m saving myself.",
  ],
  calm: [
    "Not a breath. A bird sat on me for an hour.",
    "I tried blowing on myself. It doesn’t work.",
    "Dead calm. I’ve named all the sheep.",
  ],
};

export function gailSays(d: Day) {
  const [got, all] = [earned(d, "wind"), average(d)];
  const gap = got - all;
  const why =
    gap < -1.5
      ? "When I’m going flat out there’s a lot of me about, so the price drops."
      : gap > 1.5
        ? "It was blowing when folk needed it most."
        : "I was steady all day, so that’s about right.";
  return [
    some(d, "gail", GAIL[blowOf(gwh(d, "wind"))]),
    `I earned **${pounds(got)}** for each MWh, and the day’s average was **${pounds(all)}**. ${why}`,
  ];
}

const RAY = {
  big: [
    "Did you see me? Everyone saw me.",
    "Factor thirty, minimum.",
    "I was up before everyone. You’re welcome.",
  ],
  some: [
    "In and out all day. Mostly out, to be fair to me.",
    "I did what I could round the clouds.",
    "Not bad. I’ve had worse Julys.",
  ],
  small: [
    "I popped my head round about lunchtime.",
    "It’s Britain. What did you expect?",
    "Five more minutes.",
  ],
};
export function raySays(d: Day) {
  const made = gwh(d, "solar");
  const [got, all] = [earned(d, "solar"), average(d)];
  const line =
    got < all - 1.5
      ? "Every panel in the country turns up at the same time as me, so I get paid less."
      : got > all + 1.5
        ? "Everyone wanted me at lunch, for once."
        : "Right on the average. How dull.";
  return [
    some(d, "ray", RAY[made > 60 ? "big" : made > 20 ? "some" : "small"]),
    `I generated **${num(made)} GWh** and earned **${pounds(got)}** a MWh. ${line}`,
  ];
}

export function celiaSays(d: Day) {
  const b = batteryDay(d);
  const line =
    b.made > 100
      ? some(d, "celia", [
          "I’m buying a boat.",
          "I’d like that day again, please.",
          "Naps and money. It’s all I’ve ever wanted.",
        ])
      : b.made > 40
        ? some(d, "celia", [
            "Buy low, sell high, have a biscuit.",
            "That’ll do nicely.",
            "In, out, home for tea.",
          ])
        : some(d, "celia", [
            "Barely worth getting out of bed.",
            "A flat day. I hate a flat day.",
            "I’ve had more excitement from a watch battery.",
          ]);
  return [
    line,
    `I filled up from **${clock(b.fill)}** at ${pounds(b.bought)} and emptied from **${clock(b.empty)}** at ${pounds(b.sold)}. That’s **${pounds(b.made)}** on every MWh, before what I lose on the way.`,
  ];
}

export function bernieSays(d: Day) {
  const part = share(d, "gas");
  const line =
    part > 0.4
      ? some(d, "bernie", [
          "Is it hot in here? It’s me. I’m hot.",
          "Every plant I’ve got was on. My feet are killing me.",
          "I’m too old for this.",
        ])
      : part > 0.2
        ? some(d, "bernie", [
            "Up for breakfast, off for lunch, back for tea.",
            "I filled in the gaps. Story of my life.",
            "Steady. I got a sit down about two.",
          ])
        : some(d, "bernie", [
            "Feet up. Gail’s got it.",
            "Hardly needed me. I did some gardening.",
            "I’ve been asleep since Tuesday.",
          ]);
  return [
    line,
    `I generated **${num(part * 100)}%** of the power and earned **${pounds(earned(d, "gas"))}** a MWh. I cost the most to run, so when I’m needed the price goes up to cover me.`,
  ];
}

/** What the people who run the grid had to do, and why. */
export function gridSays(d: Day) {
  const { windOff, windPaid, gasOn, gasPaid, total } = d.grid;
  const lines = [
    `The National Energy System Operator, which keeps the lights steady, ${total >= 0 ? `paid out about **${money(total * 1e6)}** to get people to do something different` : `came out **${money(-total * 1e6)}** ahead for once, as more people paid it to do less than it paid to do more`}.`,
  ];
  if (windOff >= 10) {
    lines.push(
      `Wind farms were asked to generate **${num(windOff)} GWh** less, ${windPaid >= 0 ? `for about **${money(windPaid * 1e6)}**` : `and paid about **${money(-windPaid * 1e6)}** to do it. They’d already sold that power and kept the money, so that’s some of it going back`}. That’s usually because the wires to where it’s wanted are full. It’s more wires we’re short of, not less wind.`,
    );
  } else lines.push("Hardly any wind had to be switched off, so the wires were coping.");
  if (gasOn >= 5) {
    lines.push(
      `Gas plants were asked for **${num(gasOn)} GWh** more, ${gasPaid >= 0 ? `for about **${money(gasPaid * 1e6)}**` : "and it cost nothing extra"}.`,
    );
  }
  return lines;
}

const HEADLINES: Record<Blow, readonly string[]> = {
  gale: [
    "Hold on to your bins",
    "It’s blowing a hoolie",
    "Trampoline seen heading for Fife",
    "Wind turns up, brings pals",
  ],
  breezy: [
    "Good drying weather",
    "Umbrellas not advised",
    "A fine day to be a turbine",
    "Hats at your own risk",
  ],
  light: [
    "A wee breeze, nothing to write home about",
    "Flags looking undecided",
    "Turbines on a go-slow",
    "Kites reported bored",
  ],
  calm: [
    "Not a breath out there",
    "Flags hang heads in shame",
    "Sheep hear own thoughts",
    "Loch like a mirror, turbines like statues",
  ],
};
export const headline = (d: Day) => some(d, "headline", HEADLINES[blowOf(gwh(d, "wind"))]);

export function standfirst(d: Day) {
  const top = (["wind", "gas", "nuclear", "solar"] as const).reduce((a, b) =>
    gwh(d, a) >= gwh(d, b) ? a : b,
  );
  const names = { wind: "Wind", gas: "Gas", nuclear: "Nuclear", solar: "Solar" };
  return `${names[top]} generated the most, with ${num(share(d, top) * 100)}% of ${num(allGwh(d))} GWh. Power averaged ${pounds(average(d))} a MWh.`;
}

/** Why the wind wasn't what was forecast, and why the price moved, in a line or two. */
export function why(before: Day, day: Day) {
  const wind = gwh(day, "wind");
  const [gap, off] = [forecastGwh(day) - wind, day.grid.windOff];
  const lines: string[] = [];
  if (gap > 20 && off > gap * 0.4) {
    lines.push(
      `The forecast was ${num(gap)} GWh too high, and ${num(off)} GWh of wind had been told to stop. That’s most of the story.`,
    );
  } else if (gap > 20) {
    lines.push(`The forecast was ${num(gap)} GWh too high. The wind just didn’t show up.`);
  } else if (gap < -20) {
    lines.push(`It blew ${num(-gap)} GWh harder than forecast. Gail’s insufferable.`);
  } else lines.push("The wind did about what the forecast said it would.");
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
          ? `Power went up ${by}, as it often does when everyone’s back at work on a Monday.`
          : `Power went up ${by}, and it wasn’t for want of wind. Some days are just dearer.`,
    );
  } else {
    lines.push(
      more > 25
        ? `There was more wind than the day before, and power came down ${by}.`
        : name === "Saturday" || name === "Sunday"
          ? `Power came down ${by}. It was a ${name}, and nobody needed as much.`
          : `Power came down ${by} without any more wind to thank. Some days are just cheaper.`,
    );
  }
  return lines.join(" ");
}

/** What Isla knows on the evening before, without giving it away. `lately` is the last week or so, up to today. */
export function islaSays(lately: Day[], tomorrow: Day) {
  const today = lately[lately.length - 1];
  const more = forecastGwh(tomorrow) - gwh(today, "wind");
  const over = lately.filter((d) => forecastGwh(d) > gwh(d, "wind") * 1.05).length;
  const lines = [
    `The forecast says **${num(forecastGwh(tomorrow))} GWh** of wind tomorrow. ${Math.abs(more) < 25 ? "That’s much the same as today." : `Today we got ${num(gwh(today, "wind"))}, so that’s ${more > 0 ? (more > 90 ? "a lot more" : "a bit more") : more < -90 ? "a lot less" : "a bit less"}.`}`,
  ];
  if (over >= lately.length / 2) {
    lines.push(
      `Mind you, it’s come out too high on **${over} of the last ${lately.length} days**. It doesn’t know about the turbines that get told to stop.`,
    );
  }
  lines.push(
    `Today’s power averaged **${pounds(average(today))}**. As a rule of thumb, every 10 GWh more wind takes about 1% off that, and every 10 GWh less puts it back on.`,
  );
  const day = weekday(tomorrow.date);
  if (day === "Saturday" || day === "Sunday") {
    lines.push(`It’s ${day} tomorrow. Offices are shut, so folk use less, and it’s often cheaper.`);
  }
  if (day === "Monday") {
    lines.push(
      "It’s Monday tomorrow, and everyone puts everything back on at once. It’s often dearer.",
    );
  }
  return lines;
}

/** How it is this minute: how much of their best the big solar parks are generating, 0 to 1, how much of the power's from gas, and MW from batteries */
export type NowMood = {
  at: string;
  wind: number;
  gas: number;
  blow: Blow;
  sun: number;
  gasPart: number;
  battery: number;
};
/** MW from all the batteries that means they're hard at it */
export const BUSY = 300;

/** What each of them's got to say for themselves right now. It changes each time there's something new. */
export function nowSays(who: Cast, m: NowMood): string[] {
  const one = (all: readonly string[]) => all[hash(`${m.at}:${who}`) % all.length];
  if (who === "gail") {
    const lines: Record<Blow, readonly string[]> = {
      gale: [
        "Can’t talk! Busy! WHEEEEE!",
        "You’ll have to speak up, it’s blowing a hoolie.",
        "If you see a red and yellow scarf, it’s mine.",
      ],
      breezy: [
        "Oh, hello! Lovely and blowy, isn’t it?",
        "Having a great shift. You?",
        "Put a washing out. Trust me.",
      ],
      light: [
        "Just ticking over. Ask me again later.",
        "There’s a wee breeze. I’m making the most of it.",
        "I’m pacing myself. There’s more on the way, I can feel it.",
      ],
      calm: [
        "Shh. I’m listening for a breeze.",
        "Could everybody face north and blow, please?",
        "Not a breath. I’m doing my stretches.",
      ],
    };
    return [
      one(lines[m.blow]),
      `I’m generating **${num(m.wind, 1)} GW** this minute${m.wind > m.gas ? `, and Bernie’s on **${num(m.gas, 1)} GW**. Not that I’m counting` : ""}.`,
    ];
  }
  if (who === "ray") {
    if (m.sun <= 0.005) {
      return [
        one([
          "Do you know what time it is?",
          "I’m in my bed. Come back when it’s light.",
          "Zzzz. Five more hours.",
        ]),
        "It’s dark, so I’m off. I don’t do nights.",
      ];
    }
    return [
      one(
        m.sun > 0.45
          ? ["Shades on, everybody.", "I’m having a moment.", "Is it me, or is it hot? It’s me."]
          : ["I’m up, I’m up.", "I’m doing what I can round these clouds.", "It’s a start."],
      ),
      `The big solar parks are at about **${num(m.sun * 100)}%** of their best. What’s on your roof isn’t in that.`,
    ];
  }
  if (who === "celia") {
    if (m.battery > BUSY) {
      return [
        one([
          "Now’s the time. Everybody wants me.",
          "Selling! Selling! Mind out the way.",
          "This is what the naps were for.",
        ]),
        `The big batteries are putting out about **${num(m.battery)} MW** between them.`,
      ];
    }
    return [
      one([
        "Not yet. Wait for it.",
        "I’m resting. It’s a business strategy.",
        "Wake me when the price goes up.",
      ]),
      "Not much is coming out of the batteries this minute. They’re waiting for a better price.",
    ];
  }
  const busy =
    m.gasPart > 0.4
      ? ["Can’t stop. Everything’s on.", "My feet. My poor feet."]
      : m.gasPart > 0.15
        ? ["Just filling in the gaps.", "Somebody’s got to put the kettles on."]
        : ["Feet up. Gail’s got it.", "I’ve just sat down."];
  return [
    one(busy),
    `I’m generating **${num(m.gas, 1)} GW**, which is **${num(m.gasPart * 100)}%** of all the power right now.`,
  ];
}
