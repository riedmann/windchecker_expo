import { Ionicons } from "@expo/vector-icons";
import { StyleSheet, Text, View } from "react-native";
import { SUMMER_HERO, WINTER_HERO } from "@/lib/theme";
import { useUnit } from "@/lib/units";
import {
  bft,
  clock,
  compass,
  fmtCm,
  projectSnowDepth,
  snowLabel,
  snowSum,
  windColor,
  windLabel,
  type DaySummary,
  type Hour,
  type SnowObservation,
  type Spot,
} from "@/lib/weather";
import Gradient from "./Gradient";
import Picto from "./Picto";
import { Chip, FavoriteButton, Pulse, UnitToggle, WindArrow } from "./ui";
import { SOURCES } from "@/lib/sources";

type Status = "loading" | "ok" | "nopos" | "error";

function Title({ spot }: { spot: Spot }) {
  return (
    <View>
      <View style={s.nameRow}>
        <Text style={s.name} numberOfLines={1}>
          {spot.name}
        </Text>
        <FavoriteButton spotId={spot.id} name={spot.name} />
      </View>
      <View style={s.meta}>
        {spot.description && spot.description !== spot.name ? <Text style={s.desc}>{spot.description}</Text> : null}
        {spot.latitude != null && spot.longitude != null && (
          <Text style={s.coords}>
            <Ionicons name="location-sharp" size={11} /> {Number(spot.latitude).toFixed(3)}°N ·{" "}
            {Number(spot.longitude).toFixed(3)}°E
          </Text>
        )}
      </View>
    </View>
  );
}

/** Compact header for summer spots: name + current wind and weather. */
export function SummerHero({
  spot,
  hours,
  nowIdx,
  today,
  status,
}: {
  spot: Spot;
  hours: Hour[];
  nowIdx: number;
  today?: DaySummary;
  status: Status;
}) {
  const { speed, label } = useUnit();
  const now = hours[nowIdx];

  return (
    <Gradient colors={SUMMER_HERO} style={s.hero}>
      <View style={[s.glow, { backgroundColor: "rgba(34,211,238,0.07)" }]} />
      <Title spot={spot} />
      <Text style={[s.source, { marginTop: -6 }]}>Daten: {SOURCES.meteoblue}</Text>

      {now ? (
        <View style={{ gap: 12 }}>
          <View style={s.row}>
            <View style={[s.bubble, { backgroundColor: windColor(now.wind), shadowColor: windColor(now.wind) }]}>
              <WindArrow dir={now.dir} size={22} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.big}>
                {speed(now.wind)}
                <Text style={s.bigUnit}> {label}</Text>
              </Text>
              <Text style={s.small}>
                {windLabel(now.wind)} · aus {compass(now.dir)}
              </Text>
            </View>
            <View style={s.row}>
              <Picto code={now.pictocode} isDay={now.isDay} size={40} />
              <View>
                <Text style={s.temp}>{Math.round(now.temp)}°</Text>
                <Text style={s.small}>gefühlt {Math.round(now.felt)}°</Text>
              </View>
            </View>
          </View>
          <View style={s.chips}>
            <Chip label="Bft" value={String(bft(now.wind))} />
            {today && <Chip label="Max heute" value={`${speed(today.maxWind)} · ${today.maxHour.hour}h`} />}
            <Chip label="Regen" value={`${now.precipProb}%`} />
            <View style={{ marginLeft: "auto", justifyContent: "center" }}>
              <UnitToggle dark />
            </View>
          </View>
        </View>
      ) : (
        <Placeholder status={status} />
      )}
    </Gradient>
  );
}

/** Compact header for winter spots: measured snow depth, fresh snow and depth outlook. */
export function WinterHero({
  spot,
  hours,
  nowIdx,
  status,
  snow,
  snowStatus,
}: {
  spot: Spot;
  hours: Hour[];
  nowIdx: number;
  status: Status;
  snow: SnowObservation | null;
  snowStatus: "loading" | "ok" | "error";
}) {
  const now = hours[nowIdx];
  const depth = snow?.current?.snow ?? null;
  const projection = depth != null && hours.length ? projectSnowDepth(depth, hours, nowIdx) : [];
  const in3d = projection[72 - 1]?.depth;
  const in7d = projection[projection.length - 1]?.depth;
  const s24 = snowSum(hours, nowIdx, 24);
  const change = snow?.change24h;

  return (
    <Gradient colors={WINTER_HERO} style={s.hero}>
      <View style={[s.glow, { backgroundColor: "rgba(125,211,252,0.08)" }]} />
      <Title spot={spot} />

      <View style={s.row}>
        <View style={[s.bubble, { backgroundColor: "#fff", shadowColor: "#fff" }]}>
          <Ionicons name="snow" size={24} color="#4338ca" />
        </View>
        {snowStatus === "loading" ? (
          <Pulse style={{ height: 40, width: 140, backgroundColor: "rgba(255,255,255,0.1)" }} />
        ) : depth != null ? (
          <View style={{ flex: 1 }}>
            <View style={s.row}>
              <Text style={s.big}>
                {Math.round(depth)}
                <Text style={s.bigUnit}> cm</Text>
              </Text>
              {change != null && change !== 0 && (
                <View style={[s.trend, { backgroundColor: change > 0 ? "#7dd3fc" : "#fcd34d" }]}>
                  <Ionicons name={change > 0 ? "trending-up" : "trending-down"} size={12} color="#0f172a" />
                  <Text style={s.trendText}>
                    {change > 0 ? "+" : ""}
                    {change} cm/24 h
                  </Text>
                </View>
              )}
            </View>
            {snow?.station && snow.current && (
              <Text style={s.small}>
                Gemessen: {snow.station.name} ({snow.station.altitude} m) · {clock(snow.current.t)} Uhr · GeoSphere Austria
              </Text>
            )}
          </View>
        ) : (
          <Text style={[s.small, { flex: 1 }]}>
            {snowStatus === "error" ? "Messdaten nicht verfügbar" : "Keine Messstation in der Nähe"}
          </Text>
        )}
        {now && (
          <View style={s.row}>
            <Picto code={now.pictocode} isDay={now.isDay} size={38} />
            <Text style={s.temp}>{Math.round(now.temp)}°</Text>
          </View>
        )}
      </View>

      {status === "ok" ? (
        <View style={s.chips}>
          <Chip label="Neuschnee 24 h" value={`${fmtCm(s24)} cm`} strong />
          <Chip label="3 Tage" value={`${fmtCm(snowSum(hours, nowIdx, 72))} cm`} />
          <Chip label="7 Tage" value={`${fmtCm(snowSum(hours, nowIdx, 24 * 7))} cm`} />
          {depth != null && in7d != null && (
            <Chip label="Schneehöhe in 3 / 7 T." value={`≈ ${Math.round(in3d ?? depth)} / ${Math.round(in7d)} cm`} />
          )}
        </View>
      ) : (
        <Placeholder status={status} />
      )}
      {status === "ok" && <Text style={s.small}>{snowLabel(s24)}</Text>}
      {status === "ok" && (
        <Text style={s.source}>
          Neuschnee-Prognose: {SOURCES.meteoblue}
          {depth != null && " · Schneehöhe-Prognose = Messung + Neuschnee − Schmelze"}
        </Text>
      )}
    </Gradient>
  );
}

function Placeholder({ status }: { status: Status }) {
  if (status === "loading") return <Pulse style={{ height: 48, backgroundColor: "rgba(255,255,255,0.1)" }} />;
  return (
    <Text style={s.small}>
      {status === "nopos" ? "Keine Position hinterlegt – keine Wetterdaten." : "Wetterdaten konnten nicht geladen werden."}
    </Text>
  );
}

const s = StyleSheet.create({
  hero: { borderRadius: 24, paddingHorizontal: 18, paddingVertical: 16, gap: 14 },
  glow: { position: "absolute", right: -60, top: -80, width: 220, height: 220, borderRadius: 110 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  name: { fontSize: 30, fontWeight: "900", color: "#fff", letterSpacing: -0.5, flexShrink: 1 },
  meta: { flexDirection: "row", flexWrap: "wrap", columnGap: 10, marginTop: 2 },
  desc: { fontSize: 13, color: "rgba(255,255,255,0.7)" },
  coords: { fontSize: 11, color: "rgba(255,255,255,0.5)", alignSelf: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  bubble: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    elevation: 8,
  },
  big: { fontSize: 38, fontWeight: "900", color: "#fff", lineHeight: 42 },
  bigUnit: { fontSize: 14, fontWeight: "600", color: "rgba(255,255,255,0.6)" },
  temp: { fontSize: 24, fontWeight: "800", color: "#fff" },
  small: { fontSize: 12, color: "rgba(255,255,255,0.6)" },
  source: { fontSize: 10, color: "rgba(255,255,255,0.45)" },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  trend: { flexDirection: "row", alignItems: "center", gap: 3, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  trendText: { fontSize: 11, fontWeight: "800", color: "#0f172a" },
});
