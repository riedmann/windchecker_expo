import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useCallback, useContext, useEffect, useState } from "react";

/**
 * Favourite spot ids, stored on the device (like localStorage on the website).
 * Older app versions stored whole spot objects under "favorites" – those are
 * migrated once.
 */

const KEY = "windchecker-favorites";
const LEGACY_KEY = "favorites";

type Ctx = { favorites: number[]; isFavorite: (id: number) => boolean; toggle: (id: number) => void };
const FavoritesContext = createContext<Ctx | null>(null);

async function read(): Promise<number[]> {
  try {
    const v = await AsyncStorage.getItem(KEY);
    if (v) {
      const arr = JSON.parse(v);
      return Array.isArray(arr) ? arr.filter((x) => typeof x === "number") : [];
    }
    const legacy = await AsyncStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const ids = (JSON.parse(legacy) as any[]).map((s) => Number(s?.id)).filter(Number.isFinite);
      await AsyncStorage.setItem(KEY, JSON.stringify(ids));
      await AsyncStorage.removeItem(LEGACY_KEY);
      return ids;
    }
  } catch {}
  return [];
}

export function FavoritesProvider({ children }: { children: React.ReactNode }) {
  const [favorites, setFavorites] = useState<number[]>([]);

  useEffect(() => {
    read().then(setFavorites);
  }, []);

  const toggle = useCallback((id: number) => {
    setFavorites((cur) => {
      const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id];
      AsyncStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const isFavorite = useCallback((id: number) => favorites.includes(id), [favorites]);

  return <FavoritesContext.Provider value={{ favorites, isFavorite, toggle }}>{children}</FavoritesContext.Provider>;
}

export function useFavorites() {
  const ctx = useContext(FavoritesContext);
  if (!ctx) throw new Error("useFavorites must be used inside <FavoritesProvider>");
  return ctx;
}
