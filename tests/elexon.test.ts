import { afterEach, describe, expect, it, vi } from "vitest";

import {
  fetchDay,
  fetchUnlisted,
  limits,
  metersOrPlans,
  shortHalves,
  unitListings,
} from "@/lib/elexon";

const date = "2026-04-08";
const halves = Array.from({ length: 48 }, (_, i) => i);
/** An April day when everything's steady, but for whatever's said about it. */
const elexon = ({
  mix = (_, mw) => mw,
  sun = () => [{ at: "12:00", mw: 5000 }],
  listing = [],
  told = [],
  able = {},
}: {
  mix?: (i: number, mw: number) => number;
  sun?: (i: number) => { at: string; mw: number }[];
  /** Elexon's list of units */
  listing?: object[];
  /** MWh each unit was told to generate less, all in the first half hour */
  told?: { bmUnit: string; mwh: number }[];
  /** The most each unit said it could give, MW */
  able?: Record<string, number>;
}) =>
  vi.stubGlobal("fetch", (url: string) => {
    const each = (row: (i: number) => object[]) =>
      halves.flatMap((i) =>
        row(i).map((r) => ({ settlementDate: date, settlementPeriod: i + 1, ...r })),
      );
    if (url.includes("FUELHH")) {
      const fuels = { WIND: 10_000, NUCLEAR: 4000, CCGT: 8000, BIOMASS: 2000, INTFR: 1000 };
      return Response.json({
        data: each((i) =>
          Object.entries(fuels).map(([fuelType, mw]) => ({
            fuelType,
            generation: fuelType === "INTFR" ? mw : mix(i, mw),
          })),
        ),
      });
    }
    if (url.includes("wind-and-solar")) {
      return Response.json({
        data: each((i) =>
          sun(i).map(({ at, mw }) => ({
            psrType: "Solar",
            quantity: mw,
            publishTime: `${date}T${at}:00Z`,
          })),
        ),
      });
    }
    if (url.includes("market-index")) {
      return Response.json({ data: each(() => [{ price: 80, volume: 100 }]) });
    }
    if (url.includes("system-prices")) {
      return Response.json({ data: each(() => [{ systemSellPrice: 75 }]) });
    }
    if (url.includes("forecast")) {
      return Response.json({ data: each(() => [{ generation: 9000 }]) });
    }
    if (url.includes("bmunits/all")) return Response.json(listing);
    if (url.includes("volumes/all/bid")) {
      return Response.json({
        data: told.map(({ bmUnit, mwh }) => ({
          bmUnit,
          dataType: "Tagged",
          settlementPeriod: 1,
          totalVolumeAccepted: -mwh,
        })),
      });
    }
    if (url.includes("MELS")) {
      return Response.json(
        Object.entries(able).map(([bmUnit, mw]) => ({
          bmUnit,
          settlementDate: date,
          levelFrom: 0,
          levelTo: mw,
        })),
      );
    }
    return Response.json({ data: [] });
  });
afterEach(() => void vi.unstubAllGlobals());

describe("a day from Elexon", () => {
  it("has solar in it once, however many times it was put out", async () => {
    elexon({
      // The newest isn't always the last one in the list
      sun: (i) => [{ at: "14:30", mw: 5000 }, ...(i % 2 ? [{ at: "12:00", mw: 4871.3 }] : [])],
    });
    expect((await fetchDay(date, new Map(), true)).made.solar).toEqual(halves.map(() => 5));
  });

  it("draws straight across a half hour that some of the readings never arrived for", async () => {
    elexon({ mix: (i, mw) => ([22, 23].includes(i) ? mw / 2 : mw) });
    const { made } = await fetchDay(date, new Map(), true);
    expect(made.wind).toEqual(halves.map(() => 10));
    expect(made.nuclear).toEqual(halves.map(() => 4));
    expect(made.gas).toEqual(halves.map(() => 8));
    expect(made.other).toEqual(halves.map(() => 2));
    expect(made.abroad).toEqual(halves.map(() => 1));
  });
});

describe("Elexon’s list of units", () => {
  const station = { id: 1, name: "New Wind", kind: "wind" as const, units: ["T_NEWWO-1"] };

  it("doesn’t have to say that a station’s a wind farm for what it was turned down by to count", async () => {
    elexon({
      listing: [
        { elexonBmUnit: "T_NEWWO-1", fuelType: null },
        { elexonBmUnit: "T_OLDWO-1", fuelType: "WIND" },
        { elexonBmUnit: "T_GAS-1", fuelType: "CCGT" },
      ],
      told: [
        { bmUnit: "T_NEWWO-1", mwh: 3000 },
        { bmUnit: "T_OLDWO-1", mwh: 1000 },
        { bmUnit: "T_GAS-1", mwh: 500 },
      ],
    });
    const { fuels } = await unitListings([station]);
    expect((await fetchDay(date, fuels, true)).grid.windOff).toBe(4);
  });

  const unit = (elexonBmUnit: string, mw: number) => ({
    elexonBmUnit,
    generationCapacity: String(mw),
    fuelType: null,
    bmUnitName: null,
    leadPartyName: "Somebody",
  });
  const unlisted = async (mw: Record<string, number>, able: Record<string, number>) => {
    elexon({ listing: Object.entries(mw).map(([name, n]) => unit(name, n)), able });
    return (await fetchUnlisted(date, [station])).map(({ unit: name, sites }) => [name, sites]);
  };

  it("gives away the units that aren’t on the map and are up and running", async () => {
    expect(
      await unlisted(
        { "T_NEWWO-1": 300, "T_BATT-1": 50, "E_BIG-1": 200, "T_SMALL-1": 9, "T_IDLE-1": 80 },
        { "T_NEWWO-1": 300, "T_BATT-1": 50, "E_BIG-1": 200, "T_SMALL-1": 9 },
      ),
    ).toEqual([
      ["E_BIG-1", []],
      ["T_BATT-1", []],
    ]);
  });

  it("knows another part of a station by its name, running or not", async () => {
    expect(await unlisted({ "T_NEWWO-2": 300, "T_NEWWOOD-1": 300 }, {})).toEqual([
      ["T_NEWWO-2", ["New Wind"]],
    ]);
  });

  it("leaves out suppliers, cables and lots of small things counted as one", async () => {
    const all = { "2__ASOLD000": 90, "I_IFG-SOLD1": 500, V__PSOLD001: 60, C__PSOLD001: 60 };
    expect(await unlisted(all, all)).toEqual([]);
  });
});

describe("the most a station could give", () => {
  const start = Date.parse("2027-01-02T09:30Z");
  const notice = (
    told: string,
    from: string,
    to: string,
    levelFrom: number,
    levelTo = levelFrom,
  ) => ({
    bmUnit: "T_KEAD-2",
    notificationTime: `2027-01-02T${told}Z`,
    timeFrom: `2027-01-02T${from}Z`,
    timeTo: `2027-01-02T${to}Z`,
    levelFrom,
    levelTo,
  });

  it("goes by its newest notice, from when that starts", () => {
    const limit = limits(
      // It broke down at 9:45. The list isn't always in order
      [notice("09:45", "09:45", "10:30", 0), notice("05:00", "09:30", "10:30", 820)],
      start,
      60,
    );
    expect(limit("T_KEAD-2", 0, 15)).toBe(820);
    expect(limit("T_KEAD-2", 0, 30)).toBe(410);
    expect(limit("T_KEAD-2", 30, 60)).toBe(0);
  });

  it("is averaged as it climbs, and there’s no limit where nobody’s said", () => {
    const limit = limits([notice("05:00", "09:30", "10:00", 0, 300)], start, 60);
    expect(limit("T_KEAD-2", 0, 30)).toBeCloseTo(145);
    expect(limit("T_KEAD-2", 30, 60)).toBe(Infinity);
    expect(limit("T_OTHER-1", 0, 30)).toBe(Infinity);
  });
});

describe("half hours that have come out short", () => {
  const flat = halves.map(() => 4);
  const dropped = (...at: number[]) => halves.map((i) => (at.includes(i) ? 2 : 4));

  it("are where nuclear and everything else drop together, and come back", () => {
    expect([...shortHalves(dropped(10, 11), dropped(10, 11))]).toEqual([10, 11]);
  });

  it("aren’t a reactor that’s tripped, or the wind dropping", () => {
    expect(shortHalves(dropped(10), flat).size).toBe(0);
    expect(shortHalves(flat, dropped(10)).size).toBe(0);
    const tripped = halves.map((i) => (i < 20 ? 4 : 2));
    expect(shortHalves(tripped, tripped).size).toBe(0);
  });

  it("can’t be told at either end of what there is", () => {
    expect(shortHalves(dropped(0, 47), dropped(0, 47)).size).toBe(0);
  });
});

describe("reading a day’s stations", () => {
  const read = (metered: boolean) =>
    metered ? Promise.reject(new Error("Nothing metered yet")) : Promise.resolve("plans");

  it("goes by the meters once they’re due, and by the plans before that", async () => {
    const both = (metered: boolean) => Promise.resolve(metered ? "meters" : "plans");
    expect(await metersOrPlans(both, { due: true, kept: false })).toBe("meters");
    expect(await metersOrPlans(both, { due: false, kept: false })).toBe("plans");
  });

  it("goes by the plans when the readings never came", async () => {
    expect(await metersOrPlans(read, { due: true, kept: false })).toBe("plans");
  });

  it("leaves a day as it’s kept when that’s as good as the plans", async () => {
    await expect(metersOrPlans(read, { due: true, kept: true })).rejects.toThrow("Nothing metered");
  });
});
