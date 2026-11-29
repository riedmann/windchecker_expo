import { useEffect, useState } from "react";
import { View } from "react-native";
// SvgCss (not SvgXml) applies the <style> classes the meteoblue SVGs use for their colours
import { SvgCss } from "react-native-svg/css";
import { pictoUrl } from "@/lib/weather";

// Meteoblue pictograms are SVGs: fetch each one once and keep it in memory
const cache = new Map<string, Promise<string | null>>();

function load(url: string) {
  let p = cache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => (r.ok ? r.text() : null))
      .catch(() => null);
    cache.set(url, p);
  }
  return p;
}

export default function Picto({ code, isDay, size = 32 }: { code: number; isDay: boolean; size?: number }) {
  const url = pictoUrl(code, isDay);
  const [xml, setXml] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    load(url).then((x) => alive && setXml(x));
    return () => {
      alive = false;
    };
  }, [url]);

  return <View style={{ width: size, height: size }}>{xml && <SvgCss xml={xml} width={size} height={size} />}</View>;
}
