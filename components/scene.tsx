import { useId, type CSSProperties } from "react";

import {
  Battery,
  Blades,
  Cloud,
  Dome,
  Plant,
  Plug,
  Ron,
  Sun,
  Turbine,
  SPIN,
} from "@/components/people";
import { CAST, amount, doing } from "@/lib/cast";
import { cn } from "@/lib/cn";
import { MADE_NAMES, type Power } from "@/lib/day";
import { num } from "@/lib/units";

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

const PANELS = [130, 158, 186];
const Panels = ({ on }: { on: boolean }) =>
  PANELS.map((x) => (
    <g key={x} transform={`translate(${x} 292)`}>
      <path d="M0 0V-9" stroke="#5b7376" strokeWidth="2.500" />
      <path d="M-13 -6L-8 -24H13L8 -6Z" fill={on ? "#2b6f9e" : "#274760"} />
      <path
        d="M-10.500 -15H10.500M-2.500 -6L2.500 -24"
        stroke={on ? "#bfe3f5" : "#4d6f88"}
        strokeWidth="1"
      />
    </g>
  ));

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

type Shown = { day: Power; at: number | null; className?: string };

/** Everyone out in the weather, over a whole day or at one half hour of it. */
export function Scene({ day, at, className }: Shown) {
  const air = useId();
  const now = doing(day, at);
  const { blow } = now;
  const spin = SPIN[blow];
  const light = Math.min(1, now.light * 1.3);
  const grey = blow === "gale" ? 0.35 : 0;
  const sky = mix("#122a4a", mix("#6fc7dc", "#8fb3bd", grey), light);
  const low = mix("#2c4a6e", mix("#d8f1ee", "#dfe8e4", grey), light);
  const near = mix("#234f4d", "#6db795", 0.25 + light * 0.75);
  const far = mix("#1f4550", "#93cfb4", 0.2 + light * 0.8);
  const sea = mix("#153a5c", "#4fa3c4", 0.15 + light * 0.85);
  return (
    <svg viewBox="0 20 600 300" aria-hidden className={cn("overflow-visible", className)}>
      <defs>
        <linearGradient id={air} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky} />
          <stop offset="1" stopColor={low} />
        </linearGradient>
      </defs>
      <rect x="-1200" y="-60" width="3000" height="330" fill={`url(#${air})`} />
      {light < 0.35 &&
        STARS.map((s) => (
          <circle key={s.x} cx={s.x} cy={s.y} r={s.r} fill="#ffffff" opacity={0.85 - light * 2} />
        ))}
      {now.sun === "set" ? (
        <path d="M166 62a27 27 0 1 0 14 44a22 22 0 0 1 -14 -44Z" fill="#fff3c9" />
      ) : (
        // It climbs with the daylight
        <g transform={`translate(160 ${176 - light * 96}) scale(0.9)`}>
          <Sun sun={now.sun} />
        </g>
      )}
      <g
        opacity={0.35 + light * 0.6}
        className={blow === "calm" ? undefined : "drift"}
        style={{ "--drift": blow === "gale" ? "5s" : "14s" } as CSSProperties}
      >
        <Cloud x={262} y={74} s={0.8} />
        <Cloud x={400} y={54} s={0.6} />
        <Cloud x={-190} y={68} s={1.1} />
        <Cloud x={680} y={72} s={1} />
        <Cloud x={900} y={50} s={0.8} />
        <Cloud x={-420} y={56} s={0.9} />
      </g>
      <rect x="440" y="238" width="1360" height="200" fill={sea} />
      {[690, 790, 880, 1010, 1120].map((x, i) => (
        <Far key={x} x={x} y={244} s={0.34 + (i % 2) * 0.1} spin={spin} />
      ))}
      <path
        d="M-1200 236Q-900 170 -620 210Q-380 160 -180 212Q40 176 220 216Q340 190 430 222Q490 240 520 262V376H-1200Z"
        fill={far}
      />
      {[
        [-520, 212, 0.46],
        [-330, 210, 0.42],
        [-150, 218, 0.5],
        [212, 222, 0.34],
        [304, 214, 0.38],
        [404, 226, 0.34],
      ].map(([x, y, s]) => (
        <Far key={x} x={x} y={y} s={s} spin={spin} />
      ))}
      {/* The land stops at the beach */}
      <path
        d="M-1200 262Q-500 226 -160 258Q60 236 260 256Q400 246 490 264Q560 276 596 300Q612 312 640 376H-1200Z"
        fill="#efdcae"
        opacity={0.35 + light * 0.65}
      />
      <path
        d="M-1200 262Q-500 226 -160 258Q60 236 260 256Q400 246 480 264Q520 276 536 300Q544 320 548 376H-1200Z"
        fill={near}
      />
      <Thistle x={14} y={308} />
      <Thistle x={304} y={314} />
      <Thistle x={404} y={312} />
      <Thistle x={-120} y={308} />
      <Sheep x={104} y={314} tumbling={blow === "gale"} />
      <Sheep x={-60} y={292} tumbling={false} />
      <Sheep x={-250} y={284} tumbling={false} />
      <Panels on={now.sun !== "set"} />
      <g transform="translate(62 292) scale(0.78)">
        <Turbine blow={blow} spin={spin} />
      </g>
      <g transform="translate(254 296)">
        <Dome />
      </g>
      <g transform="translate(353 298) scale(0.84)">
        <Plant work={now.gas} />
      </g>
      <g transform="translate(450 298)">
        <Battery state={now.battery} gw={Math.abs(amount(day, "battery", at).n)} />
      </g>
      <g transform="translate(548 300)">
        <Plug
          state={now.abroad}
          gw={Math.abs(amount(day, "abroad", at).n) / (at === null ? 24 : 1)}
        />
      </g>
      {/* The cat, who hangs on to a fence post when it blows */}
      <g transform="translate(196 318)">
        {blow === "gale" ? (
          <>
            <path d="M0 0V-30" stroke="#a8743f" strokeWidth="6" strokeLinecap="round" />
            <g transform="translate(4 -22)">
              <g className="flap" style={{ "--flap": "0.5s" } as CSSProperties}>
                <g transform="rotate(-8) translate(14 5)">
                  <Ron />
                </g>
              </g>
            </g>
          </>
        ) : (
          <Ron />
        )}
      </g>
      {blow === "gale" && (
        <>
          <Gust x={120} y={132} delay={0} />
          <Gust x={20} y={66} delay={-0.7} />
          <Gust x={300} y={156} delay={-1.3} />
          <Gust x={-240} y={150} delay={-0.4} />
          <Gust x={660} y={130} delay={-1} />
        </>
      )}
    </svg>
  );
}

/** Which way it's going, for the two that can go either. */
const WAYS = {
  battery: { filling: "charging", emptying: "discharging", resting: "idle" },
  abroad: { in: "in", out: "out", still: "still" },
} as const;

/** How much from each of them, in the same order and under the same places. */
export function Levels({ day, at, className }: Shown) {
  const now = doing(day, at);
  const way = { battery: WAYS.battery[now.battery], abroad: WAYS.abroad[now.abroad] };
  return (
    <ul className={cn("grid grid-cols-6 text-center leading-tight", className)}>
      {CAST.map((who) => {
        const { n, unit } = amount(day, who, at);
        return (
          <li key={who} className="min-w-0">
            <span className="display block text-[19px] tabular-nums sm:text-2xl">
              {num(Math.abs(n), unit === "GW" ? 1 : 0)}
            </span>
            <span className="sr-only">{unit}</span>
            <span className="block text-[13px] sm:text-[15px]">{MADE_NAMES[who]}</span>
            {at !== null && (who === "battery" || who === "abroad") && (
              <span className="block text-[13px] text-muted">{way[who]}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
