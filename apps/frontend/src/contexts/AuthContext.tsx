"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { api, setToken, clearToken, isLoggedIn } from "@/lib/api";
import { useRouter } from "next/navigation";

interface User {
  id: number;
  email: string;
  name: string;
  role: string;
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  authDisabled: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name: string) => Promise<void>;
  logout: () => void;
}

/**
 * Authentication is disabled unless NEXT_PUBLIC_AUTH_DISABLED is explicitly
 * set to "false". While disabled the app runs with a local guest user and
 * never calls the auth endpoints, so the UI is usable without the backend.
 */
const AUTH_DISABLED = process.env.NEXT_PUBLIC_AUTH_DISABLED !== "false";

const GUEST_USER: User = {
  id: 0,
  email: "guest@geowatch.ai",
  name: "Guest",
  role: "admin",
};

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(
    AUTH_DISABLED ? GUEST_USER : null
  );
  const [loading, setLoading] = useState(!AUTH_DISABLED);
  const router = useRouter();

  useEffect(() => {
    if (AUTH_DISABLED) return;

    if (isLoggedIn()) {
      api.auth.me()
        .then((data) => setUser(data))
        .catch(() => {
          clearToken();
        })
        .finally(() => setLoading(false));
    } else {
      const t = setTimeout(() => setLoading(false), 0);
      return () => clearTimeout(t);
    }
  }, []);

  const login = async (email: string, password: string) => {
    if (AUTH_DISABLED) {
      setUser({ ...GUEST_USER, email: email || GUEST_USER.email });
      return;
    }
    const response = await api.auth.login(email, password);
    setToken(response.token);
    setUser(response.user);
  };

  const register = async (email: string, password: string, name: string) => {
    if (AUTH_DISABLED) {
      setUser({
        ...GUEST_USER,
        email: email || GUEST_USER.email,
        name: name || GUEST_USER.name,
      });
      return;
    }
    const response = await api.auth.register({ email, password, name });
    setToken(response.token);
    setUser(response.user);
  };

  const logout = () => {
    clearToken();
    if (AUTH_DISABLED) {
      setUser(GUEST_USER);
      router.push("/dashboard");
      return;
    }
    setUser(null);
    router.push("/login");
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, authDisabled: AUTH_DISABLED, login, register, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}