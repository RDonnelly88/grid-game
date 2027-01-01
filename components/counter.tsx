"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import { EASE } from "@/lib/motion";

/** A number that counts its way from what it was to what it is. */
export function Counter({ value, from = value }: { value: number; from?: number }) {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(from);
  // What's on the screen, so a change halfway through carries on from there
  const at = useRef(from);
  useEffect(() => {
    const controls = animate(at.current, value, {
      duration: reduced ? 0 : 0.9,
      ease: EASE,
      onUpdate: (next) => {
        at.current = next;
        setShown(next);
      },
    });
    return () => controls.stop();
  }, [value, reduced]);
  return Math.round(shown);
}
