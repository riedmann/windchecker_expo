import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ForecastSection from "@/components/ForecastSection";
import { SummerHero, WinterHero } from "@/components/Hero";
import HistoryStrip from "@/components/HistoryStrip";
import { ItemSection, Lightbox } from "@/components/MediaSections";
import RadarSection from "@/components/RadarMap";
import SnowSection from "@/components/SnowSection";
import { getMeteoblue, getSnow, getSpot } from "@/lib/api";
import { SOURCE_DETAILS } from "@/lib/sources";
import { useSpots } from "@/lib/spots";
import { C } from "@/lib/theme";
import type { Item, Spot } from "@/lib/types";
import { currentHourIndex, summarizeDays, toHours, type Hour, type SnowObservation } from "@/lib/weather";

type Nav = { id: string; label: string; icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"] };

export default function SpotScreen() {
  const insets = useSafeAreaInsets();
  const { id: idParam } = useLocalSearchParams<{ id: string }>();
  const id = Number(idParam);
  const { spots } = useSpots();

  const [spot, setSpot] = useState<Spot | null>(spots?.find((x) => x.id === id) ?? null);
  const [items, setItems] = useState<Item[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [refreshing, setRefreshing] = useState(false);

  const [hours, setHours] = useState<Hour[]>([]);
  const [nowIdx, setNowIdx] = useState(0);
  const [elevation, setElevation] = useState<number | undefined>();
  const [status, setStatus] = useState<"loading" | "ok" | "nopos" | "error">("loading");
  const [snow, setSnow] = useState<SnowObservation | null>(null);
  const [snowStatus, setSnowStatus] = useState<"loading" | "ok" | "error">("loading");
  const [lightbox, setLightbox] = useState<{ list: Item[]; index: number } | null>(null);

  // spot + items
  useEffect(() => {
    getSpot(id)
      .then((d) => {
        setSpot(d.spot);
        setItems(d.items);
        setLoadError(null);
      })
      .catch((e) => setLoadError(e?.message ?? "Fehler"))
      .finally(() => setRefreshing(false));
  }, [id, reloadKey]);

  const winter = spot?.season === "winter";
  const lat = spot?.latitude ?? null;
  const lon = spot?.longitude ?? null;

  // forecast (Meteoblue via website cache)
  useEffect(() => {
    if (!spot) return;
    if (lat == null || lon == null) return setStatus("nopos");
    getMeteoblue(lat, lon, spot.asl)
      .then((json) => {
        const h = toHours(json);
        if (!h.length) throw new Error("no data");
        setHours(h);
        setNowIdx(currentHourIndex(h, json.metadata?.utc_timeoffset ?? 1));
        setElevation(json.metadata?.height);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, [spot?.id, lat, lon, spot?.asl, reloadKey]);

  // measured snow depth (GeoSphere station) – winter spots only
  useEffect(() => {
    if (!spot || !winter || lat == null || lon == null) return;
    getSnow(lat, lon, spot.stationId)
      .then((d) => {
        setSnow(d);
        setSnowStatus("ok");
      })
      .catch(() => setSnowStatus("error"));
  }, [spot?.id, winter, lat, lon, spot?.stationId, reloadKey]);

  const days = useMemo(() => summarizeDays(hours), [hours]);

  // section navigation
  const scroll = useRef<ScrollView>(null);
  const offsets = useRef<Record<string, number>>({});
  const bodyY = useRef(0); // y of the sections container inside the scroll content
  const mark = (key: string) => ({ onLayout: (e: any) => (offsets.current[key] = e.nativeEvent.layout.y) });
  const jump = (key: string) =>
    scroll.current?.scrollTo({ y: Math.max(0, bodyY.current + (offsets.current[key] ?? 0) - 70), animated: true });

  if (!spot) {
    return (
      <View style={[s.center, { paddingTop: insets.top }]}>
        {loadError ? <Text style={{ color: "#dc2626" }}>{loadError}</Text> : <ActivityIndicator />}
      </View>
    );
  }

  const webcams = items.filter((i) => i.art === "image");
  const forecasts = items.filter((i) => i.art === "forecast");
  const reports = items.filter((i) => i.art === "report");

  const nav = [
    { id: "webcams", label: `Webcams · ${webcams.length}`, icon: "video" },
    winter && { id: "schnee", label: "Schnee", icon: "snowflake" },
    !winter && { id: "prognose", label: "Prognose", icon: "chart-bar" },
    { id: "radar", label: winter ? "Radar" : "Windkarte", icon: "map-marker-radius" },
    { id: "meteoswiss", label: "MeteoSwiss", icon: "weather-partly-rainy" },
    reports.length > 0 && { id: "report", label: "Reports", icon: "file-document-outline" },
    { id: "history", label: "History", icon: "history" },
  ].filter(Boolean) as Nav[];

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <ScrollView
        ref={scroll}
        stickyHeaderIndices={[2]}
        contentContainerStyle={{ paddingTop: 6, paddingBottom: insets.bottom + 32 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              setReloadKey((k) => k + 1);
            }}
          />
        }
      >
        <View style={s.top}>
          <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} hitSlop={10} style={s.back}>
            <Ionicons name="chevron-back" size={20} color={C.text} />
            <Text style={s.backText}>Spots</Text>
          </Pressable>
        </View>

        <View style={s.pad}>
          {winter ? (
            <WinterHero spot={spot} hours={hours} nowIdx={nowIdx} status={status} snow={snow} snowStatus={snowStatus} />
          ) : (
            <SummerHero spot={spot} hours={hours} nowIdx={nowIdx} today={days[0]} status={status} />
          )}
        </View>

        {/* sticky section nav */}
        <View style={s.navWrap}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.nav}>
            {nav.map((n) => (
              <Pressable key={n.id} onPress={() => jump(n.id)} style={s.navItem}>
                <MaterialCommunityIcons name={n.icon} size={15} color={C.textMuted} />
                <Text style={s.navText}>{n.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        </View>

        <View style={[s.pad, { gap: 28 }]} onLayout={(e) => (bodyY.current = e.nativeEvent.layout.y)}>
          <View {...mark("webcams")}>
            <ItemSection
              title="Webcams"
              subtitle="Live-Bilder rund um den Spot"
              items={webcams}
              variant="webcam"
              onOpen={(list, index) => setLightbox({ list, index })}
            />
          </View>

          {winter ? (
            <View {...mark("schnee")}>
              <SnowSection
                days={days}
                hours={hours}
                nowIdx={nowIdx}
                status={status}
                elevation={elevation}
                snow={snow}
                lat={lat}
                lon={lon}
                spotHeight={spot.asl ?? elevation}
              />
            </View>
          ) : (
            <View {...mark("prognose")}>
              <ForecastSection days={days} hours={hours} nowIdx={nowIdx} status={status} />
            </View>
          )}

          {lat != null && lon != null && (
            <View {...mark("radar")}>
              <RadarSection lat={lat} lon={lon} name={spot.name} winter={winter} />
            </View>
          )}

          <View {...mark("meteoswiss")}>
            <ItemSection
              title="MeteoSwiss & Prognosen"
              subtitle="Externe Prognosekarten und Modelle"
              items={forecasts}
              variant="forecast"
              onOpen={(list, index) => setLightbox({ list, index })}
            />
          </View>

          {reports.length > 0 && (
            <View {...mark("report")}>
              <ItemSection
                title="Reports"
                subtitle="Aktuelle Messwerte & Berichte"
                items={reports}
                variant="forecast"
                onOpen={(list, index) => setLightbox({ list, index })}
              />
            </View>
          )}

          <View {...mark("history")}>
            <HistoryStrip spotId={spot.id} />
          </View>

          <View style={s.sources}>
            <Text style={s.sourcesTitle}>Datenquellen & Wettermodelle</Text>
            {SOURCE_DETAILS.map((d) => (
              <Text key={d.name} style={s.credit}>
                <Text style={s.sourceLink} onPress={() => Linking.openURL(d.href)}>
                  {d.name}
                </Text>
                : {d.text}
              </Text>
            ))}
          </View>
        </View>
      </ScrollView>

      {lightbox && (
        <Lightbox
          list={lightbox.list.map((i) => ({ url: i.url, name: i.name, key: String(i.id) }))}
          index={lightbox.index}
          onClose={() => setLightbox(null)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  top: { paddingHorizontal: 10, paddingBottom: 6 },
  back: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", paddingVertical: 4, paddingRight: 8 },
  backText: { fontSize: 15, fontWeight: "700", color: C.text },
  pad: { paddingHorizontal: 14 },
  navWrap: { paddingVertical: 8, backgroundColor: "transparent" },
  nav: {
    gap: 4,
    marginHorizontal: 14,
    padding: 5,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.95)",
    elevation: 3,
    shadowColor: "#1f2687",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  navItem: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12 },
  navText: { fontSize: 13, fontWeight: "700", color: "#475569" },
  sources: { backgroundColor: "rgba(255,255,255,0.6)", borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, gap: 3 },
  sourcesTitle: { fontSize: 12, fontWeight: "600", color: C.textMuted, marginBottom: 2 },
  credit: { fontSize: 11, lineHeight: 15, color: C.textMuted },
  sourceLink: { fontWeight: "600", textDecorationLine: "underline" },
});
