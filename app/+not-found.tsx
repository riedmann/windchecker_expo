import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import { C } from "@/lib/theme";

export default function NotFoundScreen() {
  return (
    <View style={s.container}>
      <Text style={s.title}>Diese Seite gibt es nicht.</Text>
      <Link href="/" style={s.link}>
        Zur Spot-Liste
      </Link>
    </View>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, alignItems: "center", justifyContent: "center", padding: 20 },
  title: { fontSize: 20, fontWeight: "800", color: C.text },
  link: { marginTop: 15, paddingVertical: 15, color: C.blue, fontSize: 16 },
});
