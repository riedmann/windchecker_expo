import { useState } from "react";
import { View, type LayoutChangeEvent } from "react-native";
import Svg, { Defs, G, Line, LinearGradient, Path, Stop, Text as SvgText } from "react-native-svg";

/** measure the available width once laid out */
function useWidth() {
  const [w, setW] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setW(Math.round(e.nativeEvent.layout.width));
  return [w, onLayout] as const;
}

const niceMax = (v: number) => {
  if (v <= 5) return Math.max(1, Math.ceil(v));
  const step = v <= 20 ? 5 : v <= 60 ? 10 : 20;
  return Math.ceil(v / step) * step;
};

/** round tick values from 0 to max (max comes from niceMax) */
function ticks(max: number, n = 4) {
  const steps = [1, 2, 5, 10, 20, 25, 50, 100];
  const step = steps.find((st) => max / st <= n) ?? Math.ceil(max / n);
  const out: number[] = [];
  for (let v = 0; v <= max + 1e-9; v += step) out.push(v);
  return out;
}

/** smooth path through points (monotone-ish cubic) */
function smooth(pts: [number, number][]) {
  if (!pts.length) return "";
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const cx = (x0 + x1) / 2;
    d += ` C${cx},${y0} ${cx},${y1} ${x1},${y1}`;
  }
  return d;
}

export type ComboPoint = { bar: number; barColor: string; line?: number; barOpacity?: number };

type ComboProps = {
  data: ComboPoint[];
  height: number;
  /** minimum top of the bar axis */
  barMin?: number;
  barTickColor?: string;
  lineColor?: string;
  /** index → label on the x axis */
  xLabel: (i: number) => string;
  /** indices with a vertical separator (day starts) */
  separators?: number[];
  nowIndex?: number;
  hLine?: { value: number; color: string; label: string };
  zeroLine?: boolean;
  grid?: string;
  textColor?: string;
};

/** Bars (left axis) + line (right axis, temperature) – like the website's recharts ComposedChart. */
export function ComboChart({
  data,
  height,
  barMin = 1,
  barTickColor = "#64748b",
  lineColor = "#f97316",
  xLabel,
  separators = [],
  nowIndex,
  hLine,
  zeroLine,
  grid = "#e2e8f0",
  textColor = "#64748b",
}: ComboProps) {
  const [w, onLayout] = useWidth();
  const L = 26;
  const R = 30;
  const T = 18;
  const B = 18;
  const cw = Math.max(0, w - L - R);
  const ch = height - T - B;
  const n = Math.max(1, data.length);
  const slot = cw / n;

  const barMax = niceMax(Math.max(barMin, hLine ? hLine.value * 1.2 : 0, ...data.map((d) => d.bar)));
  const lines = data.map((d) => d.line).filter((v): v is number => v != null);
  const lMin = lines.length ? Math.floor(Math.min(...lines, zeroLine ? 0 : Infinity) - 1) : 0;
  const lMax = lines.length ? Math.ceil(Math.max(...lines, zeroLine ? 0 : -Infinity) + 1) : 1;
  const yBar = (v: number) => T + ch - (v / barMax) * ch;
  const yLine = (v: number) => T + ch - ((v - lMin) / (lMax - lMin || 1)) * ch;
  const xMid = (i: number) => L + slot * i + slot / 2;
  const bw = Math.min(28, Math.max(2, slot * 0.72));

  const linePts = data
    .map((d, i) => (d.line != null ? ([xMid(i), yLine(d.line)] as [number, number]) : null))
    .filter((p): p is [number, number] => !!p);
  const lTicks = [lMin, Math.round((lMin + lMax) / 2), lMax];

  return (
    <View style={{ height }} onLayout={onLayout}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {ticks(barMax).map((t) => (
            <G key={t}>
              <Line x1={L} x2={L + cw} y1={yBar(t)} y2={yBar(t)} stroke={grid} strokeDasharray="3 3" />
              <SvgText x={L - 4} y={yBar(t) + 3} fontSize={10} fill={barTickColor} textAnchor="end">
                {t}
              </SvgText>
            </G>
          ))}
          {lines.length > 0 &&
            lTicks.map((t) => (
              <SvgText key={t} x={L + cw + 4} y={yLine(t) + 3} fontSize={10} fill={lineColor}>
                {t}°
              </SvgText>
            ))}
          {separators.map((i) => (
            <Line key={i} x1={L + slot * i} x2={L + slot * i} y1={T} y2={T + ch} stroke="#cbd5e1" />
          ))}
          {hLine && (
            <G>
              <Line x1={L} x2={L + cw} y1={yBar(hLine.value)} y2={yBar(hLine.value)} stroke={hLine.color} strokeDasharray="4 4" />
              <SvgText x={L + 4} y={yBar(hLine.value) - 4} fontSize={10} fill={hLine.color}>
                {hLine.label}
              </SvgText>
            </G>
          )}
          {zeroLine && lines.length > 0 && (
            <G>
              <Line x1={L} x2={L + cw} y1={yLine(0)} y2={yLine(0)} stroke="#94a3b8" strokeDasharray="4 4" />
              <SvgText x={L + cw - 4} y={yLine(0) - 3} fontSize={10} fill="#94a3b8" textAnchor="end">
                0°
              </SvgText>
            </G>
          )}
          {data.map((d, i) => {
            const y = yBar(d.bar);
            const h = Math.max(0, T + ch - y);
            const r = Math.min(4, bw / 2, h);
            return (
              <Path
                key={i}
                d={`M${xMid(i) - bw / 2},${T + ch} V${y + r} Q${xMid(i) - bw / 2},${y} ${xMid(i) - bw / 2 + r},${y} H${xMid(i) + bw / 2 - r} Q${xMid(i) + bw / 2},${y} ${xMid(i) + bw / 2},${y + r} V${T + ch} Z`}
                fill={d.barColor}
                opacity={d.barOpacity ?? 1}
              />
            );
          })}
          {linePts.length > 1 && <Path d={smooth(linePts)} stroke={lineColor} strokeWidth={2.5} fill="none" />}
          {nowIndex != null && nowIndex >= 0 && (
            <G>
              <Line x1={xMid(nowIndex)} x2={xMid(nowIndex)} y1={T} y2={T + ch} stroke="#0f172a" strokeDasharray="3 3" />
              <SvgText x={xMid(nowIndex)} y={T - 5} fontSize={10} fill="#0f172a" textAnchor="middle">
                jetzt
              </SvgText>
            </G>
          )}
          {data.map((_, i) => {
            const label = xLabel(i);
            return label ? (
              <SvgText key={i} x={xMid(i)} y={height - 4} fontSize={10} fill={textColor} textAnchor="middle">
                {label}
              </SvgText>
            ) : null;
          })}
        </Svg>
      )}
    </View>
  );
}

/** Snow depth: measured (solid, white) + projection (dashed, sky) over time. */
export function DepthChart({
  measured,
  projected,
  nowT,
  height = 150,
  dayLabel,
}: {
  measured: { t: number; v: number }[];
  projected: { t: number; v: number }[];
  nowT?: number;
  height?: number;
  dayLabel: (t: number) => string;
}) {
  const [w, onLayout] = useWidth();
  const L = 26;
  const R = 6;
  const T = 16;
  const B = 16;
  const all = [...measured, ...projected];
  if (all.length < 2) return null;
  const t0 = Math.min(...all.map((p) => p.t));
  const t1 = Math.max(...all.map((p) => p.t));
  const max = Math.max(10, Math.ceil(Math.max(...all.map((p) => p.v)) * 1.15));
  const cw = Math.max(0, w - L - R);
  const ch = height - T - B;
  const x = (t: number) => L + ((t - t0) / (t1 - t0 || 1)) * cw;
  const y = (v: number) => T + ch - (v / max) * ch;
  const path = (pts: { t: number; v: number }[]) => smooth(pts.map((p) => [x(p.t), y(p.v)]));
  const area = (pts: { t: number; v: number }[]) =>
    pts.length > 1 ? `${path(pts)} L${x(pts[pts.length - 1].t)},${T + ch} L${x(pts[0].t)},${T + ch} Z` : "";

  // midnights for day labels
  const mids: number[] = [];
  const d = new Date(t0);
  d.setHours(24, 0, 0, 0);
  for (let t = d.getTime(); t < t1; t += 86400_000) mids.push(t);

  return (
    <View style={{ height }} onLayout={onLayout}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="dm" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#ffffff" stopOpacity={0.9} />
              <Stop offset="1" stopColor="#ffffff" stopOpacity={0.15} />
            </LinearGradient>
            <LinearGradient id="dp" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#7dd3fc" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#7dd3fc" stopOpacity={0.05} />
            </LinearGradient>
          </Defs>
          {ticks(max, 3).map((t) => (
            <SvgText key={t} x={L - 4} y={y(t) + 3} fontSize={10} fill="rgba(255,255,255,0.6)" textAnchor="end">
              {Math.round(t)}
            </SvgText>
          ))}
          {mids.map((t) => (
            <G key={t}>
              <Line x1={x(t)} x2={x(t)} y1={T} y2={T + ch} stroke="rgba(255,255,255,0.12)" />
              <SvgText x={x(t) + 2} y={height - 3} fontSize={10} fill="rgba(255,255,255,0.6)">
                {dayLabel(t)}
              </SvgText>
            </G>
          ))}
          <Path d={area(measured)} fill="url(#dm)" />
          <Path d={path(measured)} stroke="#fff" strokeWidth={2} fill="none" />
          <Path d={area(projected)} fill="url(#dp)" />
          <Path d={path(projected)} stroke="#7dd3fc" strokeWidth={2} strokeDasharray="5 4" fill="none" />
          {nowT != null && (
            <G>
              <Line x1={x(nowT)} x2={x(nowT)} y1={T} y2={T + ch} stroke="#fff" strokeDasharray="3 3" />
              <SvgText x={x(nowT)} y={T - 4} fontSize={10} fill="#fff" textAnchor="middle">
                jetzt
              </SvgText>
            </G>
          )}
        </Svg>
      )}
    </View>
  );
}
