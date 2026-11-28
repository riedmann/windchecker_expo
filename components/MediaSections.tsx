import { Ionicons } from "@expo/vector-icons";
import { ReactNativeZoomableView } from "@openspacelabs/react-native-zoomable-view";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView } from "react-native-webview";
import { C, OCEAN, shadow } from "@/lib/theme";
import { clock, type SpotItem } from "@/lib/weather";
import Gradient from "./Gradient";
import { Card, SectionTitle } from "./ui";

/** webcam images are reloaded in this interval */
const REFRESH_MS = 5 * 60 * 1000;

const withBust = (url: string, tick: number) => url + (url.includes("?") ? "&" : "?") + "_wc=" + tick;

// hosts that refuse to be embedded → shown as link cards (same list as the website)
const NO_FRAME = ["search.ch", "srf.ch"];

export function hostOf(url: string) {
  const m = url.match(/^[a-z]+:\/\/([^/:?#]+)/i);
  return (m?.[1] ?? url).replace(/^www\./, "");
}

function ImageCard({
  item,
  tick,
  contain,
  onOpen,
  onFail,
}: {
  item: SpotItem;
  tick: number;
  contain: boolean;
  onOpen: () => void;
  onFail: () => void;
}) {
  const [loaded, setLoaded] = useState(false);
  return (
    <Pressable onPress={onOpen} style={[s.imgCard, shadow]}>
      <View style={[contain ? s.aspectForecast : s.aspectWebcam, { backgroundColor: contain ? "#fff" : "#e2e8f0" }]}>
        {!loaded && <ActivityIndicator style={StyleSheet.absoluteFill} color={C.textFaint} />}
        <Image
          source={{ uri: withBust(item.url, tick) }}
          resizeMode={contain ? "contain" : "cover"}
          onLoad={() => setLoaded(true)}
          onError={onFail}
          style={[StyleSheet.absoluteFill, contain && { margin: 6 }]}
        />
      </View>
      <Gradient colors={["rgba(0,0,0,0)", "rgba(0,0,0,0.7)"]} direction="vertical" style={s.imgFooter}>
        <Text style={s.imgName} numberOfLines={1}>
          {item.name}
        </Text>
        <Ionicons name="expand" size={16} color="#fff" />
      </Gradient>
      {!contain && (
        <View style={s.live}>
          <View style={s.liveDot} />
          <Text style={s.liveText}>LIVE</Text>
        </View>
      )}
    </Pressable>
  );
}

function LinkCard({ item, offline }: { item: SpotItem; offline?: boolean }) {
  return (
    <Pressable onPress={() => Linking.openURL(item.url)} style={[s.linkCard, shadow]}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Text style={s.linkName} numberOfLines={1}>
            {item.name}
          </Text>
          {offline && <Text style={s.offline}>OFFLINE</Text>}
        </View>
        <Text style={s.linkHost} numberOfLines={1}>
          {hostOf(item.url)}
        </Text>
      </View>
      <Gradient colors={OCEAN} style={s.linkIcon}>
        <Ionicons name="open-outline" size={18} color="#fff" />
      </Gradient>
    </Pressable>
  );
}

function IframeCard({ item }: { item: SpotItem }) {
  return (
    <Card style={{ padding: 0, overflow: "hidden" }}>
      <View style={s.frameHead}>
        <Text style={s.linkName} numberOfLines={1}>
          {item.name}
        </Text>
        <Pressable onPress={() => Linking.openURL(item.url)} hitSlop={8}>
          <Text style={{ fontSize: 12, color: "#2563eb" }}>{hostOf(item.url)} ↗</Text>
        </Pressable>
      </View>
      <WebView
        source={{ uri: item.url }}
        style={{ height: 460, backgroundColor: "#fff" }}
        nestedScrollEnabled
        startInLoadingState
        setSupportMultipleWindows={false}
      />
    </Card>
  );
}

type Props = {
  title: string;
  subtitle?: string;
  items: SpotItem[];
  variant: "webcam" | "forecast";
  onOpen: (list: SpotItem[], index: number) => void;
};

export function ItemSection({ title, subtitle, items, variant, onOpen }: Props) {
  const [tick, setTick] = useState(() => Date.now());
  const [failed, setFailed] = useState<Set<number>>(new Set());

  useEffect(() => {
    const t = setInterval(() => setTick(Date.now()), REFRESH_MS);
    return () => clearInterval(t);
  }, []);

  const unique = items.filter((i, idx) => items.findIndex((j) => j.url === i.url) === idx);
  const canFrame = (i: SpotItem) => !NO_FRAME.some((h) => hostOf(i.url).endsWith(h));
  const images = unique.filter((i) => i.type === "image" && !failed.has(i.id));
  const offline = unique.filter((i) => i.type === "image" && failed.has(i.id));
  const frames = unique.filter((i) => i.type === "iframe" && canFrame(i));
  const links = unique.filter((i) => i.type === "Link" || (i.type === "iframe" && !canFrame(i)));

  return (
    <View>
      <SectionTitle
        title={title}
        subtitle={subtitle}
        right={
          variant === "webcam" ? (
            <Pressable
              onPress={() => {
                setFailed(new Set());
                setTick(Date.now());
              }}
              style={[s.refresh, shadow]}
              accessibilityLabel="Webcams neu laden (automatisch alle 5 Min.)"
            >
              <Ionicons name="refresh" size={14} color={C.textMuted} />
              <Text style={s.refreshText}>{clock(tick)}</Text>
            </Pressable>
          ) : undefined
        }
      />
      {items.length === 0 && (
        <Card>
          <Text style={{ textAlign: "center", color: C.textMuted, padding: 16 }}>Keine Einträge vorhanden</Text>
        </Card>
      )}
      <View style={{ gap: 12 }}>
        {images.map((i, idx) => (
          <ImageCard
            key={i.id}
            item={i}
            tick={tick}
            contain={variant === "forecast"}
            onOpen={() => onOpen(images, idx)}
            onFail={() => setFailed((f) => new Set(f).add(i.id))}
          />
        ))}
        {frames.map((i) => (
          <IframeCard key={i.id} item={i} />
        ))}
        {links.map((i) => (
          <LinkCard key={i.id} item={i} />
        ))}
        {offline.map((i) => (
          <LinkCard key={i.id} item={i} offline />
        ))}
      </View>
    </View>
  );
}

/** Fullscreen images: swipe left/right, pinch to zoom. */
export function Lightbox({
  list,
  index,
  onClose,
}: {
  list: { url: string; name: string; key: string }[];
  index: number;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [i, setI] = useState(index);
  const ref = useRef<FlatList>(null);
  const [bust] = useState(() => Date.now());
  const go = (d: number) => {
    const n = (i + d + list.length) % list.length;
    ref.current?.scrollToIndex({ index: n, animated: true });
    setI(n);
  };
  const item = list[i];

  return (
    <Modal visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={s.lbBg}>
        <FlatList
          ref={ref}
          data={list}
          horizontal
          pagingEnabled
          initialScrollIndex={index}
          getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
          keyExtractor={(x) => x.key}
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={(e) => setI(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item: it }) => (
            <View style={{ width, height }}>
              <ReactNativeZoomableView maxZoom={4} minZoom={1} initialZoom={1} bindToBorders disablePanOnInitialZoom>
                <Image source={{ uri: withBust(it.url, bust) }} resizeMode="contain" style={{ width, height: height * 0.8 }} />
              </ReactNativeZoomableView>
            </View>
          )}
        />
        <Pressable onPress={onClose} style={[s.lbClose, { top: insets.top + 16 }]} hitSlop={12} accessibilityLabel="Schließen">
          <Ionicons name="close" size={30} color="#fff" />
        </Pressable>
        {list.length > 1 && (
          <>
            <Pressable style={[s.lbNav, { left: 12 }]} onPress={() => go(-1)} accessibilityLabel="Vorheriges Bild">
              <Ionicons name="chevron-back" size={24} color="#fff" />
            </Pressable>
            <Pressable style={[s.lbNav, { right: 12 }]} onPress={() => go(1)} accessibilityLabel="Nächstes Bild">
              <Ionicons name="chevron-forward" size={24} color="#fff" />
            </Pressable>
          </>
        )}
        <View style={[s.lbCaption, { bottom: insets.bottom + 28 }]} pointerEvents="none">
          <Text style={s.lbName}>
            {item?.name}
            {list.length > 1 && (
              <Text style={{ fontWeight: "400", color: "rgba(255,255,255,0.5)", fontSize: 14 }}>
                {"  "}
                {i + 1} / {list.length}
              </Text>
            )}
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  imgCard: { borderRadius: 18, overflow: "hidden", backgroundColor: "#e2e8f0" },
  aspectWebcam: { aspectRatio: 16 / 9 },
  aspectForecast: { aspectRatio: 4 / 3 },
  imgFooter: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 14,
    paddingTop: 22,
    paddingBottom: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  imgName: { color: "#fff", fontWeight: "800", fontSize: 15, flex: 1 },
  live: {
    position: "absolute",
    left: 10,
    top: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(0,0,0,0.5)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#ef4444" },
  liveText: { color: "#fff", fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  linkCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
    borderRadius: 18,
    backgroundColor: "#fff",
  },
  linkName: { fontWeight: "800", color: C.text, fontSize: 15, flexShrink: 1 },
  linkHost: { fontSize: 12, color: C.textMuted },
  linkIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  offline: {
    fontSize: 9,
    fontWeight: "700",
    color: C.textMuted,
    backgroundColor: C.chip,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  frameHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 12, gap: 8 },
  refresh: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  refreshText: { fontSize: 12, fontWeight: "700", color: C.textMuted },
  lbBg: { flex: 1, backgroundColor: "rgba(2,6,23,0.96)", justifyContent: "center" },
  lbClose: { position: "absolute", right: 18, top: 44 },
  lbNav: {
    position: "absolute",
    top: "50%",
    marginTop: -24,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(0,0,0,0.6)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  lbCaption: { position: "absolute", bottom: 36, left: 0, right: 0, alignItems: "center" },
  lbName: { color: "#fff", fontSize: 17, fontWeight: "800" },
});
