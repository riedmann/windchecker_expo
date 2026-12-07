import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { C, OCEAN, shadow } from "@/lib/theme";
import { useUnit } from "@/lib/units";
import { compass, weekday, windColor, type DaySummary, type Hour } from "@/lib/weather";
import { ComboChart } from "./charts";
import Gradient from "./Gradient";
import Picto from "./Picto";
import { Card, Pulse, SectionTitle, UnitToggle, WindArrow } from "./ui";
import { SOURCES } from "@/lib/sources";

/** km/h threshold from which the chart marks wind as "Wing Alarm" (~10 kn) */
const KITE_KMH = 18;

type Props = { days: DaySummary[]; hours: Hour[]; nowIdx: number; status: string };

function DayCard({
  active,
  onPress,
  children,
  bottom,
}: {
  active: boolean;
  onPress: () => void;
  children: React.ReactNode;
  bottom?: string;
}) {
  const inner = (
    <>
      {children}
      {bottom && <View style={[s.dayBar, { backgroundColor: bottom }]} />}
    </>
  );
  return (
    <Pressable onPress={onPress} style={[s.dayCard, shadow]}>
      {active ? (
        <Gradient colors={OCEAN} style={s.dayInner}>
          {inner}
        </Gradient>
      ) : (
        <View style={[s.dayInner, { backgroundColor: "#fff" }]}>{inner}</View>
      )}
    </Pressable>
  );
}

export default function ForecastSection({ days, hours, nowIdx, status }: Props) {
  const { speed, label, unit } = useUnit();
  const [sel, setSel] = useState<string>("week");
  useEffect(() => {
    if (days.length && sel !== "week" && !days.find((d) => d.date === sel)) setSel("week");
  }, [days, sel]);

  if (status !== "ok") {
    return (
      <View>
        <SectionTitle title="Wind-Prognose" subtitle={`${SOURCES.meteoblue} · 7 Tage`} />
        <Card>
          {status === "loading" ? (
            <Pulse style={{ height: 220 }} />
          ) : (
            <Text style={{ textAlign: "center", color: C.textMuted, padding: 24 }}>Keine Prognose verfügbar.</Text>
          )}
        </Card>
      </View>
    );
  }

  const now = hours[nowIdx];
  const kiteLine = unit === "kn" ? KITE_KMH / 1.852 : KITE_KMH;
  const data =
    sel === "week"
      ? hours.slice(nowIdx).filter((h) => h.hour % 2 === 0 && h.hour >= 6 && h.hour <= 22)
      : hours.filter((h) => h.date === sel && h.hour >= 6 && h.hour <= 22);
  const conv = (kmh: number) => (unit === "kn" ? kmh / 1.852 : kmh);

  const separators = data.map((h, i) => (i > 0 && h.date !== data[i - 1].date ? i : -1)).filter((i) => i > 0);
  const nowIndex =
    sel === now?.date
      ? data.reduce((best, h, i) => (Math.abs(h.hour - now.hour) < Math.abs(data[best].hour - now.hour) ? i : best), 0)
      : undefined;
  const selDay = days.find((d) => d.date === sel);
  const fg = (active: boolean) => ({ color: active ? "#fff" : C.text });

  return (
    <View>
      <SectionTitle title="Wind-Prognose" subtitle={`${SOURCES.meteoblue} · stündlich · 7 Tage`} right={<UnitToggle />} />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.days} style={s.daysScroll}>
        <DayCard active={sel === "week"} onPress={() => setSel("week")}>
          <Text style={[s.dayLabel, fg(sel === "week")]}>ÜBERSICHT</Text>
          <Text style={[s.dayValue, fg(sel === "week")]}>7 Tage</Text>
          <Text style={[s.dayMeta, fg(sel === "week")]}>alle 2 h</Text>
        </DayCard>
        {days.map((d, i) => {
          const active = sel === d.date;
          return (
            <DayCard key={d.date} active={active} onPress={() => setSel(d.date)} bottom={windColor(d.maxWind)}>
              <View style={s.dayHead}>
                <Text style={[s.dayLabel, fg(active)]}>
                  {i === 0 ? "HEUTE" : `${weekday(d.date).toUpperCase()} ${d.date.slice(8)}.`}
                </Text>
                <Picto code={d.pictocode} isDay size={26} />
              </View>
              <Text style={[s.dayValue, fg(active)]}>
                {speed(d.maxWind)}
                <Text style={s.dayUnit}> {label}</Text>
              </Text>
              <View style={s.dayDir}>
                <WindArrow dir={d.maxHour.dir} size={11} color={active ? "#fff" : C.text} />
                <Text style={[s.dayMeta, fg(active)]}>
                  {compass(d.maxHour.dir)} · {Math.round(d.minTemp)}°/{Math.round(d.maxTemp)}°
                </Text>
              </View>
            </DayCard>
          );
        })}
      </ScrollView>

      <Card>
        <View style={s.chartHead}>
          <Text style={s.chartTitle}>{selDay ? weekday(selDay.date, true) : "Nächste 7 Tage"}</Text>
          {selDay && (
            <Text style={s.chartMeta}>
              Max <Text style={{ fontWeight: "800", color: windColor(selDay.maxWind) }}>{speed(selDay.maxWind)} {label}</Text> um{" "}
              {selDay.maxHour.hour} Uhr · Regen {selDay.precip.toFixed(1)} mm
            </Text>
          )}
        </View>
        <ComboChart
          height={230}
          data={data.map((h) => ({ bar: conv(h.wind), barColor: windColor(h.wind), line: h.temp }))}
          xLabel={(i) =>
            sel === "week"
              ? i === 0 || separators.includes(i)
                ? weekday(data[i].date)
                : ""
              : data[i].hour % 2 === 0
                ? String(data[i].hour)
                : ""
          }
          separators={separators}
          nowIndex={nowIndex}
          hLine={{ value: kiteLine, color: C.emerald, label: "Wing Alarm" }}
        />

        {sel !== "week" && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.hours}>
            {data.map((h, i) => (
              <View key={h.time} style={[s.hour, i === nowIndex && s.hourNow]}>
                <Text style={s.hourLabel}>{h.hour}h</Text>
                <Picto code={h.pictocode} isDay={h.isDay} size={26} />
                <WindArrow dir={h.dir} size={16} color={C.blue700} />
                <View style={[s.pill, { backgroundColor: windColor(h.wind) }]}>
                  <Text style={s.pillText}>{speed(h.wind)}</Text>
                </View>
                <Text style={{ color: C.orange, fontSize: 12 }}>{Math.round(h.temp)}°</Text>
                {h.precipProb >= 30 && <Text style={{ fontSize: 10, color: C.blue }}>{h.precipProb}%</Text>}
              </View>
            ))}
          </ScrollView>
        )}

        <View style={s.legend}>
          {[0, 8, 15, 22, 30, 40, 50].map((v, i, arr) => (
            <View key={v} style={s.legendItem}>
              <View style={[s.dot, { backgroundColor: windColor(v) }]} />
              <Text style={s.legendText}>
                {arr[i + 1] ? `${speed(v)}–${speed(arr[i + 1])}` : `${speed(v)}+`} {label}
              </Text>
            </View>
          ))}
          <View style={s.legendItem}>
            <View style={{ width: 14, height: 2, backgroundColor: C.orange }} />
            <Text style={s.legendText}>Temperatur</Text>
          </View>
        </View>
      </Card>
    </View>
  );
}

const s = StyleSheet.create({
  daysScroll: { marginHorizontal: -14, marginBottom: 12 },
  days: { gap: 10, paddingHorizontal: 14, paddingVertical: 4 },
  dayCard: { width: 112, borderRadius: 16, backgroundColor: "#fff" },
  dayInner: { borderRadius: 16, padding: 10, minHeight: 86, overflow: "hidden" },
  dayHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  dayLabel: { fontSize: 11, fontWeight: "700", opacity: 0.7 },
  dayValue: { fontSize: 18, fontWeight: "900" },
  dayUnit: { fontSize: 11, fontWeight: "500" },
  dayMeta: { fontSize: 11, opacity: 0.7 },
  dayDir: { flexDirection: "row", alignItems: "center", gap: 3 },
  dayBar: { position: "absolute", left: 0, right: 0, bottom: 0, height: 5 },
  chartHead: { marginBottom: 4, paddingHorizontal: 2 },
  chartTitle: { fontWeight: "800", color: "#334155", fontSize: 15 },
  chartMeta: { fontSize: 12, color: C.textMuted },
  hours: { gap: 4, paddingTop: 10 },
  hour: {
    width: 50,
    alignItems: "center",
    gap: 3,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderWidth: 1,
    borderColor: "#f1f5f9",
  },
  hourNow: { backgroundColor: "#ecfeff", borderColor: "#67e8f9" },
  hourLabel: { fontSize: 11, fontWeight: "700", color: C.textMuted },
  pill: { borderRadius: 6, paddingHorizontal: 5 },
  pillText: { fontSize: 12, fontWeight: "800", color: "#0f172a" },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, rowGap: 4, marginTop: 12 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  legendText: { fontSize: 10.5, color: C.textMuted },
});
