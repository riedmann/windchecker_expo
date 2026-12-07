import { Ionicons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SNOW_BG } from "@/lib/theme";
import {
  fmtCm,
  longDate,
  projectSnowDepth,
  weekday,
  windColor,
  type DaySummary,
  type Hour,
  type SnowObservation,
} from "@/lib/weather";
import { ComboChart, DepthChart } from "./charts";
import Gradient from "./Gradient";
import Picto from "./Picto";
import SnowlineChart from "./SnowlineChart";
import { Pulse, SectionTitle, WindArrow } from "./ui";
import { SOURCES } from "@/lib/sources";

type Props = {
  days: DaySummary[];
  hours: Hour[];
  nowIdx: number;
  status: string;
  elevation?: number;
  snow: SnowObservation | null;
  lat?: number | null;
  lon?: number | null;
  /** spot altitude for the snowfall-line chart */
  spotHeight?: number | null;
};

// local date of a timestamp → short weekday
const dayTick = (t: number) => {
  const d = new Date(t);
  return weekday(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`);
};

/** Snow depth: last 48 h measured + 7-day estimate. */
function SnowDepth({ snow, hours, nowIdx }: { snow: SnowObservation; hours: Hour[]; nowIdx: number }) {
  const current = snow.current!;
  const projection = projectSnowDepth(current.snow, hours, nowIdx);
  const measured = [...snow.series.map((p) => ({ t: p.t, v: p.snow })), { t: current.t, v: current.snow }];
  const projected = [{ t: current.t, v: current.snow }, ...projection.filter((_, i) => i % 3 === 2).map((p) => ({ t: p.t, v: p.depth }))];
  return (
    <View style={s.glass}>
      <Text style={s.caption}>SCHNEEHÖHE · 48 H GEMESSEN + 7 TAGE PROGNOSE</Text>
      <DepthChart measured={measured} projected={projected} nowT={current.t} dayLabel={dayTick} />
      <Text style={s.fine}>
        Gemessen: {SOURCES.snowStation} · Prognose ≈ Messwert + Neuschnee ({SOURCES.meteoblue}) − Schmelze (Schätzung).
        Station und Spot können in der Höhe abweichen.
      </Text>
    </View>
  );
}

/** All hours of one day: weather symbol, fresh snow, temperature and wind. */
function DayHours({ day, nowTime }: { day: DaySummary; nowTime?: string }) {
  const ref = useRef<ScrollView>(null);
  const nowIdx = day.hours.findIndex((h) => h.time === nowTime);

  useEffect(() => {
    const x = nowIdx > 0 ? Math.max(0, nowIdx * 62 - 100) : 0;
    setTimeout(() => ref.current?.scrollTo({ x, animated: true }), 50);
  }, [day.date, nowIdx]);

  const maxWind = Math.max(...day.hours.map((h) => h.wind));

  return (
    <View style={s.glass}>
      <Text style={s.dayTitle}>{longDate(day.date)}</Text>
      <Text style={s.dayStats}>
        ❄️ {fmtCm(day.snow)} cm Neuschnee · 🌡 {Math.round(day.minTemp)}° / {Math.round(day.maxTemp)}° · 💨 max.{" "}
        {Math.round(maxWind)} km/h
      </Text>
      <ScrollView ref={ref} horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingTop: 10 }}>
        {day.hours.map((h) => {
          const isNow = h.time === nowTime;
          const past = !!nowTime && h.time < nowTime && h.date === nowTime.slice(0, 10);
          return (
            <View key={h.time} style={[s.hour, isNow && s.hourNow, past && { opacity: 0.45 }]}>
              <Text style={s.hourLabel}>{isNow ? "jetzt" : `${h.hour}h`}</Text>
              <Picto code={h.pictocode} isDay={h.isDay} size={30} />
              <View style={[s.snowPill, h.snow >= 0.1 && { backgroundColor: "#fff" }]}>
                <Text style={[s.snowPillText, { color: h.snow >= 0.1 ? "#4338ca" : "rgba(255,255,255,0.4)" }]}>
                  {h.snow >= 0.1 ? h.snow.toFixed(1) : "–"}
                  <Text style={{ fontSize: 9, fontWeight: "500" }}> cm</Text>
                </Text>
              </View>
              <Text style={{ fontSize: 14, fontWeight: "800", color: h.temp > 0 ? "#fdba74" : "#bae6fd" }}>
                {Math.round(h.temp)}°
              </Text>
              <WindArrow dir={h.dir} size={12} color="rgba(255,255,255,0.8)" />
              <View style={[s.windPill, { backgroundColor: windColor(h.wind) }]}>
                <Text style={s.windPillText}>{Math.round(h.wind)}</Text>
              </View>
              {h.precipProb >= 20 && <Text style={{ fontSize: 10, color: "#bae6fd" }}>{h.precipProb}%</Text>}
            </View>
          );
        })}
      </ScrollView>
      <Text style={[s.fine, { marginTop: 6 }]}>
        {SOURCES.meteoblue}: Neuschnee cm/h · Temperatur · Windrichtung und -stärke km/h · Niederschlagswahrscheinlichkeit ab
        20 %
      </Text>
    </View>
  );
}

export default function SnowSection({ days, hours, nowIdx, status, elevation, snow, lat, lon, spotHeight }: Props) {
  const [selected, setSelected] = useState<string | null>(null);

  if (status !== "ok") {
    return (
      <View>
        <SectionTitle title="Schnee-Prognose" subtitle={`${SOURCES.meteoblue} · Neuschnee`} />
        <Pulse style={{ height: 180, borderRadius: 24, backgroundColor: "#c7d2fe" }} />
      </View>
    );
  }

  const maxDay = Math.max(5, ...days.map((d) => d.snow));
  const selDay = days.find((d) => d.date === selected) ?? days[0];
  const next72 = hours.slice(nowIdx, nowIdx + 72);

  return (
    <View>
      <SectionTitle
        title="Schnee-Prognose"
        subtitle={`${SOURCES.meteoblue} · geschätzter Neuschnee${elevation ? ` · Modellhöhe ${elevation} m` : ""}`}
      />
      <Gradient colors={SNOW_BG} style={s.box}>
        {/* flakes */}
        <View pointerEvents="none" style={StyleSheetAbs}>
          {Array.from({ length: 14 }).map((_, i) => (
            <Ionicons
              key={i}
              name="snow"
              size={8 + (i % 4) * 5}
              color="rgba(255,255,255,0.25)"
              style={{ position: "absolute", left: `${(i * 53) % 100}%`, top: `${(i * 37) % 90}%` }}
            />
          ))}
        </View>

        {snow?.current && <SnowDepth snow={snow} hours={hours} nowIdx={nowIdx} />}

        <View style={s.cols}>
          {days.map((d, i) => {
            const active = selDay?.date === d.date;
            return (
              <Pressable
                key={d.date}
                onPress={() => setSelected(d.date)}
                accessibilityLabel={`Stundenwerte für ${weekday(d.date, true)} anzeigen`}
                style={[s.col, active && s.colActive]}
              >
                <Text style={s.colDay}>{i === 0 ? "HEUTE" : weekday(d.date).toUpperCase()}</Text>
                <Picto code={d.pictocode} isDay size={26} />
                <View style={s.colBarBox}>
                  <View
                    style={[
                      s.colBar,
                      { height: Math.max(3, (d.snow / maxDay) * 70), opacity: d.snow < 0.5 ? 0.25 : 1 },
                    ]}
                  />
                </View>
                <Text style={s.colValue}>
                  {fmtCm(d.snow)}
                  <Text style={s.colUnit}>cm</Text>
                </Text>
                <Text style={s.colTemp}>
                  {Math.round(d.minTemp)}°/{Math.round(d.maxTemp)}°
                </Text>
              </Pressable>
            );
          })}
        </View>

        {selDay && <DayHours day={selDay} nowTime={hours[nowIdx]?.time} />}

        <View style={s.white}>
          <Text style={s.whiteTitle}>Nächste 72 Stunden</Text>
          <Text style={s.whiteSub}>{SOURCES.meteoblue} · Neuschnee cm/h · Temperatur</Text>
          <ComboChart
            height={180}
            data={next72.map((h) => ({ bar: h.snow, barColor: "#818cf8", line: h.temp }))}
            barTickColor="#6366f1"
            xLabel={(i) => {
              const h = next72[i].hour;
              return h === 0 ? weekday(next72[i].date) : h === 12 ? "12h" : "";
            }}
            zeroLine
          />
        </View>

        {lat != null && lon != null && <SnowlineChart lat={lat} lon={lon} spotHeight={spotHeight} forecast={hours} />}

        <Text style={s.fine}>Schätzung aus Niederschlag × Schneeanteil (1 mm ≈ 1 cm Neuschnee). Keine Schneehöhe.</Text>
      </Gradient>
    </View>
  );
}

const StyleSheetAbs = { position: "absolute", left: 0, right: 0, top: 0, bottom: 0 } as const;

const s = StyleSheet.create({
  box: { borderRadius: 24, padding: 14, gap: 14 },
  glass: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderRadius: 16,
    padding: 12,
  },
  caption: { fontSize: 10, fontWeight: "700", letterSpacing: 0.8, color: "rgba(255,255,255,0.6)", marginBottom: 4 },
  fine: { fontSize: 10, color: "rgba(255,255,255,0.45)" },
  cols: { flexDirection: "row", gap: 4 },
  col: {
    flex: 1,
    alignItems: "center",
    gap: 3,
    paddingVertical: 8,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  colActive: { backgroundColor: "rgba(255,255,255,0.25)", borderColor: "rgba(255,255,255,0.7)", borderWidth: 2 },
  colDay: { fontSize: 9, fontWeight: "700", color: "rgba(255,255,255,0.7)" },
  colBarBox: { height: 72, width: "100%", alignItems: "center", justifyContent: "flex-end" },
  colBar: { width: "55%", borderTopLeftRadius: 6, borderTopRightRadius: 6, backgroundColor: "#e0f2fe" },
  colValue: { fontSize: 14, fontWeight: "900", color: "#fff" },
  colUnit: { fontSize: 9, fontWeight: "500", color: "rgba(255,255,255,0.6)" },
  colTemp: { fontSize: 9, color: "rgba(255,255,255,0.6)" },
  dayTitle: { fontWeight: "800", color: "#fff", fontSize: 15 },
  dayStats: { fontSize: 11.5, color: "rgba(255,255,255,0.7)", marginTop: 2 },
  hour: {
    width: 56,
    alignItems: "center",
    gap: 4,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.05)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.1)",
  },
  hourNow: { backgroundColor: "rgba(255,255,255,0.25)", borderColor: "rgba(255,255,255,0.6)" },
  hourLabel: { fontSize: 11, fontWeight: "700", color: "rgba(255,255,255,0.8)" },
  snowPill: { borderRadius: 6, paddingHorizontal: 5, paddingVertical: 1 },
  snowPillText: { fontSize: 12, fontWeight: "800" },
  windPill: { borderRadius: 6, paddingHorizontal: 5 },
  windPillText: { fontSize: 12, fontWeight: "800", color: "#0f172a" },
  white: { backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 16, padding: 12 },
  whiteTitle: { fontWeight: "800", color: "#334155", fontSize: 15 },
  whiteSub: { fontSize: 11, color: "#64748b", marginBottom: 4 },
});
