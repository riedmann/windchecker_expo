import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";
import { C, OCEAN } from "@/lib/theme";
import { useFavorites } from "@/lib/favorites";
import { useUnit, type Unit } from "@/lib/units";
import Gradient from "./Gradient";

export function SectionTitle({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <View style={s.titleRow}>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{title}</Text>
        {subtitle ? <Text style={s.subtitle}>{subtitle}</Text> : null}
      </View>
      {right}
    </View>
  );
}

/** glass chip on dark hero backgrounds */
export function Chip({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <View style={[s.chip, strong && s.chipStrong]}>
      <Text style={s.chipLabel}>{label}</Text>
      <Text style={s.chipValue}>{value}</Text>
    </View>
  );
}

/** arrow pointing where the wind blows to (dir = where it comes from) */
export function WindArrow({ dir, size = 14, color = "#0f172a" }: { dir: number; size?: number; color?: string }) {
  return (
    <View style={{ transform: [{ rotate: `${dir}deg` }] }}>
      <Ionicons name="arrow-down" size={size} color={color} />
    </View>
  );
}

/** two or more options, the active one in the ocean gradient */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  dark,
  style,
}: {
  options: [T, string][];
  value: T;
  onChange: (v: T) => void;
  dark?: boolean;
  style?: ViewStyle;
}) {
  return (
    <View style={[s.seg, dark ? s.segDark : s.segLight, style]}>
      {options.map(([v, label]) => {
        const active = v === value;
        const text = (
          <Text style={[s.segText, { color: active ? "#fff" : dark ? "rgba(255,255,255,0.6)" : C.textMuted }]}>
            {label}
          </Text>
        );
        return (
          <Pressable key={v} onPress={() => onChange(v)} accessibilityRole="button" accessibilityState={{ selected: active }}>
            {active ? (
              <Gradient colors={OCEAN} style={s.segItem}>
                {text}
              </Gradient>
            ) : (
              <View style={s.segItem}>{text}</View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function UnitToggle({ dark }: { dark?: boolean }) {
  const { unit, setUnit } = useUnit();
  return (
    <Segmented<Unit>
      dark={dark}
      options={[
        ["kmh", "km/h"],
        ["kn", "Knoten"],
      ]}
      value={unit}
      onChange={setUnit}
    />
  );
}

export function FavoriteButton({ spotId, name, size = 24 }: { spotId: number; name: string; size?: number }) {
  const { isFavorite, toggle } = useFavorites();
  const fav = isFavorite(spotId);
  return (
    <Pressable
      onPress={() => toggle(spotId)}
      hitSlop={10}
      accessibilityLabel={fav ? `${name} aus Favoriten entfernen` : `${name} zu Favoriten hinzufügen`}
    >
      <Ionicons name={fav ? "star" : "star-outline"} size={size} color={fav ? C.amber : "rgba(255,255,255,0.6)"} />
    </Pressable>
  );
}

/** white rounded card (glass-dark on the website) */
export function Card({ style, children }: { style?: ViewStyle | ViewStyle[]; children: React.ReactNode }) {
  return <View style={[s.card, style as any]}>{children}</View>;
}

export function Pulse({ style }: { style?: ViewStyle }) {
  return <View style={[{ backgroundColor: "rgba(148,163,184,0.25)", borderRadius: 14 }, style]} />;
}

const s = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12, marginBottom: 12 },
  title: { fontSize: 24, fontWeight: "900", color: C.blue700, letterSpacing: -0.3 },
  subtitle: { fontSize: 13, color: C.textMuted, marginTop: 1 },
  chip: {
    backgroundColor: "rgba(255,255,255,0.10)",
    borderColor: "rgba(255,255,255,0.10)",
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipStrong: { backgroundColor: "rgba(255,255,255,0.2)", borderColor: "rgba(255,255,255,0.3)" },
  chipLabel: { fontSize: 9, fontWeight: "700", letterSpacing: 0.8, color: "rgba(255,255,255,0.5)", textTransform: "uppercase" },
  chipValue: { fontSize: 14, fontWeight: "800", color: "#fff" },
  seg: { flexDirection: "row", borderRadius: 999, padding: 3, alignSelf: "flex-start" },
  segLight: { backgroundColor: C.chip },
  segDark: { backgroundColor: "rgba(255,255,255,0.1)", borderWidth: 1, borderColor: "rgba(255,255,255,0.15)" },
  segItem: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  segText: { fontSize: 12, fontWeight: "800" },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 14,
    shadowColor: "#1f2687",
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 3,
  },
});
