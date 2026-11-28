import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Gradient from "@/components/Gradient";
import { useAuth } from "@/lib/auth";
import { useFavorites } from "@/lib/favorites";
import { useSpots } from "@/lib/spots";
import { C, OCEAN } from "@/lib/theme";
import type { Season, Spot } from "@/lib/types";

const SEASON_KEY = "windchecker-season";

function SeasonIcon({ season, color }: { season: Season; color?: string }) {
  return season === "winter" ? (
    <Ionicons name="snow" size={15} color={color ?? C.cyan} />
  ) : (
    <Ionicons name="sunny" size={15} color={color ?? "#fb923c"} />
  );
}

function SpotRow({ spot, showSeason }: { spot: Spot; showSeason?: boolean }) {
  const { isFavorite, toggle } = useFavorites();
  const fav = isFavorite(spot.id);
  return (
    <View style={s.row}>
      <Pressable
        style={({ pressed }) => [s.rowMain, pressed && { backgroundColor: C.chip }]}
        onPress={() => router.push({ pathname: "/spot/[id]", params: { id: String(spot.id) } })}
      >
        {showSeason && <SeasonIcon season={spot.season} />}
        <View style={{ flex: 1 }}>
          <Text style={s.rowName} numberOfLines={1}>
            {spot.name}
          </Text>
          {spot.description && spot.description !== spot.name ? (
            <Text style={s.rowDesc} numberOfLines={1}>
              {spot.description}
            </Text>
          ) : null}
        </View>
        <Ionicons name="chevron-forward" size={16} color={C.border} />
      </Pressable>
      <Pressable
        onPress={() => toggle(spot.id)}
        hitSlop={8}
        style={s.star}
        accessibilityLabel={fav ? `${spot.name} aus Favoriten entfernen` : `${spot.name} zu Favoriten hinzufügen`}
      >
        <Ionicons name={fav ? "star" : "star-outline"} size={20} color={fav ? C.amber : "#cbd5e1"} />
      </Pressable>
    </View>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <View style={s.label}>{typeof children === "string" ? <Text style={s.labelText}>{children}</Text> : children}</View>;
}

export default function Home() {
  const insets = useSafeAreaInsets();
  const { spots, error, reload } = useSpots();
  const { favorites, isFavorite } = useFavorites();
  const { logout } = useAuth();
  const [season, setSeasonState] = useState<Season>("summer");
  const [query, setQuery] = useState("");
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(SEASON_KEY).then((v) => (v === "winter" || v === "summer") && setSeasonState(v));
  }, []);
  const setSeason = (v: Season) => {
    setSeasonState(v);
    AsyncStorage.setItem(SEASON_KEY, v);
  };

  const all = spots ?? [];
  const counts = {
    summer: all.filter((x) => x.season === "summer").length,
    winter: all.filter((x) => x.season === "winter").length,
  };
  const q = query.trim().toLowerCase();
  const matches = (x: Spot) => !q || x.name.toLowerCase().includes(q) || (x.description ?? "").toLowerCase().includes(q);
  const favSpots = favorites.map((id) => all.find((x) => x.id === id)).filter((x): x is Spot => !!x && matches(x));
  const list = all.filter((x) => (q ? matches(x) : x.season === season) && !isFavorite(x.id));

  const onRefresh = async () => {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  };

  const askLogout = () =>
    Alert.alert("Abmelden?", "Beim nächsten Start wird wieder nach dem Passwort gefragt.", [
      { text: "Abbrechen", style: "cancel" },
      { text: "Abmelden", style: "destructive", onPress: logout },
    ]);

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.header}>
        <View style={s.brand}>
          <Gradient colors={OCEAN} style={s.logo}>
            <Ionicons name="flag" size={18} color="#fff" />
          </Gradient>
          <Text style={s.brandText}>Windchecker</Text>
        </View>
        <Pressable onPress={askLogout} hitSlop={10} accessibilityLabel="Abmelden">
          <Ionicons name="log-out-outline" size={22} color={C.textFaint} />
        </Pressable>
      </View>

      <View style={{ paddingHorizontal: 16, gap: 10 }}>
        <View style={s.seg}>
          {(["summer", "winter"] as Season[]).map((x) => {
            const on = season === x && !q;
            return (
              <Pressable key={x} onPress={() => setSeason(x)} style={[s.segItem, on && s.segOn]}>
                <SeasonIcon season={x} />
                <Text style={[s.segText, { color: on ? C.text : C.textMuted }]}>{x === "summer" ? "Sommer" : "Winter"}</Text>
                <Text style={s.segCount}>{counts[x]}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={s.search}>
          <Ionicons name="search" size={16} color={C.textFaint} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder="Spot suchen …"
            placeholderTextColor={C.textFaint}
            style={s.searchInput}
            autoCorrect={false}
          />
          {query ? (
            <Pressable onPress={() => setQuery("")} hitSlop={8} accessibilityLabel="Suche löschen">
              <Ionicons name="close" size={18} color={C.textFaint} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 8, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {!spots && !error && <ActivityIndicator style={{ marginTop: 40 }} />}
        {error && (
          <Pressable onPress={reload} style={{ padding: 24 }}>
            <Text style={{ color: "#dc2626", textAlign: "center" }}>{error}</Text>
            <Text style={{ color: C.textMuted, textAlign: "center", marginTop: 4 }}>Tippen zum Neuladen</Text>
          </Pressable>
        )}
        {spots && (
          <>
            {favSpots.length > 0 && (
              <>
                <Label>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                    <Ionicons name="star" size={12} color={C.amber} />
                    <Text style={s.labelText}>FAVORITEN</Text>
                  </View>
                </Label>
                {favSpots.map((x) => (
                  <SpotRow key={x.id} spot={x} showSeason />
                ))}
              </>
            )}
            <Label>{q ? `SUCHERGEBNISSE · ${list.length}` : season === "summer" ? "SOMMER-SPOTS" : "WINTER-SPOTS"}</Label>
            {list.length > 0 ? (
              list.map((x) => <SpotRow key={x.id} spot={x} showSeason={!!q} />)
            ) : (
              <Text style={{ paddingHorizontal: 12, color: C.textFaint }}>
                {q ? "Kein Spot gefunden." : "Alle Spots dieser Saison sind Favoriten."}
              </Text>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12 },
  brand: { flexDirection: "row", alignItems: "center", gap: 10 },
  logo: { width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  brandText: { fontSize: 20, fontWeight: "900", color: C.text, letterSpacing: -0.3 },
  seg: { flexDirection: "row", backgroundColor: "#e8edf3", borderRadius: 12, padding: 3 },
  segItem: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderRadius: 9 },
  segOn: { backgroundColor: "#fff", elevation: 2, shadowColor: "#000", shadowOpacity: 0.1, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  segText: { fontWeight: "800", fontSize: 14 },
  segCount: { fontSize: 12, color: C.textFaint },
  search: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#e8edf3", borderRadius: 12, paddingHorizontal: 12 },
  searchInput: { flex: 1, paddingVertical: 9, fontSize: 15, color: C.text },
  label: { marginTop: 18, marginBottom: 4, paddingHorizontal: 12 },
  labelText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.8, color: C.textFaint },
  row: { flexDirection: "row", alignItems: "center" },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, paddingLeft: 12, paddingRight: 6, borderRadius: 12 },
  rowName: { fontSize: 16, fontWeight: "700", color: C.text },
  rowDesc: { fontSize: 12, color: C.textFaint },
  star: { padding: 10 },
});
