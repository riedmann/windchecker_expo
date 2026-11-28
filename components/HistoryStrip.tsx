import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getHistoryImages } from "@/lib/api";
import { C, OCEAN, shadow } from "@/lib/theme";
import { shortDateTime } from "@/lib/weather";
import Gradient from "./Gradient";
import { Card, Pulse, SectionTitle } from "./ui";

type Img = { url: string; date: string };

/** cloudinary thumbnail */
export const thumb = (url: string, w = 520) => url.replace("/upload/", `/upload/w_${w},q_auto,f_auto/`);

export default function HistoryStrip({ spotId }: { spotId: number }) {
  const [images, setImages] = useState<Img[] | null>(null);

  useEffect(() => {
    getHistoryImages(spotId)
      .then(setImages)
      .catch(() => setImages([]));
  }, [spotId]);

  const open = () => router.push({ pathname: "/spot/[id]/history", params: { id: String(spotId) } });

  return (
    <View>
      <SectionTitle
        title="History"
        subtitle="Archivierte Webcam-Bilder"
        right={
          images && images.length > 0 ? (
            <Pressable onPress={open}>
              <Gradient colors={OCEAN} style={s.all}>
                <Text style={s.allText}>Alle {images.length} →</Text>
              </Gradient>
            </Pressable>
          ) : undefined
        }
      />
      {images === null && (
        <View style={{ flexDirection: "row", gap: 10 }}>
          {[0, 1].map((i) => (
            <Pulse key={i} style={{ height: 130, width: 210 }} />
          ))}
        </View>
      )}
      {images?.length === 0 && (
        <Card>
          <Text style={{ textAlign: "center", color: C.textMuted, padding: 16 }}>
            Für diesen Spot gibt es keine History-Bilder.
          </Text>
        </Card>
      )}
      {images && images.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -14 }} contentContainerStyle={{ gap: 10, paddingHorizontal: 14, paddingVertical: 4 }}>
          {images.slice(0, 16).map((img) => (
            <Pressable key={img.url} onPress={open} style={[s.card, shadow]}>
              <Image source={{ uri: thumb(img.url) }} style={StyleSheet.absoluteFill} resizeMode="cover" />
              <Text style={s.date}>{shortDateTime(Date.parse(img.date))}</Text>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  all: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 7 },
  allText: { color: "#fff", fontWeight: "800", fontSize: 13 },
  card: { width: 220, height: 135, borderRadius: 16, overflow: "hidden", backgroundColor: "#e2e8f0" },
  date: {
    position: "absolute",
    left: 8,
    bottom: 8,
    backgroundColor: "rgba(0,0,0,0.6)",
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    overflow: "hidden",
  },
});
