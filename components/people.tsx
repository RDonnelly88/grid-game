import type { CSSProperties } from "react";

import type { Blow, Doing, Store, Work } from "@/lib/cast";

/* Everybody there is, each drawn standing at (0, 0), or with its middle there if it's the sun. */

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
export const Blades = ({ spin }: { spin: string }) => (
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

export const Cloud = ({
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

const [RED, YELLOW] = ["#e3202c", "#ffcb2e"];
/** How long a turn of the blades takes */
export const SPIN: Record<Blow, string> = {
  gale: "1.4s",
  breezy: "3s",
  light: "7s",
  calm: "40s",
};
const SCARF = [RED, YELLOW, RED, YELLOW, RED];
/** The wind, who's fast asleep when there isn't any. */
export function Turbine({ blow, spin }: { blow: Blow; spin: string }) {
  const out = { gale: -8, breezy: 14, light: 48, calm: 78 }[blow];
  return (
    <g>
      <ellipse rx="44" ry="10" fill={INK} opacity="0.18" />
      {/* Wellies */}
      <path d="M-20 -14h15v14h-22q-2 -8 7 -9ZM5 -14h15v5q9 1 7 9h-22Z" fill="#00897b" />
      <path d="M-15 -12L-8 -172H8L15 -12Q0 -6 -15 -12Z" fill="#ffffff" />
      <path d="M2 -9L2 -172H8L15 -12Q9 -9.500 2 -9Z" fill="#cfe1e0" />
      <g transform="translate(0 -176)">
        <Blades spin={spin} />
      </g>
      {/* The scarf's in front of the tower and behind the chin */}
      <g transform="translate(6 -148)">
        <g transform={`rotate(${out})`}>
          <g
            className={blow === "calm" ? undefined : "flap"}
            style={{ "--flap": blow === "gale" ? "0.35s" : "0.9s" } as CSSProperties}
          >
            {SCARF.map((c, i) => (
              <path
                key={i}
                d={`M${i * 13} ${-6 + (i % 2) * 2}q6.500 ${i % 2 ? -4 : 4} 13.500 0v12q-6.500 ${i % 2 ? -4 : 4} -13.500 0Z`}
                fill={c}
              />
            ))}
          </g>
        </g>
      </g>
      <path d="M-15 -157q15 9 30 0v11q-15 9 -30 0Z" fill={RED} />
      <circle cy="-176" r="27" fill="#ffffff" stroke="#b9d2d3" strokeWidth="2" />
      <g transform="translate(0 -176)">
        <Face mood={blow === "calm" ? "asleep" : blow === "gale" ? "thrilled" : "fine"} s={1.1} />
      </g>
      {blow === "calm" && <Zed x={28} y={-206} />}
    </g>
  );
}

/** The sun, who has a cloud for a blanket when there's hardly any. */
export function Sun({ sun }: { sun: Doing["sun"] }) {
  return (
    <g>
      <g className="blades" style={{ "--spin": "40s" } as CSSProperties}>
        <circle r="54" fill="none" />
        {Array.from({ length: 10 }, (_, i) => (
          <path key={i} d="M-5 -39L0 -53L5 -39Z" fill="#ffb21e" transform={`rotate(${i * 36})`} />
        ))}
      </g>
      <circle r="34" fill="#ffcb2e" />
      <path d="M0 -34A34 34 0 0 1 0 34Q22 12 0 -34Z" fill="#ffb21e" opacity="0.5" />
      <g transform="translate(0 -1)">
        <Face mood={sun === "low" ? "asleep" : sun === "big" ? "thrilled" : "fine"} s={1.15} />
      </g>
      {sun === "big" ? (
        <path d="M-17 -10H17L15 -1Q9 5 3 -1L0 -6L-3 -1Q-9 5 -15 -1Z" fill={INK} />
      ) : (
        <Cloud
          x={sun === "low" ? 2 : 26}
          y={sun === "low" ? 40 : 30}
          s={sun === "low" ? 1.1 : 0.8}
        />
      )}
    </g>
  );
}

/** Nuclear, which does the same thing all day and all night, unless it's off. */
export const Dome = ({ on = true }: { on?: boolean }) => (
  <g>
    <ellipse rx="50" ry="8" fill={INK} opacity="0.18" />
    <path d="M26 -84V-34H34V-84Z" fill="#e5e9ee" />
    <path d="M26 -84h8v7h-8Z" fill="#7c5bd6" />
    <path d="M-36 0V-48A36 36 0 0 1 36 -48V0Z" fill="#ffffff" />
    <path d="M12 -82Q36 -73 36 -48V0H12Z" fill="#dfe4ec" />
    <path d="M-36 -12H36V-4H-36Z" fill="#7c5bd6" />
    <path d="M-46 -20H-20V0H-46Z" fill="#c9cfda" />
    <path d="M-42 -14h5v5h-5ZM-33 -14h5v5h-5Z" fill="#ffe28a" />
    <g transform="translate(0 -46)">
      <Face mood={on ? "fine" : "asleep"} s={1.15} />
    </g>
    {!on && <Zed x={34} y={-100} />}
  </g>
);

/** Gas, which sweats when everybody's relying on it. */
export function Plant({ work }: { work: Work }) {
  const on = work !== "off";
  const busy = work === "hard";
  return (
    <g>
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
            {work !== "low" && (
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
      <path d="M-31 -90L-30 -108H-18L-17 -90ZM7 -84L8 -100H20L21 -84Z" fill="#b5651d" />
      <rect x="-50" y="-62" width="100" height="62" rx="6" fill="#f0a24a" />
      <path d="M30 -62H44Q50 -62 50 -56V-6Q50 0 44 0H30Z" fill="#d98a30" />
      <path d="M-50 -56Q-50 -62 -44 -62H44Q50 -62 50 -56V-50H-50Z" fill="#b5651d" />
      <g transform="translate(-4 -26)">
        <Face mood={on ? (busy ? "worn" : "fine") : "asleep"} s={1.3} />
      </g>
      {busy && <path d="M26 -44q6 8 0 11q-6 -3 0 -11Z" fill="#8fd3e6" className="hop" />}
      {!on && <Zed x={26} y={-76} />}
    </g>
  );
}

const TURNED = { left: 0, up: 90, right: 180, down: 270 };
/** Which way the power's going: more of them for more of it. */
const Arrows = ({ way, gw }: { way: keyof typeof TURNED; gw: number }) => (
  <g transform={`rotate(${TURNED[way]})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
    <g className="stream">
      {[0, 1, 2].slice(0, gw > 3 ? 3 : gw > 0.8 ? 2 : 1).map((i, _, all) => (
        <g key={i} transform={`translate(${(i - (all.length - 1) / 2) * 13} 0)`}>
          <path d="M5 -9L-4 0L5 9" stroke="#ffffff" strokeWidth="9" />
          <path d="M5 -9L-4 0L5 9" stroke={INK} strokeWidth="4.500" />
        </g>
      ))}
    </g>
  </g>
);

export function Engine({ work }: { work: Work }) {
  const on = work !== "off";
  const busy = work === "hard";
  return (
    <g>
      <ellipse rx="62" ry="9" fill={INK} opacity="0.18" />
      {on &&
        [0, 1, 2].map((i) => (
          <g key={i} transform="translate(-36 -92)">
            <circle
              className="puff"
              r={work === "low" ? 6 : 9}
              fill="#c9d0d2"
              opacity="0"
              style={{ animationDelay: `${-i * 1.6}s` }}
            />
          </g>
        ))}
      <path d="M-41 -56V-84H-31V-56Z" fill="#8b979b" />
      <path d="M-44 -88H-28V-82H-44Z" fill="#5f6b70" />
      <rect x="-54" y="-62" width="94" height="56" rx="7" fill="#f2c230" />
      <path d="M26 -62H33Q40 -62 40 -55V-13Q40 -6 33 -6H26Z" fill="#d6a31c" />
      <path d="M-54 -55Q-54 -62 -47 -62H33Q40 -62 40 -55V-51H-54Z" fill="#1f2a44" />
      <path d="M-58 -8H44V0H-58Z" fill="#1f2a44" />
      <g transform="translate(-10 -29)">
        <Face mood={on ? (busy ? "worn" : "fine") : "asleep"} s={1.25} />
      </g>
      <rect x="36" y="-36" width="26" height="36" rx="3" fill="#3d7ea6" />
      <path d="M36 -26H62M36 -10H62" stroke="#2b5f80" strokeWidth="2.400" />
      <path d="M49 -24q4.500 5.500 0 9q-4.500 -3.500 0 -9Z" fill="#f4f1e4" />
      {!on && <Zed x={22} y={-76} />}
    </g>
  );
}

/** The batteries, filling up when it's cheap and emptying when it isn't. */
export function Battery({ state, gw }: { state: Store; gw: number }) {
  const lit = { filling: 2, emptying: 3, both: 3, resting: 4 }[state];
  const moving = state === "filling" || state === "emptying";
  return (
    <g>
      <ellipse rx="38" ry="8" fill={INK} opacity="0.18" />
      <path d="M-19 -6v8M19 -6v8" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      <path d="M-13 -96h26v10h-26Z" fill="#dfeceb" />
      <rect x="-31" y="-88" width="62" height="86" rx="11" fill="#e0559a" />
      <path d="M12 -88H20Q31 -88 31 -77V-13Q31 -2 20 -2H12Z" fill="#c23f81" />
      <g transform="translate(0 -62)">
        <rect x="-22" y="-15" width="44" height="30" rx="13" fill="#ffeaf4" />
        <Face mood={state === "resting" ? "asleep" : "fine"} s={0.95} />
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
          fill={i < lit ? "#7fe3a6" : "#24454c"}
          className={moving && i === lit - 1 ? "blink" : undefined}
        />
      ))}
      {moving && (
        <g transform="translate(0 -116)">
          <Arrows way={state === "filling" ? "down" : "up"} gw={gw * 2} />
        </g>
      )}
    </g>
  );
}

/** Biomass: a cooling tower that's sprouted, with its logs beside it. */
export function Tower({ work }: { work: Work }) {
  const on = work !== "off";
  return (
    <g>
      <ellipse rx="66" ry="9" fill={INK} opacity="0.18" />
      {on &&
        [0, 1, 2].map((i) => (
          <g key={i} transform={`translate(${work === "low" ? 0 : (i - 1) * 11} -112)`}>
            <circle
              className="puff"
              r={work === "low" ? 8 : 12}
              fill="#ffffff"
              opacity="0"
              style={{ animationDelay: `${-i * 1.6}s` }}
            />
          </g>
        ))}
      <path d="M-46 0Q-22 -56 -33 -110H33Q22 -56 46 0Z" fill="#f6f4e6" />
      <path d="M10 -110H33Q22 -56 46 0H18Q8 -56 10 -110Z" fill="#dcdcc2" />
      <path d="M-33 -110H33L31.500 -97H-31.500Z" fill="#4c8a2f" />
      <path d="M-46 0L-41 -12H41L46 0Z" fill="#4c8a2f" />
      <g transform="translate(-20 -110)">
        <g className="sway">
          <path
            d="M0 0Q-2 -10 1 -19"
            fill="none"
            stroke="#3d7326"
            strokeWidth="3.500"
            strokeLinecap="round"
          />
          <path d="M0 -12Q-17 -10 -20 -25Q-4 -27 0 -12Z" fill="#8cc152" />
          <path d="M1 -17Q4 -34 21 -33Q19 -17 1 -17Z" fill="#a8cf5a" />
        </g>
      </g>
      <g transform="translate(0 -56)">
        <Face mood={on ? (work === "hard" ? "thrilled" : "fine") : "asleep"} s={1.25} />
      </g>
      {[
        [44, -8],
        [61, -8],
        [52.5, -22],
      ].map(([x, y]) => (
        <g key={x} transform={`translate(${x} ${y})`} stroke="#7a4a22" strokeWidth="2">
          <circle r="8.500" fill="#e7bd84" />
          <circle r="3.800" fill="none" strokeWidth="1.400" />
        </g>
      ))}
      {!on && <Zed x={34} y={-118} />}
    </g>
  );
}

const SPILL = "M-19 -33V-2M0 -33V-2M19 -33V-2";
/**
 * Hydro: a dam with its loch behind it. Pumped hydro's the same with a stripe, and arrows for which way the
 * water's going, which is up when it's filling.
 */
export function Dam({ work, pumps }: { work: Work; pumps?: Store }) {
  const filling = pumps === "filling";
  const on = work !== "off" || filling;
  return (
    <g>
      <ellipse rx="66" ry="9" fill={INK} opacity="0.18" />
      <g className={on ? "bob" : undefined}>
        <path
          d="M-58 -84q7.250 -7 14.500 0t14.500 0t14.500 0t14.500 0t14.500 0t14.500 0t14.500 0t14.500 0V-60H-58Z"
          fill="#4fa3c4"
        />
      </g>
      <path d="M-62 -76H62L50 0H-50Z" fill="#cdd6d8" />
      <path d="M26 -76H62L50 0H22Z" fill="#b2bfc3" />
      <path d="M-66 -82H66V-71H-66Z" fill={pumps ? "#a34fa0" : "#7d8b8e"} />
      <path d="M-29 -35H29V-28H-29Z" fill="#8a999d" />
      <path
        d={SPILL}
        fill="none"
        stroke={on ? "#4fa3c4" : "#9fadb1"}
        strokeWidth="11"
        strokeLinecap="round"
      />
      {on && (
        <path
          d={SPILL}
          fill="none"
          stroke="#e3f6fb"
          strokeWidth={work === "low" ? 3 : 5}
          strokeLinecap="round"
          strokeDasharray="5 9"
          className="flow"
          style={{ animationDirection: filling ? "normal" : "reverse" }}
        />
      )}
      <g transform="translate(0 -53)">
        <Face mood={on ? (work === "hard" ? "thrilled" : "fine") : "asleep"} s={1.15} />
      </g>
      {(filling || pumps === "emptying") && (
        <g transform="translate(0 -108)">
          <Arrows way={filling ? "up" : "down"} gw={work === "hard" ? 4 : 1} />
        </g>
      )}
      {!on && <Zed x={34} y={-98} />}
    </g>
  );
}

/** The cables to the neighbours: a plug on the beach, with its lead running out to sea. */
export function Plug({ state, gw }: { state: Doing["abroad"]; gw: number }) {
  return (
    <g>
      <ellipse rx="34" ry="7" fill={INK} opacity="0.18" />
      <path
        d="M22 -14Q44 -8 54 -24T96 -34T170 -30T290 -40T460 -38T840 -46"
        fill="none"
        stroke={INK}
        strokeWidth="7"
        strokeLinecap="round"
      />
      <path
        d="M22 -14Q44 -8 54 -24T96 -34T170 -30T290 -40T460 -38T840 -46"
        fill="none"
        stroke={state === "still" ? "#2f74c8" : "#9fd0ff"}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray="5 9"
        className={state === "still" ? undefined : "flow"}
        style={{ animationDirection: state === "out" ? "reverse" : "normal" }}
      />
      <path d="M-11 -4v6M11 -4v6" stroke={INK} strokeWidth="7" strokeLinecap="round" />
      {/* Two round pins, as it's from over the water */}
      <path d="M-11 -66V-84M11 -66V-84" stroke="#dfeceb" strokeWidth="7" strokeLinecap="round" />
      <path d="M-11 -66V-72M11 -66V-72" stroke="#8fa6ab" strokeWidth="7" />
      <path d="M-30 -58Q-30 -68 -20 -68H20Q30 -68 30 -58V-24Q30 -2 0 -2T-30 -24Z" fill="#2f74c8" />
      <path d="M12 -68H20Q30 -68 30 -58V-24Q30 -8 12 -3.500Z" fill="#245ea6" />
      <g transform="translate(0 -38)">
        <rect x="-23" y="-16" width="46" height="32" rx="14" fill="#e3efff" />
        <Face mood={state === "still" ? "asleep" : "fine"} s={1} />
      </g>
      {state !== "still" && (
        <g transform="translate(0 -106)">
          <Arrows way={state === "in" ? "left" : "right"} gw={gw} />
        </g>
      )}
    </g>
  );
}

/** The cat, with one eye open. */
export const Ron = () => (
  <g>
    <path
      d="M9 -2Q17 -2 15 -9"
      stroke="#c9600f"
      strokeWidth="4.600"
      fill="none"
      strokeLinecap="round"
    />
    <path
      d="M9 -2Q17 -2 15 -9"
      stroke="#f08a2c"
      strokeWidth="3"
      fill="none"
      strokeLinecap="round"
    />
    <ellipse cx="2" cy="-5" rx="10" ry="6" fill="#ffffff" stroke="#8a4a1c" strokeWidth="0.8" />
    <path
      d="M1 -10.900Q9 -11 11.500 -6.500Q7 -4.500 3.500 -6.500Q0.500 -8 1 -10.900Z"
      fill="#f08a2c"
    />
    <path
      d="M-13 -9L-12.500 -17L-8.500 -13.500H-5.500L-1.500 -17L-1 -9Q-1 -4 -7 -4Q-13 -4 -13 -9Z"
      fill="#ffffff"
      stroke="#8a4a1c"
      strokeWidth="0.8"
      strokeLinejoin="round"
    />
    <path
      d="M-12.600 -9.500L-12.200 -16.300L-8.500 -13.100H-7.600Q-7.800 -10 -12.600 -9.500ZM-6.400 -13.100H-5.500L-1.800 -16.300L-1.400 -9.500Q-6.200 -10 -6.400 -13.100Z"
      fill="#f08a2c"
    />
    <path
      d="M-10 -9.800v1.700M-5.200 -8.900h2"
      stroke="#0b2f35"
      strokeWidth="1.500"
      strokeLinecap="round"
    />
    <path d="M-7.800 -6.900h1.600l-0.800 0.900z" fill="#e8637d" />
  </g>
);
