/*
 * Which day's being looked at, and whether it's that day, today or the whole year. The map and the charts
 * share it, so going from one to the other stays on the same day. What the map's showing, which station's picked
 * on it, and whether the system price is on the charts are here too, so they stay put from day to day, and a
 * link can open the map on the right one. It's only kept while the site's open.
 */
export const SPANS = { now: "Today so far", day: "A day", year: "The year" } as const;
export type Span = keyof typeof SPANS;
export const SHOWS = { made: "Generated", earned: "Earned (GWA)", moved: "Balancing" } as const;
export type Show = keyof typeof SHOWS;
/** Without a date, it's the last one there is. */
type Looking = {
  span: Span;
  date: string | null;
  show: Show;
  station: number | null;
  system: boolean;
};

export const START: Looking = {
  span: "now",
  date: null,
  show: "made",
  station: null,
  system: false,
};
let looking = START;
const listeners = new Set<() => void>();

export const lookingAt = () => looking;
export function look(next: Partial<Looking>) {
  looking = { ...looking, ...next };
  for (const l of listeners) l();
}
export function watchLooking(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}
