import type { CSSProperties } from "react";

import type { StationKind } from "@/lib/station";

const vane = "M-0.700 0C-2 -4 -1.400 -10 0 -15C1 -10 1.400 -4 0.700 0Z";
const WAVE = "q2.750 -4 5.500 0t5.500 0t5.500 0t5.500 0";

/** What goes round in a circle needs one drawn round it, or it'd wobble about its own middle */
const Hub = () => <circle r="15" fill="none" stroke="none" />;

/**
 * What a kind of site looks like in its circle, 17 across from the middle: a turbine going round, a flame, a leaf.
 * It moves quicker the harder the site's going.
 */
export function Badge({
  kind,
  part,
  ink = "#ffffff",
  behind,
  fills = false,
}: {
  kind: StationKind;
  /** Of the most it does, 0 to 1. Nothing at all and it stays still */
  part: number;
  ink?: string;
  /** The colour of the circle it's in */
  behind: string;
  /** Whether it's filling up */
  fills?: boolean;
}) {
  const hard = Math.max(0.12, Math.min(1, part));
  const moves = (how: string) => (part > 0 ? how : undefined);
  const pace = (spin: number) =>
    ({
      "--spin": `${(spin / hard).toFixed(1)}s`,
      "--beat": `${(2.6 - hard).toFixed(1)}s`,
    }) as CSSProperties;
  const lines = {
    fill: "none",
    stroke: ink,
    strokeWidth: 2,
    strokeLinecap: "round",
    strokeLinejoin: "round",
  } as const;
  switch (kind) {
    case "wind":
      return (
        <>
          <g className={moves("blades")} style={pace(1.6)}>
            <Hub />
            {[0, 120, 240].map((a) => (
              <path key={a} d={vane} fill={ink} transform={`rotate(${a})`} />
            ))}
          </g>
          <circle r="1.800" fill={ink} />
        </>
      );
    case "solar":
      return (
        <g className={moves("blades")} style={pace(6)}>
          <Hub />
          <circle r="5" fill={ink} />
          {Array.from({ length: 8 }, (_, i) => (
            <path key={i} d="M0 -8V-11.500" {...lines} transform={`rotate(${i * 45})`} />
          ))}
        </g>
      );
    case "nuclear":
      return (
        <g className={moves("blades")} style={pace(9)}>
          <Hub />
          <circle r="2.400" fill={ink} />
          {[0, 60, 120].map((a) => (
            <ellipse
              key={a}
              rx="12"
              ry="4.600"
              {...lines}
              strokeWidth="1.500"
              transform={`rotate(${a})`}
            />
          ))}
        </g>
      );
    case "gas":
      return (
        <g className={moves("flicker")} style={pace(1)}>
          <path
            d="M1 -13C2 -7 8.500 -4 8.500 3.500A8.500 8.500 0 0 1 -8.500 3.500C-8.500 -1 -5.500 -3 -4.500 -6.500C-3 -5 -2 -4 -1.500 -3C0 -6 1.500 -9 1 -13Z"
            fill={ink}
          />
          <path
            d="M0 2C1 4.500 3.500 5 3.500 8A3.500 3.500 0 0 1 -3.500 8C-3.500 5 -1 4.500 0 2Z"
            fill={behind}
          />
        </g>
      );
    case "diesel":
      return (
        <g className={moves("flicker")} style={pace(1)}>
          <rect x="-8" y="-11" width="16" height="22" rx="2.500" fill={ink} />
          <path d="M-8 -6H8M-8 6H8" stroke={behind} strokeWidth="1.600" />
          <path
            d="M0 -4C1.500 -1.800 3 -0.500 3 1.200A3 3 0 0 1 -3 1.200C-3 -0.500 -1.500 -1.800 0 -4Z"
            fill={behind}
          />
        </g>
      );
    case "biomass":
      return (
        <g className={moves("sway")} style={pace(1)}>
          <path d="M-7 7C-11 -5 -2 -12 11 -11C12 2 5 11 -7 7Z" fill={ink} />
          <path d="M-10 10L4 -4" {...lines} />
          <path
            d="M-6.500 6.500L4 -4"
            fill="none"
            stroke={behind}
            strokeWidth="1.600"
            strokeLinecap="round"
          />
        </g>
      );
    case "hydro":
      return (
        <g className={moves("lap")} style={pace(1)}>
          {[-5, 1, 7].map((y) => (
            <path key={y} d={`M-11 ${y}${WAVE}`} {...lines} strokeWidth="2.200" />
          ))}
        </g>
      );
    case "pumped":
      return (
        <>
          <g className={moves(fills ? "rise" : "sink")} style={pace(1)}>
            <path
              d={fills ? "M0 1V-11M-5 -6L0 -11L5 -6" : "M0 -11V1M-5 -4L0 1L5 -4"}
              {...lines}
              strokeWidth="2.400"
            />
          </g>
          <path d={`M-11 8${WAVE}`} {...lines} strokeWidth="2.200" />
        </>
      );
    case "battery":
      return (
        <>
          <rect x="-11" y="-6.500" width="19" height="13" rx="3" {...lines} />
          <path d="M11 -2.500V2.500" {...lines} strokeWidth="2.600" />
          {[-8, -3.5, 1].map((x, i) => (
            <rect
              key={x}
              x={x}
              y="-3.500"
              width="3.600"
              height="7"
              rx="1"
              fill={ink}
              className={i === (fills ? 1 : 2) ? moves("blink") : undefined}
              opacity={fills && i === 2 ? 0 : 1}
            />
          ))}
        </>
      );
  }
}
