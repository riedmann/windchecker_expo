import { useEffect, useMemo, useRef } from "react";
import { Text, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import { API_BASE, getPrecipForecast, getWindStations } from "@/lib/api";
import { C } from "@/lib/theme";
import { mapHtml } from "./mapHtml";
import { stationMapHtml } from "./stationMapHtml";
import { Card, SectionTitle } from "./ui";

type Props = { lat: number | null; lon: number | null; name: string; winter: boolean };

/**
 * Winter: rain radar + 24 h precipitation forecast.
 * Summer: real measurements only – current wind at the stations around the spot (like the website).
 */
/** Map with rain radar + 24 h precipitation forecast (+ wind measurements and wind forecast for summer spots). */
export default function RadarSection({ lat, lon, name, winter }: Props) {
  const ref = useRef<WebView>(null);
  const html = useMemo(
    () =>
      lat == null || lon == null
        ? ""
        : winter
          ? mapHtml({ lat, lon, name, showWind: false })
          : stationMapHtml({ lat, lon, name }),
    [lat, lon, name, winter],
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
    if (msg.type !== "ready") return;
    if (winter && lat != null && lon != null) {
      getPrecipForecast(lat, lon)
        .then((p) => send("setPrecip", p))
        .catch(() => send("setPrecip", null));
    }
    if (!winter) loadStations();
  };

  // summer: current measurements, reloaded every 5 minutes while the page is open
  const loadStations = () =>
    getWindStations()
      .then((s) => send("setStations", s))
      .catch(() => send("setStations", null));
  useEffect(() => {
    if (winter) return;
    const t = setInterval(loadStations, 5 * 60 * 1000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [winter]);

  return (
    <View>
      <SectionTitle
        title={winter ? "Regenradar" : "Windmessungen"}
        subtitle={
          winter
            ? "Regenradar der letzten 2 Stunden, danach Niederschlagsprognose für 24 Stunden"
            : "Aktuell gemessener Wind an den Stationen rund um den Spot (Schweiz, Deutschland, Vorarlberg)"
        }
      />
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {html ? (
          <WebView
            ref={ref}
            source={{ html, baseUrl: API_BASE }}
            originWhitelist={["*"]}
            onMessage={onMessage}
            style={{ height: winter ? 470 : 540 }}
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
