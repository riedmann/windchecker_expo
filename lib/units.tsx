import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState } from "react";
import { kmhToKnots } from "./weather";

export type Unit = "kmh" | "kn";

type Ctx = {
  unit: Unit;
  setUnit: (u: Unit) => void;
  /** convert a km/h value into the selected unit (rounded) */
  speed: (kmh: number) => number;
  label: string;
};

const KEY = "windchecker-unit";
const UnitContext = createContext<Ctx | null>(null);

export function UnitProvider({ children }: { children: React.ReactNode }) {
  const [unit, setUnitState] = useState<Unit>("kmh");

  useEffect(() => {
    AsyncStorage.getItem(KEY).then((v) => {
      if (v === "kn" || v === "kmh") setUnitState(v);
    });
  }, []);

  const setUnit = (u: Unit) => {
    setUnitState(u);
    AsyncStorage.setItem(KEY, u);
  };

  const speed = (kmh: number) => Math.round(unit === "kn" ? kmhToKnots(kmh) : kmh);

  return (
    <UnitContext.Provider value={{ unit, setUnit, speed, label: unit === "kn" ? "kn" : "km/h" }}>
      {children}
    </UnitContext.Provider>
  );
}

export function useUnit() {
  const ctx = useContext(UnitContext);
  if (!ctx) throw new Error("useUnit must be used inside <UnitProvider>");
  return ctx;
}
