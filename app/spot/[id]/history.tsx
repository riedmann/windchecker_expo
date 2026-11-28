import { Ionicons } from "@expo/vector-icons";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { thumb } from "@/components/HistoryStrip";
import { Lightbox } from "@/components/MediaSections";
import { getHistoryImages } from "@/lib/api";
import { useSpots } from "@/lib/spots";
import { C, shadow } from "@/lib/theme";
import { shortDateTime } from "@/lib/weather";

type Img = { url: string; date: string };

/** All archived webcam images of a spot (cloudinary), newest first. */
export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { spots } = useSpots();
  const spot = spots?.find((x) => x.id === Number(id));
  const [images, setImages] = useState<Img[] | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  useEffect(() => {
    getHistoryImages(Number(id))
      .then(setImages)
      .catch(() => setImages([]));
  }, [id]);

  return (
    <View style={{ flex: 1, paddingTop: insets.top }}>
      <View style={s.header}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={s.back}>
          <Ionicons name="chevron-back" size={20} color={C.text} />
          <Text style={s.backText}>{spot?.name ?? "Zurück"}</Text>
        </Pressable>
        {images && <Text style={s.count}>{images.length} Bilder</Text>}
      </View>
      <Text style={s.title}>History</Text>

      {images === null ? (
        <ActivityIndicator style={{ marginTop: 40 }} />
      ) : images.length === 0 ? (
        <Text style={{ textAlign: "center", color: C.textMuted, marginTop: 40 }}>Keine historischen Bilder vorhanden</Text>
      ) : (
        <FlatList
          data={images}
          keyExtractor={(x) => x.url}
          contentContainerStyle={{ padding: 14, gap: 12, paddingBottom: insets.bottom + 24 }}
          renderItem={({ item, index }) => (
            <Pressable onPress={() => setOpen(index)} style={[s.card, shadow]}>
              <Image source={{ uri: thumb(item.url, 900) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <Text style={s.date}>{shortDateTime(Date.parse(item.date))} Uhr</Text>
            </Pressable>
          )}
        />
      )}
      {open !== null && images && (
        <Lightbox
          list={images.map((x) => ({ url: x.url, name: shortDateTime(Date.parse(x.date)) + " Uhr", key: x.url }))}
          index={open}
          onClose={() => setOpen(null)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, paddingTop: 10 },
  back: { flexDirection: "row", alignItems: "center", paddingVertical: 4 },
  backText: { fontSize: 15, fontWeight: "700", color: C.text },
  count: { fontSize: 13, fontWeight: "700", color: C.textMuted, paddingRight: 6 },
  title: { fontSize: 26, fontWeight: "900", color: C.blue700, paddingHorizontal: 14, marginTop: 6 },
  card: { aspectRatio: 16 / 10, borderRadius: 18, overflow: "hidden", backgroundColor: "#e2e8f0" },
  date: {
    position: "absolute",
    left: 10,
    bottom: 10,
    backgroundColor: "rgba(0,0,0,0.6)",
    color: "#fff",
    fontSize: 12,
    fontWeight: "700",
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
    overflow: "hidden",
  },
});
