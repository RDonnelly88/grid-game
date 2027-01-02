const ROUND = [0.2, 0.5, 1, 2, 5, 10];
/** Any fewer and there's no reading anything off it */
const FEWEST = 3;

/**
 * Where an axis starts and stops, and the round numbers along it. The top one's always at or over the highest thing
 * that's drawn. So's the bottom one under the lowest, unless that only just dips below nothing. Out of the steps
 * that give about as many as are wanted, it's the one that leaves the least empty.
 */
export function axis(low: number, top: number, want: number) {
  const ten = 10 ** Math.floor(Math.log10((top - low) / want));
  const all = ROUND.map((n) => {
    const by = n * ten;
    const last = Math.ceil(top / by - 1e-9);
    const dips = low < 0 && low / by > -0.5;
    const first = dips ? 0 : Math.floor(low / by + 1e-9);
    return {
      from: dips ? low * 1.05 : first * by,
      to: last * by,
      marks: Array.from({ length: last - first + 1 }, (_, i) =>
        Number(((first + i) * by).toFixed(2)),
      ),
    };
  });
  const fit = all.filter((a) => a.marks.length >= FEWEST && a.marks.length <= want + 2);
  const off = (a: (typeof all)[number]) => Math.abs(a.marks.length - 1 - want);
  return (fit.length ? fit : all).reduce((a, b) => {
    const more = b.to - b.from - (a.to - a.from);
    return (Math.abs(more) < 1e-9 ? off(b) < off(a) : more < 0) ? b : a;
  });
}
