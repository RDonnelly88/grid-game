import type { ComponentProps, CSSProperties, ReactNode } from "react";

import { Badge } from "@/components/badge";
import { cn } from "@/lib/cn";

export const MAIN = "mx-auto w-full max-w-[760px] px-4 pt-6 pb-14";
export const WIDE = "mx-auto w-full max-w-[1080px] px-4 pt-6 pb-14";
// Its colours change at once, as halfway between the two you can't read what it says
export const GO =
  "display inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-sun px-5 text-lg text-ink shadow-[0_3px_0_#b98a00] transition-[filter,translate,box-shadow] hover:brightness-105 active:translate-y-[2px] active:shadow-[0_1px_0_#b98a00]";

/** The thing to press. */
export function Go({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        GO,
        "disabled:translate-y-0 disabled:bg-soft disabled:text-muted disabled:shadow-none disabled:brightness-100",
        className,
      )}
    />
  );
}

/** What everything with a line round it shares, so they match when they're side by side. */
const OUTLINED = "min-h-11 rounded-xl border text-[15px] font-semibold";
/** One of a few to choose from. Packed in tighter, as a row of them has to fit on a phone. */
export const OPTION = cn(OUTLINED, "px-2.5 sm:px-3");
/** Somewhere to put an answer. A phone zooms in on any with text under 16px. */
export const FIELD = "min-h-11 min-w-0 rounded-xl border border-edge bg-card px-3 text-base";
/** A button that's only words. */
export const WORDS = "min-h-11 text-[15px] font-semibold underline underline-offset-3";
/** What's pressed to unfold something. */
export const FOLD = "min-h-11 cursor-pointer py-2.5 text-[15px] font-semibold";

/** The other thing to press. */
export function Quiet({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        OUTLINED,
        "inline-flex items-center justify-center gap-2 border-edge px-4 hover:bg-soft disabled:opacity-50 disabled:hover:bg-transparent",
        className,
      )}
    />
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={cn("rounded-2xl bg-card p-4 text-text sm:p-6", className)}>{children}</div>
  );
}

/** Stands in for something that's on its way, or that isn't coming. */
export const Waiting = ({
  failed,
  onAgain,
  children,
}: {
  /** What went wrong, if it has */
  failed: string | false;
  onAgain: () => void;
  children: ReactNode;
}) => (
  <div className="grid min-h-[50vh] place-items-center rounded-xl bg-soft px-4 py-3 text-center">
    <div>
      {!failed && (
        <svg viewBox="-17 -17 34 34" aria-hidden className="mx-auto mb-2 size-12">
          <Badge kind="wind" part={1} ink="var(--chart)" behind="none" />
        </svg>
      )}
      <p role="status">{failed || children}</p>
      {failed && (
        <Quiet className="mt-3" onClick={onAgain}>
          Try again
        </Quiet>
      )}
    </div>
  </div>
);

export function PageHead({ title, help }: { title: string; help: ReactNode }) {
  return (
    <header className="mb-5">
      <h1 className="display text-4xl text-balance sm:text-5xl">{title}</h1>
      <p className="mt-2 max-w-[60ch] text-[17px]">{help}</p>
    </header>
  );
}

/** How something looks that stays pressed. */
export const pressed = (on: boolean) =>
  cn(OPTION, on ? "border-chart bg-chart text-card" : "border-edge hover:bg-soft");

/** A number, picked by sliding along to it. */
export function Slider({
  className,
  value,
  min,
  max,
  ...props
}: Omit<ComponentProps<"input">, "type" | "value" | "min" | "max"> & {
  value: number;
  min: number;
  max: number;
}) {
  return (
    <input
      type="range"
      {...props}
      min={min}
      max={max}
      value={value}
      className={cn("slider h-11 min-w-0", className)}
      style={{ "--part": `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
    />
  );
}

/** One of a few, side by side. */
export function Pick<T extends string>({
  label,
  options,
  value,
  onChange,
  names,
}: {
  label: string;
  options: readonly T[];
  value: T | null;
  onChange: (v: T) => void;
  names?: Partial<Record<T, string>>;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          aria-pressed={value === o}
          onClick={() => onChange(o)}
          className={pressed(value === o)}
        >
          {names?.[o] ?? o}
        </button>
      ))}
    </div>
  );
}

const TONES = {
  good: "bg-good-soft text-good",
  fair: "bg-fair-soft text-fair",
  bad: "bg-bad-soft text-bad",
};
type Tone = keyof typeof TONES;

/** What came of an answer. The word at the front says it, so the colour never has to. */
export function Verdict({
  tone,
  title,
  children,
}: {
  tone: Tone;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("rounded-xl px-4 py-3", TONES[tone])}>
      <p className="display text-lg">{title}</p>
      {children && <div className="mt-1 flex flex-col gap-2 text-text">{children}</div>}
    </div>
  );
}
