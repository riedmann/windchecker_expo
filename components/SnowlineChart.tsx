import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from "react-native";
import Svg, { G, Line, Path, Rect, Text as SvgText } from "react-native-svg";
import { getSnowline, type Snowline } from "@/lib/api";
import { weekday, type Hour } from "@/lib/weather";
import { SOURCES } from "@/lib/sources";

/** standard atmosphere: temperature drops 0.65 °C per 100 m */
const LAPSE_PER_M = 0.0065;

/** snowAtSpot: null = unknown (no snowfall line from the model for that hour) */
type Row = { time: string; snowline: number | null; freezing: number | null; precip: number; snowAtSpot: boolean | null };

type Props = {
  lat: number;
  lon: number;
  spotHeight?: number | null;
  /** Meteoblue forecast at the spot – the freezing level is derived from its temperature */
  forecast?: Hour[];
  hours?: number;
};

const C_SNOWLINE = "#6366f1";
const C_FREEZING = "#38bdf8";
const C_SNOW = "#a78bfa";
const C_RAIN = "#7dd3fc";
const C_NONE = "#cbd5e1";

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

/** smooth path through points; null values break the line into segments joined straight (like connectNulls) */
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

/** Snowfall line + freezing level for the next hours, against the spot's height (like the website). */
export default function SnowlineChart({ lat, lon, spotHeight, forecast = [], hours = 120 }: Props) {
  const [data, setData] = useState<Snowline | null>(null);
  const [failed, setFailed] = useState(false);
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setFailed(false);
    getSnowline(lat, lon)
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, [lat, lon]);

  if (failed) return null;
  if (!data) return <View style={[s.card, { height: 280, opacity: 0.6 }]} />;

  // Freezing level from the same temperature the page shows (Meteoblue at the
  // spot's height), using the standard lapse rate. The model's own freezing
  // level (ICON) is the highest 0 °C layer, which during inversions lies far
  // above the spot and contradicts the forecast temperature.
  const tempByTime = new Map(forecast.map((h) => [h.time.replace(" ", "T"), h.temp]));
  const freezingLevel = (t: string) => {
    const temp = tempByTime.get(t);
    if (temp == null || !spotHeight) return null;
    return Math.max(0, spotHeight + temp / LAPSE_PER_M);
  };

  // start at the current local hour
  const nowKey = berlinHourKey();
  const start = Math.max(0, data.times.findIndex((t) => t.slice(0, 13) === nowKey));
  const rows: Row[] = data.times.slice(start, start + hours).map((t, k) => {
    const i = start + k;
    const snowline = data.snowline[i];
    return {
      time: t,
      snowline,
      freezing: freezingLevel(t),
      precip: data.precip[i] ?? 0,
      snowAtSpot: !spotHeight || snowline == null ? null : snowline <= spotHeight,
    };
  });
  if (rows.length < 2) return null;

  const heights = rows.flatMap((r) => [r.snowline, r.freezing]).filter((v): v is number => v != null);
  if (spotHeight) heights.push(spotHeight);
  if (!heights.length) return null;
  const lo = Math.max(0, Math.floor((Math.min(...heights) - 200) / 250) * 250);
  const hi = Math.ceil((Math.max(...heights) + 200) / 250) * 250;
  const maxPrecip = Math.max(1, ...rows.map((r) => r.precip));
  const minSnowline = Math.min(...rows.map((r) => r.snowline ?? Infinity));

  // chart geometry
  const H = 220;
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
      <View style={s.head}>
        <Text style={s.title}>Schneefallgrenze · {hours % 24 === 0 ? `nächste ${hours / 24} Tage` : `nächste ${hours} Stunden`}</Text>
        <Text style={s.sub}>
          tiefste: <Text style={{ fontWeight: "700", color: C_SNOWLINE }}>{Number.isFinite(minSnowline) ? `${Math.round(minSnowline)} m` : "–"}</Text>
          {spotHeight ? ` · Spot ${Math.round(spotHeight)} m` : ""}
        </Text>
      </View>

      {/* selected hour (tap / drag on the chart) */}
      <Text style={s.info} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
        {r
          ? `${weekday(r.time.slice(0, 10))} ${r.time.slice(11)} · ❄️ ${r.snowline != null ? `${Math.round(r.snowline)} m` : "–"} · 0° ${
              r.freezing != null ? `${Math.round(r.freezing)} m` : "–"
            } · ${r.precip.toFixed(1)} mm${
              r.precip >= 0.1 && spotHeight && r.snowAtSpot != null ? (r.snowAtSpot ? " Schnee" : " Regen") : ""
            }`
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
            <Path d={linePath(pts("freezing"))} stroke={C_FREEZING} strokeWidth={2} strokeDasharray="6 4" fill="none" />
            <Path d={linePath(pts("snowline"))} stroke={C_SNOWLINE} strokeWidth={3} fill="none" />
          </Svg>
        )}
      </Pressable>

      <View style={s.legend}>
        <Legend swatch={<View style={[s.line, { backgroundColor: C_SNOWLINE }]} />} label="Schneefallgrenze" />
        <Legend swatch={<View style={[s.dashed, { borderColor: C_FREEZING }]} />} label="Nullgradgrenze (aus der Temperatur am Spot)" />
        <Legend swatch={<View style={[s.box, { backgroundColor: C_SNOW }]} />} label="Niederschlag als Schnee am Spot" />
        <Legend swatch={<View style={[s.box, { backgroundColor: C_RAIN }]} />} label="als Regen" />
        {rows.some((row) => row.snowAtSpot == null && row.precip >= 0.1) && (
          <Legend swatch={<View style={[s.box, { backgroundColor: C_NONE }]} />} label="ohne Schneefallgrenze" />
        )}
        <Text style={s.legendText}>· Schneefallgrenze: {SOURCES.icon} · Temperatur: {SOURCES.meteoblue}</Text>
      </View>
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
  head: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "baseline", columnGap: 10, marginBottom: 2 },
  title: { fontSize: 14, fontWeight: "700", color: "#334155" },
  sub: { fontSize: 11, color: "#64748b" },
  info: { fontSize: 11, color: "#475569", marginVertical: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 12, rowGap: 4, marginTop: 6 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
  legendText: { fontSize: 10.5, color: "#64748b" },
  line: { width: 18, height: 2, borderRadius: 1 },
  dashed: { width: 18, borderTopWidth: 2, borderStyle: "dashed" },
  box: { width: 10, height: 10, borderRadius: 2 },
});
