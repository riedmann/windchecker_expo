import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAuth } from "@/lib/auth";
import { C, OCEAN, shadow } from "@/lib/theme";
import Gradient from "./Gradient";

/** Visitor password (SITE_PASSWORD of the website) – asked once, then only the token is kept. */
export default function LoginScreen() {
  const { login } = useAuth();
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!pw || busy) return;
    setBusy(true);
    setError(null);
    try {
      await login(pw);
    } catch (e: any) {
      setError(e?.message ?? "Anmeldung fehlgeschlagen.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Gradient colors={["#f8fafc", "#eff6ff", "#faf5ff"]} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior="padding" style={s.center}>
        <View style={[s.card, shadow]}>
          <Gradient colors={OCEAN} style={s.logo}>
            <Ionicons name="flag" size={26} color="#fff" />
          </Gradient>
          <Text style={s.title}>Windchecker</Text>
          <Text style={s.sub}>Bitte das Passwort für Windchecker eingeben.</Text>
          <TextInput
            value={pw}
            onChangeText={setPw}
            placeholder="Passwort"
            placeholderTextColor={C.textFaint}
            secureTextEntry
            autoFocus
            autoCapitalize="none"
            returnKeyType="go"
            onSubmitEditing={submit}
            style={s.input}
          />
          {error && <Text style={s.error}>{error}</Text>}
          <Pressable onPress={submit} disabled={busy || !pw} style={{ opacity: busy || !pw ? 0.6 : 1 }}>
            <Gradient colors={OCEAN} style={s.button}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Anmelden</Text>}
            </Gradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Gradient>
  );
}

const s = StyleSheet.create({
  center: { flex: 1, justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#fff", borderRadius: 24, padding: 24, gap: 12 },
  logo: { width: 52, height: 52, borderRadius: 16, alignItems: "center", justifyContent: "center", alignSelf: "center" },
  title: { fontSize: 26, fontWeight: "900", color: C.text, textAlign: "center" },
  sub: { fontSize: 14, color: C.textMuted, textAlign: "center", marginBottom: 6 },
  input: { backgroundColor: C.chip, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: C.text },
  error: { color: "#dc2626", fontSize: 13 },
  button: { borderRadius: 12, paddingVertical: 13, alignItems: "center" },
  buttonText: { color: "#fff", fontWeight: "800", fontSize: 16 },
});
