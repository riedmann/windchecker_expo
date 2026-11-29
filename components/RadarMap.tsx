import { useMemo, useRef } from "react";
import { Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { API_BASE, getPrecipForecast, getWindForecast, getWindStations } from "@/lib/api";
import { C } from "@/lib/theme";
import { mapHtml } from "./mapHtml";
import { Card, SectionTitle } from "./ui";

type Props = { lat: number | null; lon: number | null; name: string; winter: boolean };

/** Map with rain radar + 24 h precipitation forecast (+ wind measurements and wind forecast for summer spots). */
export default function RadarSection({ lat, lon, name, winter }: Props) {
  const ref = useRef<WebView>(null);
  const showWind = !winter;
  const html = useMemo(
    () => (lat != null && lon != null ? mapHtml({ lat, lon, name, showWind }) : ""),
    [lat, lon, name, showWind],
  );

  const send = (fn: string, data: unknown) =>
    ref.current?.injectJavaScript(`window.wc && window.wc.${fn}(${JSON.stringify(data)}); true;`);

  const onMessage = (e: WebViewMessageEvent) => {
    let msg: any;
    try {
      msg = JSON.parse(e.nativeEvent.data);
    } catch {
      return;
    }
    if (msg.type === "ready" && lat != null && lon != null) {
      getPrecipForecast(lat, lon)
        .then((p) => send("setPrecip", p))
        .catch(() => send("setPrecip", null));
    }
    if (msg.type === "ready" && showWind) {
      getWindStations()
        .then((s) => send("setStations", s))
        .catch(() => send("setStations", []));
    }
    if (msg.type === "needForecast" && lat != null && lon != null) {
      getWindForecast(lat, lon)
        .then((f) => send("setForecast", f))
        .catch(() => send("setForecast", null));
    }
  };

  return (
    <View>
      <SectionTitle
        title={winter ? "Regenradar" : "Wind & Regenradar"}
        subtitle={
          winter
            ? "Regenradar der letzten 2 Stunden, danach Niederschlagsprognose für 24 Stunden"
            : "Windmessungen (Schweiz, Deutschland, Vorarlberg), Regenradar mit 24-h-Niederschlagsprognose und Windprognose für 48 Stunden"
        }
      />
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {html ? (
          <WebView
            ref={ref}
            source={{ html, baseUrl: API_BASE }}
            originWhitelist={["*"]}
            onMessage={onMessage}
            style={{ height: showWind ? 520 : 470 }}
            nestedScrollEnabled
            scrollEnabled={false}
            javaScriptEnabled
            domStorageEnabled
          />
        ) : (
          <Text style={{ padding: 24, textAlign: "center", color: C.textMuted }}>Keine Position hinterlegt.</Text>
        )}
      </Card>
    </View>
  );
}
