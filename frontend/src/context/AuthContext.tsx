import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "../lib/api";
import type { User } from "../types";
type Auth = {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  refreshUser: (user: User, token?: string) => void;
  logout: () => void;
};
const C = createContext<Auth | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (localStorage.getItem("deskflow_token"))
      api
        .get("/auth/me")
        .then((r) => setUser(r.data.user))
        .catch(() => {
          localStorage.removeItem("deskflow_token");
        })
        .finally(() => setLoading(false));
    else setLoading(false);
  }, []);
  const login = async (email: string, password: string) => {
    const { data } = await api.post("/auth/login", { email, password });
    localStorage.setItem("deskflow_token", data.token);
    setUser(data.user);
  };
  const refreshUser = (nextUser: User, token?: string) => {
    if (token) localStorage.setItem("deskflow_token", token);
    setUser(nextUser);
  };
  const logout = () => {
    localStorage.removeItem("deskflow_token");
    setUser(null);
  };
  return (
    <C.Provider
      value={{ user, loading, login, refreshUser, logout }}
    >
      {children}
    </C.Provider>
  );
}
export const useAuth = () => {
  const v = useContext(C);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
};
