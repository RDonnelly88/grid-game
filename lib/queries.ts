import { useQuery } from "@tanstack/react-query";

import { get } from "@/lib/api";
import type { Day } from "@/lib/day";
import { fileOf, type Live, type StationDay, type Stations } from "@/lib/station";

/*
 * Everything the site asks for. Components use these and never fetch for themselves, so each thing's asked
 * for once, tried again if it fails, and kept.
 */

/** Where the days are: beside the page when it's one file, and in /days on the site. */
const DATA = process.env.NEXT_PUBLIC_ONE_FILE === "yes" ? "" : "/days/";
const EVERY = 5 * 60_000;

/** Every day there is. */
export const useDays = () =>
  useQuery({ queryKey: ["days"], queryFn: () => get<Day[]>(`${DATA}days.json`) });

/** Every station, and its year. */
export const useStations = () =>
  useQuery({ queryKey: ["stations"], queryFn: () => get<Stations>(`${DATA}stations.json`) });

/** What each station did on the days around one. Nothing's asked without a date. */
export const useStationDays = (date: string | null) => {
  const file = date && fileOf(date);
  return useQuery({
    queryKey: ["station-days", file],
    queryFn: () => get<StationDay[]>(`${DATA}map/${file}.json`),
    enabled: file !== null,
  });
};

/** Today so far, which keeps itself up to date for as long as it's being looked at. */
export const useLive = () =>
  useQuery({
    queryKey: ["now"],
    queryFn: () => get<Live>("/now"),
    staleTime: EVERY,
    refetchInterval: EVERY,
  });
