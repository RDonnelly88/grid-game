import { useQuery } from "@tanstack/react-query";

import { get } from "@/lib/api";
import { daysAfter, londonNow } from "@/lib/daily";
import type { Day, Forecast } from "@/lib/day";
import { ALONE } from "@/lib/site";
import { fileOf, type Live, type Since, type StationDay, type Stations } from "@/lib/station";
import { yearFileOf, type StationYear, type WholeYear } from "@/lib/year";

/*
 * Everything the site asks for. Components use these and never fetch for themselves, so each thing's asked
 * for once, tried again if it fails, and kept.
 */

/** Where the days are: beside the page when it's one file, and in /days on the site. */
const DATA = ALONE ? "" : "/days/";
const EVERY = 5 * 60_000;

/** The days the site was built with. */
const useBuiltDays = () =>
  useQuery({ queryKey: ["days"], queryFn: () => get<Day[]>(`${DATA}days.json`) });

const NONE: Since = { days: [], stations: [] };
/** Any days that have finished since, as the site's only built once a day, and now and again it's late. */
function useSince() {
  const { data: days } = useBuiltDays();
  const last = days?.at(-1)?.date;
  return useQuery({
    queryKey: ["since", last],
    queryFn: () =>
      daysAfter(last!, 1) < londonNow(new Date()).date ? get<Since>(`/since/${last}`) : NONE,
    staleTime: 6 * EVERY,
    refetchInterval: 6 * EVERY,
    enabled: last !== undefined && !ALONE,
  });
}

/** Every day there is, up to yesterday. */
export function useDays() {
  const { data: built, isError, refetch } = useBuiltDays();
  const { data: since } = useSince();
  return {
    data: built && since?.days.length ? [...built, ...since.days] : built,
    isError,
    refetch,
  };
}

/** Every station, and its year. */
export const useStations = () =>
  useQuery({ queryKey: ["stations"], queryFn: () => get<Stations>(`${DATA}stations.json`) });

/** What each station did on a day, which is null if nobody knows. Nothing's asked without a date. */
export function useStationDay(date: string | null) {
  const { data: since } = useSince();
  const fresh = since?.stations.find((d) => d.date === date);
  const file = date && !fresh ? fileOf(date) : null;
  const { data: week, isError } = useQuery({
    queryKey: ["station-days", file],
    queryFn: () => get<StationDay[]>(`${DATA}map/${file}.json`),
    enabled: file !== null,
  });
  return { data: fresh ?? (week && (week.find((d) => d.date === date) ?? null)), isError };
}

/** What the grid changed over the year, and what every station sold its power for. */
export const useWholeYear = () =>
  useQuery({ queryKey: ["year"], queryFn: () => get<WholeYear>(`${DATA}year/all.json`) });

/** One station's year, a day at a time. */
export function useStationYear(id: number | null) {
  const file = id === null ? null : yearFileOf(id);
  const { data, isError } = useQuery({
    queryKey: ["station-years", file],
    queryFn: () => get<Partial<Record<string, StationYear>>>(`${DATA}year/${file}.json`),
    enabled: file !== null,
  });
  return { data: data && id !== null ? (data[id] ?? null) : undefined, isError };
}

/** Today so far, which keeps itself up to date for as long as it's being looked at. */
export const useLive = () =>
  useQuery({
    queryKey: ["now"],
    queryFn: () => get<Live>("/now"),
    staleTime: EVERY,
    refetchInterval: EVERY,
    enabled: !ALONE,
  });

/** The wind that's forecast for a day that's still to come. It's looked at again every half hour. */
export const useForecast = (date: string) =>
  useQuery({
    queryKey: ["forecast", date],
    queryFn: () => get<Forecast>(`/forecast/${date}`),
    staleTime: 6 * EVERY,
    refetchInterval: 6 * EVERY,
  });
