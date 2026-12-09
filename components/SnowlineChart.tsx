import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import Svg, { G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { getSnowline, type Snowline } from "@/lib/api";
import { weekday, type Hour } from "@/lib/weather";
import { SOURCES } from "@/lib/sources";

/**
 * Snowfall line and freezing level as two charts, each consistent within one
 * model (like the website) – mixing them (ICON snowfall line + Meteoblue
 * freezing level) can put the snowfall line above the freezing level.
 *
 *  - Meteoblue mLM: freezing level from the forecast temperature at the spot
 *    (standard lapse rate), snowfall line ≈ 300 m below (rule of thumb)
 *  - DWD ICON: freezing level from the model (Open-Meteo), snowfall line with
 *    the same rule of thumb – ICON's own snowfall_height is mostly identical
 *    to its freezing level and adds no information
 */

/** standard atmosphere: temperature drops 0.65 °C per 100 m */
const LAPSE_PER_M = 0.0065;
/** rule of thumb: snow reaches the ground about 300 m below the freezing level */
const SNOWLINE_BELOW_FREEZING_M = 300;

/** snowAtSpot: null = unknown (no snowfall line for that hour) */
type Row = { time: string; snowline: number | null; freezing: number | null; precip: number; snowAtSpot: boolean | null };

type Props = {
  lat: number;
  lon: number;
  spotHeight?: number | null;
  /** Meteoblue forecast at the spot (temperature at the spot's height) */
  forecast?: Hour[];
  hours?: number;
};

const C_SNOWLINE = "#6366f1";
const C_FREEZING = "#0ea5e9";
const C_SNOW = "#a78bfa";
const C_RAIN = "#7dd3fc";
const C_NONE = "#cbd5e1";
const ACCENT = { meteoblue: "#0284c7", icon: "#059669" } as const; // sky-600 / emerald-600

/** current local hour in Europe/Berlin as "YYYY-MM-DDTHH" (Hermes has no reliable Intl time zones) */
function berlinHourKey(now = new Date()) {
  // CET/CEST: last Sunday of March 01:00 UTC → last Sunday of October 01:00 UTC
  const y = now.getUTCFullYear();
  const lastSunday = (m: number) => {
    const d = new Date(Date.UTC(y, m + 1, 0, 1));
    d.setUTCDate(d.getUTCDate() - d.getUTCDay());
    return d.getTime();
  };
  const t = now.getTime();
  const offset = t >= lastSunday(2) && t < lastSunday(9) ? 2 : 1;
  return new Date(t + offset * 3600_000).toISOString().slice(0, 13);
}

/** smooth path through points (missing hours are skipped and joined, like connectNulls) */
function linePath(pts: [number, number][]) {
  if (!pts.length) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

const snowAtSpot = (snowline: number | null, spotHeight?: number | null) =>
  !spotHeight || snowline == null ? null : snowline <= spotHeight;

const snowlineOf = (freezing: number | null) => (freezing == null ? null : Math.max(0, freezing - SNOWLINE_BELOW_FREEZING_M));

/** Two charts: Meteoblue-based and ICON-based snowfall line / freezing level, on the same height axis. */
export default function SnowlineChart({ lat, lon, spotHeight, forecast = [], hours = 120 }: Props) {
  const [icon, setIcon] = useState<Snowline | null>(null);
  const [iconFailed, setIconFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setIcon(null);
    setIconFailed(false);
    getSnowline(lat, lon)
      .then((d) => alive && setIcon(d))
      .catch(() => alive && setIconFailed(true));
    return () => {
      alive = false;
    };
  }, [lat, lon]);

  const now = berlinHourKey();

  // Meteoblue: freezing level from the temperature at the spot, snowfall line below it
  const mbStart = Math.max(0, forecast.findIndex((h) => h.time.replace(" ", "T").slice(0, 13) === now));
  const mbRows: Row[] = spotHeight
    ? forecast.slice(mbStart, mbStart + hours).map((h) => {
        const freezing = Math.max(0, spotHeight + h.temp / LAPSE_PER_M);
        const snowline = snowlineOf(freezing);
        return { time: h.time.replace(" ", "T"), freezing, snowline, precip: h.precip ?? 0, snowAtSpot: snowAtSpot(snowline, spotHeight) };
      })
    : [];

  // ICON: freezing level from the model, snowfall line with the same rule as above
  const iconStart = icon ? Math.max(0, icon.times.findIndex((t) => t.slice(0, 13) === now)) : 0;
  const iconRows: Row[] = icon
    ? icon.times.slice(iconStart, iconStart + hours).map((t, k) => {
        const i = iconStart + k;
        const freezing = icon.freezing[i];
        const snowline = snowlineOf(freezing);
        return { time: t, freezing, snowline, precip: icon.precip[i] ?? 0, snowAtSpot: snowAtSpot(snowline, spotHeight) };
      })
    : [];

  // same height axis for both charts, so they can be compared directly
  const heights = [...mbRows, ...iconRows].flatMap((r) => [r.snowline, r.freezing]).filter((v): v is number => v != null);
  if (spotHeight) heights.push(spotHeight);
  const domain: [number, number] = heights.length
    ? [Math.max(0, Math.floor((Math.min(...heights) - 200) / 250) * 250), Math.ceil((Math.max(...heights) + 200) / 250) * 250]
    : [0, 3000];

  return (
    <View style={{ gap: 14 }}>
      {mbRows.length > 1 && (
        <LimitsChart
          rows={mbRows}
          spotHeight={spotHeight}
          hours={hours}
          domain={domain}
          model={SOURCES.meteoblue}
          accent={ACCENT.meteoblue}
          explain={`Nullgradgrenze aus der Meteoblue-Temperatur am Spot (0,65 °C pro 100 m), Schneefallgrenze ca. ${SNOWLINE_BELOW_FREEZING_M} m darunter (Faustregel). Passt immer zur angezeigten Wetterprognose.`}
        />
      )}
      {iconFailed ? null : !icon ? (
        <View style={[s.card, { height: 280, opacity: 0.6 }]} />
      ) : iconRows.length > 1 ? (
        <LimitsChart
          rows={iconRows}
          spotHeight={spotHeight}
          hours={hours}
          domain={domain}
          model={SOURCES.icon}
          accent={ACCENT.icon}
          explain={`Nullgradgrenze direkt aus dem ICON-Modell, Schneefallgrenze ca. ${SNOWLINE_BELOW_FREEZING_M} m darunter (Faustregel wie oben). Bei Inversion zeigt die ICON-Nullgradgrenze die oberste 0°-Schicht und kann deutlich über dem Spot liegen.`}
        />
      ) : null}
    </View>
  );
}

function LimitsChart({
  rows,
  spotHeight,
  hours,
  domain,
  model,
  accent,
  explain,
}: {
  rows: Row[];
  spotHeight?: number | null;
  hours: number;
  domain: [number, number];
  model: string;
  accent: string;
  explain: string;
}) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);

  const [lo, hi] = domain;
  const maxPrecip = Math.max(1, ...rows.map((r) => r.precip));
  const minSnowline = Math.min(...rows.map((r) => r.snowline ?? Infinity));

  // chart geometry
  const H = 210;
  const L = 44;
  const R = 6;
  const T = 10;
  const B = 18;
  const cw = Math.max(0, w - L - R);
  const ch = H - T - B;
  const slot = cw / rows.length;
  const xMid = (i: number) => L + slot * i + slot / 2;
  const yH = (v: number) => T + ch - ((v - lo) / (hi - lo || 1)) * ch;
  const yP = (v: number) => T + ch - (v / (maxPrecip * 3)) * ch;
  const step = hi - lo > 2000 ? 500 : 250;
  const hTicks: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) hTicks.push(v);
  const bw = Math.max(1, slot * 0.8);

  const pts = (key: "snowline" | "freezing") =>
    rows.map((r, i) => (r[key] != null ? ([xMid(i), yH(r[key]!)] as [number, number]) : null)).filter((p): p is [number, number] => !!p);

  const pick = (e: GestureResponderEvent) => {
    const i = Math.floor((e.nativeEvent.locationX - L) / (slot || 1));
    setSel(i >= 0 && i < rows.length ? i : null);
  };
  const r = sel != null ? rows[sel] : null;

  return (
    <View style={s.card}>
      <View style={[s.badge, { backgroundColor: accent }]}>
        <Text style={s.badgeText}>{model}</Text>
      </View>
      <Text style={s.title}>
        Schneefall- & Nullgradgrenze · nächste {hours % 24 === 0 ? `${hours / 24} Tage` : `${hours} Stunden`}
      </Text>
      <Text style={s.sub}>
        tiefste Schneefallgrenze:{" "}
        <Text style={{ fontWeight: "700", color: C_SNOWLINE }}>{Number.isFinite(minSnowline) ? `${Math.round(minSnowline)} m` : "–"}</Text>
        {spotHeight ? ` · Spot ${Math.round(spotHeight)} m` : ""}
      </Text>

      {/* selected hour (tap / drag on the chart) */}
      <Text style={s.info} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {r
          ? `${weekday(r.time.slice(0, 10))} ${r.time.slice(11, 16)} · ❄️ ${r.snowline != null ? `${Math.round(r.snowline)} m` : "–"} · 0° ${
              r.freezing != null ? `${Math.round(r.freezing)} m` : "–"
            } · ${r.precip.toFixed(1)} mm${r.precip >= 0.1 && spotHeight && r.snowAtSpot != null ? (r.snowAtSpot ? " Schnee" : " Regen") : ""}`
          : "Tippe ins Diagramm für Stundenwerte"}
      </Text>

      <Pressable
        onLayout={(e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width))}
        onPressIn={pick}
        onTouchMove={pick}
        style={{ height: H }}
      >
        {w > 0 && (
          <Svg width={w} height={H}>
            {hTicks.map((v) => (
              <G key={v}>
                <Line x1={L} x2={L + cw} y1={yH(v)} y2={yH(v)} stroke="#e2e8f0" strokeDasharray="3 3" />
                <SvgText x={L - 4} y={yH(v) + 3} fontSize={10} fill={C_SNOWLINE} textAnchor="end">
                  {`${v} m`}
                </SvgText>
              </G>
            ))}
            {rows.map((row, i) =>
              i > 0 && row.time.slice(11, 13) === "00" ? (
                <G key={row.time}>
                  <Line x1={L + slot * i} x2={L + slot * i} y1={T} y2={T + ch} stroke="#e2e8f0" />
                  <SvgText x={L + slot * i + 3} y={H - 4} fontSize={10} fill="#64748b">
                    {weekday(row.time.slice(0, 10))}
                  </SvgText>
                </G>
              ) : null,
            )}
            {sel != null && <Rect x={L + slot * sel} y={T} width={slot} height={ch} fill="rgba(99,102,241,0.12)" />}
            {rows.map((row, i) =>
              row.precip > 0 ? (
                <Rect
                  key={row.time}
                  x={xMid(i) - bw / 2}
                  y={yP(row.precip)}
                  width={bw}
                  height={T + ch - yP(row.precip)}
                  fill={row.snowAtSpot == null ? C_NONE : row.snowAtSpot ? C_SNOW : C_RAIN}
                />
              ) : null,
            )}
            {spotHeight ? (
              <G>
                <Line x1={L} x2={L + cw} y1={yH(spotHeight)} y2={yH(spotHeight)} stroke="#0f172a" strokeDasharray="5 4" />
                <SvgText x={L + 4} y={yH(spotHeight) - 4} fontSize={10} fill="#0f172a">
                  {`Spot ${Math.round(spotHeight)} m`}
                </SvgText>
              </G>
            ) : null}
            {/* freezing level drawn on top of the snowfall line */}
            <Path d={linePath(pts("snowline"))} stroke={C_SNOWLINE} strokeWidth={3} fill="none" />
            <Path d={linePath(pts("freezing"))} stroke={C_FREEZING} strokeWidth={2} strokeDasharray="6 4" fill="none" />
          </Svg>
        )}
      </Pressable>

      <View style={s.legend}>
        <Legend swatch={<View style={[s.line, { backgroundColor: C_SNOWLINE }]} />} label="Schneefallgrenze" />
        <Legend swatch={<View style={[s.dashed, { borderColor: C_FREEZING }]} />} label="Nullgradgrenze" />
        <Legend swatch={<View style={[s.box, { backgroundColor: C_SNOW }]} />} label="Niederschlag als Schnee am Spot" />
        <Legend swatch={<View style={[s.box, { backgroundColor: C_RAIN }]} />} label="als Regen" />
        {rows.some((row) => row.snowAtSpot == null && row.precip >= 0.1) && (
          <Legend swatch={<View style={[s.box, { backgroundColor: C_NONE }]} />} label="ohne Schneefallgrenze" />
        )}
      </View>
      <Text style={s.explain}>{explain}</Text>
    </View>
  );
}

function Legend({ swatch, label }: { swatch: React.ReactNode; label: string }) {
  return (
    <View style={s.legendItem}>
      {swatch}
      <Text style={s.legendText}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: "#fff", borderRadius: 16, padding: 12 },
  badge: { alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3, marginBottom: 6 },
  badgeText: { fontSize: 11, fontWeight: "700", color: "#fff" },
  title: { fontSize: 14, fontWeight: "700", color: "#334155" },
  sub: { fontSize: 11, color: "#64748b", marginTop: 2 },
  info: { fontSize: 11, color: "#475569", marginVertical: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendText: { fontSize: 10.5, color: "#64748b" },
  explain: { fontSize: 10.5, color: "#94a3b8", marginTop: 4 },
  line: { width: 18, height: 2, borderRadius: 1 },
  dashed: { width: 18, borderTopWidth: 2, borderStyle: "dashed" },
  box: { width: 10, height: 10, borderRadius: 2 },
});
