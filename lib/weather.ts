// Helpers for the spot dashboard (Meteoblue basic-1h data).
// Ported 1:1 from the website: windchecker_next/app/spots/[spot]/_lib/weather.ts

export type Hour = {
  time: string; // "YYYY-MM-DD hh:mm" (local spot time)
  t: number; // unix ms
  date: string; // "YYYY-MM-DD"
  hour: number;
  wind: number; // km/h
  dir: number; // degree (where the wind comes from)
  temp: number;
  felt: number;
  precip: number;
  precipProb: number;
  pictocode: number;
  isDay: boolean;
  pressure: number;
  humidity: number;
  /** share of precipitation falling as snow (0–1) */
  snowFraction: number;
  /** estimated fresh snow in cm (1 mm water ≈ 1 cm snow) */
  snow: number;
};

export type { Spot, Item as SpotItem } from "./types";

export function toHours(json: any): Hour[] {
  const d = json?.data_1h;
  if (!d?.time) return [];
  const offsetMs = (json.metadata?.utc_timeoffset ?? 1) * 3600_000;
  return d.time.map((t: string, i: number) => ({
    time: t,
    t: Date.parse(t.replace(" ", "T") + ":00Z") - offsetMs,
    date: t.slice(0, 10),
    hour: parseInt(t.slice(11, 13), 10),
    wind: d.windspeed[i],
    dir: d.winddirection[i],
    temp: d.temperature[i],
    felt: d.felttemperature?.[i] ?? d.temperature[i],
    precip: d.precipitation?.[i] ?? 0,
    precipProb: d.precipitation_probability?.[i] ?? 0,
    pictocode: d.pictocode?.[i] ?? 1,
    isDay: !!d.isdaylight?.[i],
    pressure: d.sealevelpressure?.[i],
    humidity: d.relativehumidity?.[i],
    snowFraction: d.snowfraction?.[i] ?? 0,
    snow: (d.precipitation?.[i] ?? 0) * (d.snowfraction?.[i] ?? 0),
  }));
}

/** Index of the current hour in spot-local time (Meteoblue gives utc_timeoffset). */
export function currentHourIndex(hours: Hour[], utcOffset = 1): number {
  const now = new Date(Date.now() + utcOffset * 3600_000);
  const key = now.toISOString().slice(0, 13).replace("T", " ") + ":00";
  const i = hours.findIndex((h) => h.time === key);
  return i < 0 ? 0 : i;
}

export const kmhToKnots = (kmh: number) => kmh / 1.852;

export function bft(kmh: number) {
  const limits = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  const i = limits.findIndex((l) => kmh < l);
  return i === -1 ? 12 : i;
}

const COMPASS = ["N", "NO", "O", "SO", "S", "SW", "W", "NW"];
export const compass = (deg: number) => COMPASS[Math.round(deg / 45) % 8];

/** Wind colour scale – used for chart bars, chips and the hero gauge. */
export function windColor(kmh: number) {
  if (kmh < 8) return "#94a3b8"; // slate – Flaute
  if (kmh < 15) return "#38bdf8"; // sky
  if (kmh < 22) return "#06b6d4"; // cyan
  if (kmh < 30) return "#10b981"; // emerald – gut
  if (kmh < 40) return "#84cc16"; // lime – sehr gut
  if (kmh < 50) return "#f59e0b"; // amber – stark
  return "#ef4444"; // red – sturm
}

export function windLabel(kmh: number) {
  if (kmh < 8) return "Flaute";
  if (kmh < 15) return "Leichter Wind";
  if (kmh < 22) return "Mäßiger Wind";
  if (kmh < 30) return "Guter Wind";
  if (kmh < 40) return "Starker Wind";
  if (kmh < 50) return "Sehr stark";
  return "Sturm";
}

export function pictoUrl(code: number, isDay: boolean) {
  return `https://static.meteoblue.com/website/images/picto/${String(code).padStart(2, "0")}_${isDay ? "day" : "night"}.svg`;
}

// own German date helpers (Hermes' Intl output differs between devices)
const WD_SHORT = ["So", "Mo", "Di", "Mi", "Do", "Fr", "Sa"];
const WD_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"];
const MONTHS = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
const pad = (n: number) => String(n).padStart(2, "0");

/** "YYYY-MM-DD" → "Mo" / "Montag" */
export function weekday(date: string, long = false) {
  const d = new Date(date + "T12:00:00");
  return (long ? WD_LONG : WD_SHORT)[d.getDay()];
}

/** "YYYY-MM-DD" → "Montag, 30. November" */
export const longDate = (date: string) => {
  const d = new Date(date + "T12:00:00");
  return `${WD_LONG[d.getDay()]}, ${d.getDate()}. ${MONTHS[d.getMonth()]}`;
};

/** unix ms → "14:05" (device time) */
export const clock = (t: number) => {
  const d = new Date(t);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** unix ms → "Mo 30.11. 14:05" */
export const shortDateTime = (t: number) => {
  const d = new Date(t);
  return `${WD_SHORT[d.getDay()]} ${pad(d.getDate())}.${pad(d.getMonth() + 1)}. ${clock(t)}`;
};

/** cm with one decimal below 10 */
export const fmtCm = (v: number) =>
  v < 0.5 ? "0" : v < 10 ? v.toFixed(1).replace(".0", "") : Math.round(v).toString();

export type DaySummary = {
  date: string;
  hours: Hour[];
  maxWind: number;
  maxHour: Hour;
  minTemp: number;
  maxTemp: number;
  precip: number;
  snow: number;
  pictocode: number;
};

/** Daily summary over daylight hours 7–20h. */
export function summarizeDays(hours: Hour[]): DaySummary[] {
  const byDate = new Map<string, Hour[]>();
  hours.forEach((h) => {
    if (!byDate.has(h.date)) byDate.set(h.date, []);
    byDate.get(h.date)!.push(h);
  });
  return Array.from(byDate.entries())
    .filter(([, hs]) => hs.length >= 12)
    .map(([date, hs]) => {
      const day = hs.filter((h) => h.hour >= 7 && h.hour <= 20);
      const maxHour = day.reduce((a, b) => (b.wind > a.wind ? b : a), day[0]);
      const temps = hs.map((h) => h.temp);
      return {
        date,
        hours: hs,
        maxWind: maxHour.wind,
        maxHour,
        minTemp: Math.min(...temps),
        maxTemp: Math.max(...temps),
        precip: hs.reduce((s, h) => s + h.precip, 0),
        snow: hs.reduce((s, h) => s + h.snow, 0),
        pictocode: hs.find((h) => h.hour === 13)?.pictocode ?? maxHour.pictocode,
      };
    });
}

/** Sum of fresh snow (cm) over the next n hours starting at index `from`. */
export const snowSum = (hours: Hour[], from: number, n: number) =>
  hours.slice(from, from + n).reduce((s, h) => s + h.snow, 0);

export function snowLabel(cm24: number) {
  if (cm24 >= 30) return "Powder-Alarm!";
  if (cm24 >= 15) return "Ordentlich Neuschnee";
  if (cm24 >= 5) return "Etwas Neuschnee";
  if (cm24 >= 1) return "Ein paar Flocken";
  return "Kein Neuschnee";
}

export type SnowObservation = {
  station: { id: string; name: string; altitude: number; distanceKm: number; auto?: boolean } | null;
  current: { snow: number; t: number } | null;
  change24h: number | null;
  series: { t: number; snow: number }[];
};

/**
 * Rough snow-depth projection: start at the last measurement, then per hour
 *  + 90 % of the fresh snow (settling)
 *  − melt by degree-hours (≈ 0.06 cm per °C above 0 and hour)
 * Same approach as the schnee-vorarlberg dashboard. An estimate, not a model output.
 */
export function projectSnowDepth(start: number, hours: Hour[], from: number, n = 24 * 7) {
  let depth = start;
  return hours.slice(from, from + n).map((h) => {
    depth = Math.max(0, depth + h.snow * 0.9 - Math.max(0, h.temp) * 0.06);
    return { t: h.t, depth: Math.round(depth * 10) / 10 };
  });
}
