"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

import {
  Battery,
  Dam,
  Dome,
  Engine,
  Plant,
  Plug,
  SPIN,
  Sun,
  Tower,
  Turbine,
} from "@/components/people";
import { siteDoing } from "@/lib/cast";
import { POP } from "@/lib/motion";
import type { Seen } from "@/lib/seen";
import type { StationKind } from "@/lib/station";

/** Where it starts across and up, and how big a square of it's shown */
type Close = [x: number, y: number, size: number];

/** One of them by themselves, out in the sun or under the stars. */
const Picture = ({
  close: [x, y, size],
  night = false,
  ground = true,
  children,
}: {
  close: Close;
  night?: boolean;
  ground?: boolean;
  children: ReactNode;
}) => (
  <motion.svg
    initial={{ scale: 0.7, rotate: -5, opacity: 0 }}
    animate={{ scale: 1, rotate: 0, opacity: 1 }}
    transition={POP}
    viewBox={`${x} ${y} ${size} ${size}`}
    aria-hidden
    className="size-24 shrink-0 rounded-2xl sm:size-28"
    style={{
      background: night ? "linear-gradient(#122a4a, #2c4a6e)" : "linear-gradient(#6fc7dc, #d8f1ee)",
    }}
  >
    {ground && (
      <path d="M-200 -16Q-60 -34 20 -20T200 -24V80H-200Z" fill={night ? "#234f4d" : "#6db795"} />
    )}
    {children}
  </motion.svg>
);

const CLOSE: Record<StationKind, Close> = {
  wind: [-72, -254, 152],
  solar: [-64, -62, 128],
  nuclear: [-67, -110, 130],
  gas: [-76, -138, 154],
  diesel: [-72, -118, 140],
  biomass: [-66, -146, 160],
  hydro: [-76, -130, 150],
  pumped: [-76, -130, 150],
  battery: [-72, -132, 146],
};

/** A site's own character, doing what it's doing. */
export function Portrait({ s, whole }: { s: Seen; whole: boolean }) {
  const now = siteDoing(s, whole);
  const hard = Math.abs(s.mw) > s.most / 2;
  const who: Record<StationKind, ReactNode> = {
    wind: <Turbine blow={now.blow} spin={SPIN[now.blow]} />,
    solar: <Sun sun={now.sun === "set" ? "low" : now.sun} />,
    nuclear: <Dome on={now.work !== "off"} />,
    gas: <Plant work={now.work} />,
    diesel: <Engine work={now.work} />,
    biomass: <Tower work={now.work} />,
    hydro: <Dam work={now.work} />,
    pumped: <Dam work={now.store === "resting" ? "off" : now.work} pumps={now.store} />,
    battery: <Battery state={now.store} gw={hard ? 4 : 1} />,
  };
  return (
    <Picture
      close={CLOSE[s.kind]}
      night={s.kind === "solar" && now.sun === "set"}
      ground={s.kind !== "solar"}
    >
      {who[s.kind]}
    </Picture>
  );
}

/** The turbine with no wind, for a page that isn't there. */
export const Becalmed = () => (
  <Picture close={[-96, -270, 282]} night>
    <Turbine blow="calm" spin={SPIN.calm} />
  </Picture>
);

/** The plug, fast asleep, for when a page goes off. */
export const Unplugged = () => (
  <Picture close={[-62, -106, 124]} night>
    <Plug state="still" gw={0} />
  </Picture>
);
