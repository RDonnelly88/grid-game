import { ImageResponse } from "next/og";

import { NAME } from "@/lib/site";

export const alt = `${NAME}: how windy will it be tomorrow, and what will power cost?`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Drawn outside the page, so the theme's colours are written out
const LOCH = "#0c4b53";
const SUN = "#ffcb2e";

/** A turbine whose tower stands at x, y. */
const turbine = (x: number, y: number, scale: number, turn: number) => `
  <g transform="translate(${x} ${y}) scale(${scale})" fill="#eefaf7">
    <path d="M-4 -170H4L8 0H-8Z"/>
    ${[0, 120, 240]
      .map(
        (a) =>
          `<path d="M0 0L-7 -14L-2 -98H2L7 -14Z" transform="translate(0 -172) rotate(${turn + a})"/>`,
      )
      .join("")}
    <circle cy="-172" r="9" fill="#d63a1a"/>
  </g>`;

const SCENE = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="${LOCH}"/>
  ${turbine(690, 490, 0.9, 20)}${turbine(1105, 500, 0.95, 52)}${turbine(890, 460, 1.3, 40)}
  <path d="M0 585Q260 560 480 510T860 410T1200 480V630H0Z" fill="#0a7480"/>
  <path d="M0 610Q340 560 640 565T1200 530V630H0Z" fill="#093c43"/>
  <g transform="translate(1005 30) rotate(12 16 16) scale(5)">
    <path d="M5.6 12.2L13.4 4.1Q16 1.6 18.6 4.1L26.4 12.2V26Q26.4 29.2 23.2 29.2H8.8Q5.6 29.2 5.6 26Z" fill="${SUN}"/>
    <circle cx="16" cy="7.3" r="1.9" fill="${LOCH}"/>
    <path d="M17.6 11.2L10.6 19.8H15.6L14.4 26L21.4 17.4H16.4Z" fill="${LOCH}" stroke="${LOCH}" stroke-width="2" stroke-linejoin="round"/>
  </g>
</svg>`;

/** The site's poster letters, fetched when the picture's built. Without them it still draws, in the default face. */
async function displayFace(): Promise<ArrayBuffer | null> {
  try {
    const css = await (
      await fetch("https://fonts.googleapis.com/css2?family=Jost:wght@700&display=swap")
    ).text();
    const url = css.match(/src: url\((.+?)\) format/)?.[1];
    return url ? await (await fetch(url)).arrayBuffer() : null;
  } catch {
    return null;
  }
}

/** The card a shared link shows. */
export default async function Image() {
  const font = await displayFace();
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        color: "#ffffff",
        backgroundImage: `url(data:image/svg+xml;base64,${Buffer.from(SCENE).toString("base64")})`,
        backgroundSize: "100% 100%",
        fontFamily: font ? "Jost" : undefined,
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", padding: "72px 72px 0" }}>
        <div style={{ fontSize: 132, lineHeight: 0.98, maxWidth: 780 }}>{NAME}</div>
        <div style={{ fontSize: 44, lineHeight: 1.2, marginTop: 28, maxWidth: 560, color: SUN }}>
          How windy will it be tomorrow, and what will power cost?
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: font ? [{ name: "Jost", data: font, weight: 700, style: "normal" }] : undefined,
    },
  );
}
