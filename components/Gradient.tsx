import { useId, useState } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

type Props = ViewProps & {
  colors: string[];
  /** 135deg like the website's bg-gradient-* (default) or vertical */
  direction?: "diagonal" | "vertical" | "horizontal";
};

/** "rgba(r,g,b,a)" → color + opacity (SVG stops ignore the alpha of rgba()) */
function splitAlpha(c: string): [string, number] {
  const m = c.match(/^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/);
  return m ? [`rgb(${m[1]},${m[2]},${m[3]})`, Number(m[4])] : [c, 1];
}

/** View with a linear gradient background (react-native-svg, no extra native module). */
export default function Gradient({ colors, direction = "diagonal", style, children, onLayout, ...rest }: Props) {
  const id = "g" + useId().replace(/[^a-zA-Z0-9]/g, "");
  // the SVG needs explicit pixel sizes, otherwise it keeps the size of the first layout pass
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [x2, y2] = direction === "vertical" ? ["0", "1"] : direction === "horizontal" ? ["1", "0"] : ["1", "1"];
  return (
    <View
      style={[{ overflow: "hidden" }, style]}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
        onLayout?.(e);
      }}
      {...rest}
    >
      {size.w > 0 && (
        <Svg width={size.w} height={size.h} style={StyleSheet.absoluteFill}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
              {colors.map((c, i) => {
                const [color, opacity] = splitAlpha(c);
                return (
                  <Stop
                    key={i}
                    offset={colors.length === 1 ? 0 : i / (colors.length - 1)}
                    stopColor={color}
                    stopOpacity={opacity}
                  />
                );
              })}
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill={`url(#${id})`} />
        </Svg>
      )}
      {children}
    </View>
  );
}
