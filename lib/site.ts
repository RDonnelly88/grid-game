/**
 * What the game's called. This is the only place that says so: pages, the header, the phone icon and the
 * one-file build all read it from here. Nothing in the code, the database or the saved games is named after it.
 */
export const NAME = "Hoolie";

/** Where it lives. Not decided yet, so it's Vercel's own address for it until it is. */
export const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL
  ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  : "http://localhost:3000";
export const ABOUT =
  "Guess tomorrow’s wind and what power will cost, on real days from Britain’s grid. With a map of what every power station’s up to right now.";
