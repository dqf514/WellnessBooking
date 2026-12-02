import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { apiFetch, getToken, UNAUTHORIZED_EVENT } from "@/lib/api";
import { applyTheme, storedTheme } from "@/lib/theme";
import type { User } from "@/types";

interface AuthValue { user: User | null; loading: boolean; login: (token: string, user: User) => void; logout: () => void; updateUser: (user: User) => void }
const AuthContext = createContext<AuthValue>({ user: null, loading: true, login: () => {}, logout: () => {}, updateUser: () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(Boolean(getToken("staff")));
  useEffect(() => {
    if (!getToken("staff")) return;
    // 先用本地缓存的主题色上色，等账号信息回来再按账号里的设置覆盖。
    const cached = storedTheme();
    if (cached) applyTheme(cached);
    apiFetch<User>("/api/auth/me").then(setUser).catch(() => localStorage.removeItem("wellness_staff_token")).finally(() => setLoading(false));
  }, []);
  useEffect(() => {
    const onUnauthorized = (event: Event) => { if ((event as CustomEvent).detail !== "staff") return; setUser(null); };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);
  // 主题色跟随登录账号：换账号就用新账号的配色。
  useEffect(() => { if (user) applyTheme(user.theme); }, [user]);
  const login = (token: string, value: User) => { localStorage.setItem("wellness_staff_token", token); setUser(value); applyTheme(value.theme); };
  const logout = () => { localStorage.removeItem("wellness_staff_token"); setUser(null); applyTheme(null); };
  return <AuthContext.Provider value={{ user, loading, login, logout, updateUser: setUser }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
