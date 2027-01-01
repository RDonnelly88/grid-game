import type { CSSProperties } from "react";

import { Ron } from "@/components/people";
import { BUSY, blowOf, type Blow, type Cast, type NowMood } from "@/lib/cast";
import { cn } from "@/lib/cn";
import { batteryDay, gwh, share, type Day } from "@/lib/day";

const INK = "#0b2f35";

type Mood = "asleep" | "fine" | "thrilled" | "worn";

/** Two eyes and a mouth, about (0, 0). */
function Face({ mood, s = 1 }: { mood: Mood; s?: number }) {
  return (
    <g
      transform={`scale(${s})`}
      fill="none"
      stroke={INK}
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="-11" cy="4" r="3.4" fill="#ff8f6b" stroke="none" opacity="0.6" />
      <circle cx="11" cy="4" r="3.4" fill="#ff8f6b" stroke="none" opacity="0.6" />
      {mood === "asleep" ? (
        <>
          <path d="M-9 -3q2.500 2.500 5 0M4 -3q2.500 2.500 5 0" />
          <ellipse cx="0" cy="7" rx="2.200" ry="2.800" fill={INK} stroke="none" />
        </>
      ) : mood === "worn" ? (
        <>
          <path d="M-9 -5l4 2l-4 2M9 -5l-4 2l4 2" />
          <path d="M-6 8q2 -3 4 0t4 0t4 0" />
        </>
      ) : (
        <>
          <ellipse cx="-6" cy="-3" rx="2.200" ry="3" fill={INK} stroke="none" />
          <ellipse cx="6" cy="-3" rx="2.200" ry="3" fill={INK} stroke="none" />
          <circle cx="-5.300" cy="-4" r="0.800" fill="#ffffff" stroke="none" />
          <circle cx="6.700" cy="-4" r="0.800" fill="#ffffff" stroke="none" />
          {mood === "thrilled" ? (
            <path d="M-6.500 4q6.500 1.500 13 0q-1 8 -6.500 8t-6.500 -8Z" fill="#a8321f" />
          ) : (
            <path d="M-5 5q5 4.500 10 0" />
          )}
        </>
      )}
    </g>
  );
}

const Zed = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <g fill="none" stroke="#ffffff" strokeLinejoin="round" strokeLinecap="round" className="hop">
      <path d="M0 0h8l-8 9h8" strokeWidth="2.600" />
      <path d="M13 -11h6l-6 7h6" strokeWidth="2.200" />
    </g>
  </g>
);

const blade = "M-3.500 0C-9 -20 -6 -56 0 -92C5 -56 6 -20 3.500 0Z";
const Blades = ({ spin }: { spin: string }) => (
  <g className="blades" style={{ "--spin": spin } as CSSProperties}>
    <circle r="92" fill="none" />
    {[20, 140, 260].map((a) => (
      <path
        key={a}
        d={blade}
        fill="#ffffff"
        stroke="#b9d2d3"
        strokeWidth="1.500"
        transform={`rotate(${a})`}
      />
    ))}
  </g>
);

/** One of the others, further off. */
const Far = ({ x, y, s, spin }: { x: number; y: number; s: number; spin: string }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}>
    <path d="M-5 0L-3 -150H3L5 0Z" fill="#f3f8f7" />
    <g transform="translate(0 -150)">
      <Blades spin={spin} />
      <circle r="6" fill="#dfeceb" />
    </g>
  </g>
);

const SCARF = ["#e3202c", "#ffcb2e", "#e3202c", "#ffcb2e", "#e3202c"];
function Gail({ blow, spin }: { blow: Blow; spin: string }) {
  const out = { gale: -8, breezy: 14, light: 48, calm: 78 }[blow];
  return (
    <g transform="translate(150 300)">
      <ellipse rx="44" ry="10" fill={INK} opacity="0.18" />
      {/* Wellies */}
      <path d="M-20 -14h15v14h-22q-2 -8 7 -9ZM5 -14h15v5q9 1 7 9h-22Z" fill="#e3202c" />
      <path d="M-20 -14h15v3h-15ZM5 -14h15v3h-15Z" fill="#ffcb2e" />
      <path d="M-15 -12L-8 -172H8L15 -12Q0 -6 -15 -12Z" fill="#ffffff" />
      <path d="M2 -9L2 -172H8L15 -12Q9 -9.500 2 -9Z" fill="#cfe1e0" />
      <g transform="translate(0 -176)">
        <Blades spin={spin} />
      </g>
      {/* The scarf's in front of the tower and behind her chin */}
      <g transform="translate(6 -148)">
        <g transform={`rotate(${out})`}>
          <g
            className={blow === "calm" ? undefined : "flap"}
            style={{ "--flap": blow === "gale" ? "0.35s" : "0.9s" } as CSSProperties}
          >
            {SCARF.map((c, i) => (
              // oxlint-disable-next-line react/no-array-index-key
              <path
                key={i}
                d={`M${i * 13} ${-6 + (i % 2) * 2}q6.500 ${i % 2 ? -4 : 4} 13.500 0v12q-6.500 ${i % 2 ? -4 : 4} -13.500 0Z`}
                fill={c}
              />
            ))}
          </g>
        </g>
      </g>
      <path d="M-15 -157q15 9 30 0v11q-15 9 -30 0Z" fill="#e3202c" />
      <path d="M-5 -153q5 1.400 10 0v11q-5 1.400 -10 0Z" fill="#ffcb2e" />
      <circle cy="-176" r="25" fill="#ffffff" stroke="#b9d2d3" strokeWidth="2" />
      <g transform="translate(0 -176)">
        <Face mood={blow === "calm" ? "asleep" : blow === "gale" ? "thrilled" : "fine"} />
      </g>
      {blow === "calm" && <Zed x={28} y={-206} />}
    </g>
  );
}

const Cloud = ({
  x,
  y,
  s = 1,
  fill = "#ffffff",
}: {
  x: number;
  y: number;
  s?: number;
  fill?: string;
}) => (
  <path
    transform={`translate(${x} ${y}) scale(${s})`}
    d="M-44 14a15 15 0 0 1 4 -29a21 21 0 0 1 39 -8a17 17 0 0 1 29 9a14 14 0 0 1 10 28Z"
    fill={fill}
  />
);

/** `up` is how far up the sky, 0 to 1. */
function Ray({ up, big }: { up: number; big: "big" | "some" | "small" }) {
  return (
    <g transform={`translate(372 ${152 - up * 88})`}>
      <g className="blades" style={{ "--spin": "40s" } as CSSProperties}>
        <circle r="54" fill="none" />
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d="M-5 -39L0 -53L5 -39Z" fill="#ffb21e" transform={`rotate(${i * 36})`} />
        ))}
      </g>
      <circle r="34" fill="#ffcb2e" />
      <path d="M0 -34A34 34 0 0 1 0 34Q22 12 0 -34Z" fill="#ffb21e" opacity="0.5" />
      <g transform="translate(0 -1)">
        <Face mood={big === "small" ? "asleep" : big === "big" ? "thrilled" : "fine"} s={1.15} />
      </g>
      {big === "big" && <path d="M-17 -10H17L15 -1Q9 5 3 -1L0 -6L-3 -1Q-9 5 -15 -1Z" fill={INK} />}
      {big !== "big" && (
        <Cloud
          x={big === "small" ? 2 : 26}
          y={big === "small" ? 40 : 30}
          s={big === "small" ? 1.1 : 0.8}
        />
      )}
      {big === "small" && <Zed x={32} y={-34} />}
    </g>
  );
}

/** `full` is how full, 0 to 1. */
function Celia({ full, mood }: { full: number; mood: Mood }) {
  return (
    <g transform="translate(262 304)">
      <ellipse rx="38" ry="8" fill={INK} opacity="0.18" />
      <path d="M-19 -6v8M19 -6v8" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M-13 -96h26v10h-26Z" fill="#dfeceb" />
      <rect x="-31" y="-88" width="62" height="86" rx="11" fill="#7c5bd6" />
      <path d="M12 -88H20Q31 -88 31 -77V-13Q31 -2 20 -2H12Z" fill="#6446bb" />
      <g transform="translate(0 -62)">
        <rect x="-21" y="-14" width="42" height="28" rx="12" fill="#efe9ff" />
        <Face mood={mood} s={0.88} />
      </g>
      <rect x="-21" y="-38" width="42" height="26" rx="6" fill={INK} />
      {[0, 1, 2, 3].map((i) => (
        <rect
          key={i}
          x={-17 + i * 9}
          y="-34"
          width="6.500"
          height="18"
          rx="2"
          fill={full * 4 > i + 0.05 ? "#7fe3a6" : "#24454c"}
        />
      ))}
    </g>
  );
}

function Bernie({ part }: { part: number }) {
  const on = part > 0.08;
  return (
    <g transform="translate(400 306)">
      <ellipse cx="0" cy="0" rx="62" ry="9" fill={INK} opacity="0.18" />
      {on &&
        [0, 1, 2].map((i) => (
          <g key={i}>
            <g transform="translate(-24 -112)">
              <circle
                className="puff"
                r="10"
                fill="#ffffff"
                opacity="0"
                style={{ animationDelay: `${-i * 1.6}s` }}
              />
            </g>
            {part > 0.25 && (
              <g transform="translate(14 -104)">
                <circle
                  className="puff"
                  r="10"
                  fill="#ffffff"
                  opacity="0"
                  style={{ animationDelay: `${-i * 1.6 - 0.8}s` }}
                />
              </g>
            )}
          </g>
        ))}
      <path d="M-33 -50L-30 -108H-18L-15 -50ZM5 -50L8 -100H20L23 -50Z" fill="#f4f1e4" />
      <path d="M-31 -90L-30 -108H-18L-17 -90ZM7 -84L8 -100H20L21 -84Z" fill="#ff5a36" />
      <rect x="-50" y="-62" width="100" height="62" rx="6" fill="#ffb84d" />
      <path d="M30 -62H44Q50 -62 50 -56V-6Q50 0 44 0H30Z" fill="#ec9a2a" />
      <path d="M-50 -56Q-50 -62 -44 -62H44Q50 -62 50 -56V-50H-50Z" fill="#c77a17" />
      <g transform="translate(-8 -27)">
        <Face mood={!on ? "asleep" : part > 0.4 ? "worn" : "fine"} s={1.2} />
      </g>
      {part > 0.4 && <path d="M22 -44q6 8 0 11q-6 -3 0 -11Z" fill="#8fd3e6" className="hop" />}
      {!on && <Zed x={26} y={-76} />}
    </g>
  );
}

const STARS = Array.from({ length: 46 }, (_, i) => ({
  x: ((i * 397) % 1900) - 710,
  y: ((i * 53) % 140) - 20,
  r: 0.8 + (i % 3) * 0.5,
}));
const Thistle = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y}) scale(1.250)`}>
    <path
      d="M0 0V-15M0 -4L-7 -10M0 -5L7 -11"
      stroke="#2f7a58"
      strokeWidth="2"
      strokeLinecap="round"
      fill="none"
    />
    <path d="M-5 -20L-6 -27L-2.500 -24L0 -29L2.500 -24L6 -27L5 -20Z" fill="#9b5fc0" />
    <ellipse cy="-18" rx="4.800" ry="4.200" fill="#3f8f69" />
  </g>
);
const Sheep = ({ x, y, tumbling }: { x: number; y: number; tumbling: boolean }) => (
  <g transform={`translate(${x} ${tumbling ? y - 14 : y})`}>
    <g className={tumbling ? "hop" : undefined}>
      <g transform={tumbling ? "rotate(-38)" : undefined}>
        <path d="M-5 -3V3M5 -3V3" stroke="#2b2b2b" strokeWidth="2" />
        <ellipse cy="-6" rx="10" ry="6.500" fill="#ffffff" />
        <ellipse cx="10" cy="-8" rx="4" ry="3.400" fill="#2b2b2b" />
      </g>
    </g>
  </g>
);
const Gust = ({ y, x, delay }: { x: number; y: number; delay: number }) => (
  <path
    className="gust"
    style={{ animationDelay: `${delay}s` }}
    d={`M${x} ${y}h70q16 0 16 -11t-13 -9q-8 1 -7 8`}
    fill="none"
    stroke="#ffffff"
    strokeWidth="3"
    strokeLinecap="round"
  />
);

/** A colour part of the way from one to another. */
function mix(a: string, b: string, t: number) {
  const [x, y] = [a, b].map((h) => Number.parseInt(h.slice(1), 16));
  return `#${[16, 8, 0]
    .map((by) =>
      Math.round(((x >> by) & 255) + (((y >> by) & 255) - ((x >> by) & 255)) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

const SPIN: Record<Blow, string> = { gale: "1.4s", breezy: "3s", light: "7s", calm: "40s" };

/** GWh the sun'd generate in a day like this, how light it is and how much of the power's gas, from 0 to 1, and how full Celia is */
type Sky = { blow: Blow; sun: number; light: number; gas: number; full: number; celia: Mood };
type Drawn = { onPick?: (who: Cast) => void; className?: string };

/** Everyone out in the weather, on the day as a whole or at one half hour of it. */
export function Scene({ day, at, ...rest }: Drawn & { day: Day; at: number | null }) {
  const { made } = day;
  const whole = at === null;
  const total = whole
    ? 1
    : (["wind", "solar", "nuclear", "other", "gas", "abroad"] as const).reduce(
        (n, m) => n + Math.max(0, made[m][at]),
        0,
      );
  const b = batteryDay(day);
  const sky: Sky = {
    // A half hour's wind counts as though it blew like that all day
    blow: blowOf(whole ? gwh(day, "wind") : made.wind[at] * 24),
    sun: whole ? gwh(day, "solar") : made.solar[at] * 6,
    light: whole ? 1 : Math.sqrt(made.solar[at] / Math.max(...made.solar, 0.1)),
    gas: whole ? share(day, "gas") : made.gas[at] / total,
    full: whole
      ? 1
      : at < b.fill
        ? 0
        : at < b.fill + 4
          ? (at - b.fill + 1) / 4
          : at < b.empty
            ? 1
            : Math.max(0, 1 - (at - b.empty + 1) / 4),
    celia: b.made > 100 ? "thrilled" : b.made > 40 ? "fine" : "asleep",
  };
  return <Outdoors sky={sky} {...rest} />;
}

/** Everyone as they are this minute. */
export function LiveScene({ mood, ...rest }: Drawn & { mood: NowMood }) {
  return (
    <Outdoors
      sky={{
        blow: mood.blow,
        sun: mood.sun * 90,
        light: Math.sqrt(mood.sun),
        gas: mood.gasPart,
        full: mood.battery > BUSY ? 0.5 : 1,
        celia: mood.battery > BUSY ? "thrilled" : "asleep",
      }}
      {...rest}
    />
  );
}

function Outdoors({ sky: now, onPick, className }: Drawn & { sky: Sky }) {
  const { blow, sun, gas: part, full } = now;
  const spin = SPIN[blow];
  const day1 = Math.min(1, now.light * 1.5);
  const grey = blow === "gale" ? 0.35 : 0;
  const sky = mix("#122a4a", mix("#6fc7dc", "#8fb3bd", grey), day1);
  const low = mix("#2c4a6e", mix("#d8f1ee", "#dfe8e4", grey), day1);
  const near = mix("#234f4d", "#6db795", 0.25 + day1 * 0.75);
  const far = mix("#1f4550", "#93cfb4", 0.2 + day1 * 0.8);
  const hit = (who: Cast, x: number, y: number, w: number, h: number) =>
    onPick && (
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        fill="transparent"
        className="cursor-pointer"
        onClick={() => onPick(who)}
      />
    );
  return (
    <svg viewBox="0 0 480 336" aria-hidden className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
      </defs>
      <rect x="-900" y="-40" width="2280" height="300" fill="url(#sky)" />
      {day1 < 0.35 &&
        STARS.map((s) => (
          <circle key={s.x} cx={s.x} cy={s.y} r={s.r} fill="#ffffff" opacity={0.85 - day1 * 2} />
        ))}
      {day1 > 0.05 ? (
        <Ray up={day1} big={sun > 60 ? "big" : sun > 20 ? "some" : "small"} />
      ) : (
        <path d="M392 44a27 27 0 1 0 14 44a22 22 0 0 1 -14 -44Z" fill="#fff3c9" />
      )}
      <g
        opacity={0.35 + day1 * 0.6}
        className={blow === "calm" ? undefined : "drift"}
        style={{ "--drift": blow === "gale" ? "5s" : "14s" } as CSSProperties}
      >
        <Cloud x={62} y={44} s={0.9} />
        <Cloud x={266} y={34} s={0.7} />
        <Cloud x={-190} y={58} s={1.1} />
        <Cloud x={620} y={52} s={1} />
        <Cloud x={840} y={30} s={0.8} />
        <Cloud x={-420} y={36} s={0.9} />
      </g>
      <path
        d="M-900 226Q-620 150 -380 206Q-180 150 -20 212Q90 168 220 208Q340 160 470 210Q640 150 860 208Q1100 160 1380 214V376H-900Z"
        fill={far}
      />
      {[
        [-330, 222, 0.42],
        [-150, 226, 0.5],
        [48, 232, 0.46],
        [262, 222, 0.4],
        [318, 236, 0.5],
        [566, 224, 0.48],
        [700, 228, 0.42],
        [880, 222, 0.5],
      ].map(([x, y, s]) => (
        <Far key={x} x={x} y={y} s={s} spin={spin} />
      ))}
      <path
        d="M-900 262Q-500 220 -160 256Q60 226 260 252Q440 232 640 256Q960 224 1380 262V376H-900Z"
        fill={near}
      />
      <Thistle x={34} y={308} />
      <Thistle x={318} y={310} />
      <Thistle x={214} y={310} />
      <Thistle x={-120} y={308} />
      <Thistle x={610} y={312} />
      <Sheep x={94} y={270} tumbling={blow === "gale"} />
      <Sheep x={-60} y={286} tumbling={false} />
      <Sheep x={548} y={282} tumbling={false} />
      <Gail blow={blow} spin={spin} />
      <Celia full={full} mood={now.celia} />
      <Bernie part={part} />
      {/* Ron, who hangs on to a fence post when it blows */}
      <g>
        <path d="M58 306V276" stroke="#a8743f" strokeWidth="7" strokeLinecap="round" />
        {blow === "gale" ? (
          <g transform="translate(62 282)">
            <g className="flap" style={{ "--flap": "0.5s" } as CSSProperties}>
              <g transform="rotate(-8) translate(14 5)">
                <Ron />
              </g>
            </g>
          </g>
        ) : (
          <g transform="translate(84 306)">
            <Ron />
          </g>
        )}
      </g>
      {blow === "gale" && (
        <>
          <Gust x={210} y={112} delay={0} />
          <Gust x={20} y={96} delay={-0.7} />
          <Gust x={300} y={196} delay={-1.3} />
          <Gust x={-240} y={150} delay={-0.4} />
          <Gust x={600} y={130} delay={-1} />
        </>
      )}
      {hit("gail", 90, 60, 120, 246)}
      {hit("ray", 322, 14, 104, 130)}
      {hit("celia", 226, 200, 72, 110)}
      {hit("bernie", 345, 190, 110, 120)}
    </svg>
  );
}
