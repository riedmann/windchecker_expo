import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Item, Spot } from "./types";

/**
 * All data comes from the Windchecker website (Next.js app):
 *  - /api/spots, /api/spots/:id   spots + webcams/forecasts/reports
 *  - /api/meteoblue, /api/snow, /api/wind-stations, /api/wind-forecast, /api/images
 * The site is protected by a visitor password: the app logs in once via
 * /api/app-login and sends the returned token as `Authorization: Bearer`.
 *
 * EXPO_PUBLIC_API_BASE overrides the server (e.g. http://10.0.2.2:3000 for a
 * local dev server seen from the Android emulator).
 */
export const API_BASE = (process.env.EXPO_PUBLIC_API_BASE || "https://windchecker.riedmann.rocks").replace(/\/$/, "");

const TOKEN_KEY = "windchecker-token";

let token: string | null = null;
let onUnauthorized: (() => void) | null = null;

export class UnauthorizedError extends Error {
  constructor() {
    super("Passwort erforderlich");
  }
}

export async function loadToken() {
  token = await AsyncStorage.getItem(TOKEN_KEY);
  return token;
}

export async function setToken(t: string | null) {
  token = t;
  if (t === null) await AsyncStorage.removeItem(TOKEN_KEY);
  else await AsyncStorage.setItem(TOKEN_KEY, t);
}

/** called when the server rejects the token (e.g. the password was changed) */
export function setUnauthorizedHandler(fn: (() => void) | null) {
  onUnauthorized = fn;
}

export async function apiFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json", ...(init.headers as any) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(API_BASE + path, { ...init, headers });
  if (res.status === 401) {
    onUnauthorized?.();
    throw new UnauthorizedError();
  }
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

/** → token (empty string when the site has no password) */
export async function login(password: string): Promise<string> {
  const res = await fetch(API_BASE + "/api/app-login", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ password }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error(json.error ?? "Falsches Passwort.");
  if (!res.ok || typeof json.token !== "string") {
    throw new Error(`Server nicht erreichbar (HTTP ${res.status}).`);
  }
  return json.token;
}

export const getSpots = () => apiFetch<Spot[]>("/api/spots");
export const getSpot = (id: number) => apiFetch<{ spot: Spot; items: Item[] }>(`/api/spots/${id}`);

const qs = (o: Record<string, unknown>) =>
  Object.entries(o)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");

export const getMeteoblue = (lat: number, lon: number, asl?: number | null) =>
  apiFetch(`/api/meteoblue?${qs({ lat, lon, asl })}`);
export const getSnow = (lat: number, lon: number, station?: string | null) =>
  apiFetch(`/api/snow?${qs({ lat, lon, station })}`);
export const getWindStations = () => apiFetch<any[]>("/api/wind-stations");
export const getWindForecast = (lat: number, lon: number) => apiFetch(`/api/wind-forecast?${qs({ lat, lon })}`);
export type Snowline = { times: string[]; snowline: (number | null)[]; freezing: (number | null)[]; precip: (number | null)[] };
export const getSnowline = (lat: number, lon: number) => apiFetch<Snowline>(`/api/snowline?${qs({ lat, lon })}`);
export const getPrecipForecast = (lat: number, lon: number) => apiFetch(`/api/precip-forecast?${qs({ lat, lon })}`);
export const getHistoryImages = (spotId: number) =>
  apiFetch<{ images?: { url: string; date: string }[] }>(`/api/images?name=${spotId}`).then((j) =>
    (j.images ?? []).sort((a, b) => Date.parse(b.date) - Date.parse(a.date)),
  );
