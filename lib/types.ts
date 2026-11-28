// Same shapes as the website (windchecker_next/lib/data/types.ts)

export type Status = "published" | "draft";
export type Season = "summer" | "winter";
export type ItemType = "image" | "iframe" | "Link" | "script";
export type ItemArt = "image" | "forecast" | "report";

export type Spot = {
  id: number;
  name: string;
  description: string | null;
  status: Status;
  season: Season;
  latitude: number | null;
  longitude: number | null;
  /** altitude in metres used for the forecast (mainly winter spots) */
  asl: number | null;
  /** GeoSphere station for measured snow depth; null/undefined = nearest */
  stationId?: string | null;
};

export type Item = {
  id: number;
  spotId: number | null;
  name: string;
  url: string;
  type: ItemType;
  /** image = Webcam, forecast = Prognose, report = Report */
  art: ItemArt;
  status: Status;
  createdOn: string;
};
