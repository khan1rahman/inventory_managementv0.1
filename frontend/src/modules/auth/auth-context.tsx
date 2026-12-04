"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { getStoredToken, setStoredToken } from "@/core/api/client";
import * as authApi from "./api";
import type { UserOut } from "@/modules/users/types";

interface AuthContextValue {
  user: UserOut | null;
  authEnforced: boolean;
  isAuthenticated: boolean;
  isAdmin: boolean;
  loading: boolean;
  hasPermission: (permKey: string) => boolean;
  signIn: (username: string, password: string) => Promise<UserOut>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserOut | null>(null);
  const [authEnforced, setAuthEnforced] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    const token = getStoredToken();
    try {
      const status = await authApi.fetchAuthMe();
      setAuthEnforced(status.auth_enforced);
      if (token && status.user) {
        setUser(status.user);
        setIsAuthenticated(true);
      } else {
        setUser(null);
        setIsAuthenticated(false);
      }
    } catch {
      setStoredToken(null);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getStoredToken();
    authApi
      .fetchAuthMe()
      .then((status) => {
        if (!active) return;
        setAuthEnforced(status.auth_enforced);
        if (token && status.user) {
          setUser(status.user);
          setIsAuthenticated(true);
        } else {
          setUser(null);
          setIsAuthenticated(false);
        }
      })
      .catch(() => {
        if (!active) return;
        setStoredToken(null);
        setUser(null);
        setIsAuthenticated(false);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const signIn = useCallback(async (username: string, password: string) => {
    const res = await authApi.login({ username, password });
    setStoredToken(res.access_token);
    setAuthEnforced(res.auth_enforced);
    setUser(res.user);
    setIsAuthenticated(true);
    return res.user;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // ignore offline logout errors
    }
    setStoredToken(null);
    setUser(null);
    setIsAuthenticated(false);
  }, []);

  const isAdmin = Boolean(isAuthenticated && user?.role === "admin");

  const hasPermission = useCallback(
    (permKey: string) => {
      if (!isAuthenticated || !user) return false;
      if (user.role === "admin") return true;
      return user.permissions.includes(permKey);
    },
    [isAuthenticated, user]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        authEnforced,
        isAuthenticated,
        isAdmin,
        loading,
        hasPermission,
        signIn,
        signOut,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
