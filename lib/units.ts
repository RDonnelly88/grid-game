const grouped = (n: number, dp: number) =>
  n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
/** The sign to show, once rounded: never a minus in front of nothing. */
const signOf = (n: number, plus: boolean, dp = 2) => {
  const shown = Number(n.toFixed(dp));
  return shown < 0 ? "−" : plus && shown > 0 ? "+" : "";
};

export const num = (n: number, dp = 0) => signOf(n, false, dp) + grouped(Math.abs(n), dp);
export const pounds = (n: number) => `${n < -0.5 ? "−" : ""}£${num(Math.abs(n))}`;
/** £88.14, for where the pence have to add up. */
export const toThePenny = (n: number) => `${n < -0.005 ? "−" : ""}£${num(Math.abs(n), 2)}`;
/** GWh, or TWh once there's a lot of it, or MWh if there's hardly any. */
export const energy = (gwh: number) =>
  gwh >= 999.5
    ? `${num(gwh / 1000, 1)} TWh`
    : gwh > 0 && gwh < 0.095
      ? `${num(Math.max(1, gwh * 1000))} MWh`
      : `${num(gwh, gwh < 9.95 ? 1 : 0)} GWh`;
/** £, in thousands, millions or billions. */
export function money(n: number, plus = false) {
  const a = Math.abs(n);
  const s = signOf(n, plus);
  if (a >= 999.5e6) return `${s}£${grouped(a / 1e9, 1)}bn`;
  if (a >= 999_500) {
    return `${s}£${grouped(a / 1e6, a >= 99.95e6 ? 0 : a >= 9.995e6 ? 1 : 2).replace(/(\.\d)0$/, "$1")}m`;
  }
  if (a >= 1000) return `${s}£${grouped(a / 1000, 0)}k`;
  return `${s}£${grouped(a, 0)}`;
}
