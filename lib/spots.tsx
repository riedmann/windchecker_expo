import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getSpots } from "./api";
import { useAuth } from "./auth";
import type { Spot } from "./types";

type Ctx = { spots: Spot[] | null; error: string | null; reload: () => Promise<void> };
const SpotsContext = createContext<Ctx | null>(null);

/** Published spots, loaded once after login and shared by all screens. */
export function SpotsProvider({ children }: { children: React.ReactNode }) {
  const { ready } = useAuth();
  const [spots, setSpots] = useState<Spot[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setError(null);
      setSpots(await getSpots());
    } catch (e: any) {
      setError(e?.message ?? "Fehler beim Laden");
    }
  }, []);

  useEffect(() => {
    if (ready) reload();
  }, [ready, reload]);

  return <SpotsContext.Provider value={{ spots, error, reload }}>{children}</SpotsContext.Provider>;
}

export function useSpots() {
  const ctx = useContext(SpotsContext);
  if (!ctx) throw new Error("useSpots must be used inside <SpotsProvider>");
  return ctx;
}
