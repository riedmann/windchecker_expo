import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { login as apiLogin, loadToken, setToken, setUnauthorizedHandler } from "./api";

type Ctx = {
  /** null = still loading, false = needs password, true = logged in */
  ready: boolean | null;
  login: (password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<Ctx | null>(null);

/** Only the token derived from the password is stored – never the password. */
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState<boolean | null>(null);

  useEffect(() => {
    loadToken().then((t) => setReady(t !== null));
    setUnauthorizedHandler(() => {
      setToken(null);
      setReady(false);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const login = useCallback(async (password: string) => {
    const token = await apiLogin(password);
    await setToken(token);
    setReady(true);
  }, []);

  const logout = useCallback(async () => {
    await setToken(null);
    setReady(false);
  }, []);

  return <AuthContext.Provider value={{ ready, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
