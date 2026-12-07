/**
 * Where the weather data comes from – one place, so every label says the same
 * (same texts as the website's _lib/sources.ts).
 *
 * Meteoblue "basic-1h": meteoblue's mLM (Learning MultiModel) – a combination
 * of several forecast models, corrected in real time with station, satellite
 * and radar observations; high-resolution domains (down to 700 m) in the Alps.
 * Open-Meteo "icon_seamless": DWD ICON-D2 (2 km, ~2 days) → ICON-EU (7 km,
 * ~5 days) → ICON global.
 */
export const SOURCES = {
  meteoblue: "Meteoblue mLM (Multimodell)",
  icon: "DWD ICON-D2/-EU (Open-Meteo)",
  radar: "RainViewer-Radarkomposit",
  snowStation: "GeoSphere Austria (Messstation)",
  windStations: "MeteoSchweiz, DWD, GeoSphere Austria (Messstationen)",
} as const;

/** longer explanations for the page footer */
export const SOURCE_DETAILS: { name: string; text: string; href: string }[] = [
  {
    name: "Meteoblue mLM",
    text: "Wind, Temperatur, Wetter, Niederschlag und Neuschnee – Kombination mehrerer Wettermodelle mit Echtzeit-Korrektur aus Stations-, Satelliten- und Radardaten",
    href: "https://www.meteoblue.com",
  },
  {
    name: "DWD ICON-D2 / ICON-EU",
    text: "Schneefallgrenze, Windprognose- und Niederschlagsprognose-Karte (über Open-Meteo)",
    href: "https://open-meteo.com",
  },
  {
    name: "GeoSphere Austria",
    text: "gemessene Schneehöhe und Wind der Vorarlberger Stationen",
    href: "https://data.hub.geosphere.at",
  },
  {
    name: "MeteoSchweiz · DWD",
    text: "gemessener Wind der Schweizer und deutschen Stationen",
    href: "https://www.meteoschweiz.admin.ch",
  },
  { name: "RainViewer", text: "Regenradar der letzten 2 Stunden", href: "https://www.rainviewer.com" },
];
