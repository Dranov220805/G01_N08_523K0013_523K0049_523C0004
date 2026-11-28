"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";

export type RoleName =
  | "STUDENT"
  | "LECTURER"
  | "REGISTRAR"
  | "SECURITY_AUDITOR"
  | "SYSTEM_ADMIN";

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  roles: RoleName[];
  studentProfileId?: number | null;
  assignedCourseIds?: number[];
}

export class ApiRequestError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

let currentCsrfToken = "";

export function setClientCsrfToken(token: string) {
  currentCsrfToken = token;
}

export function getClientCsrfToken(): string {
  return currentCsrfToken;
}

async function requestJson<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  const method = (options.method || "GET").toUpperCase();
  if (["POST", "PUT", "PATCH", "DELETE"].includes(method) && currentCsrfToken) {
    headers.set("X-CSRF-Token", currentCsrfToken);
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || payload?.status === "error") {
    throw new ApiRequestError(
      res.status,
      payload?.message || `Request failed (${res.status})`
    );
  }
  return payload as T;
}

export const ursApi = {
  get: <T = any>(path: string) => requestJson<T>(path, { method: "GET" }),
  post: <T = any>(path: string, body?: unknown) =>
    requestJson<T>(path, {
      method: "POST",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  put: <T = any>(path: string, body?: unknown) =>
    requestJson<T>(path, {
      method: "PUT",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  patch: <T = any>(path: string, body?: unknown) =>
    requestJson<T>(path, {
      method: "PATCH",
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
  del: <T = any>(path: string) => requestJson<T>(path, { method: "DELETE" }),
};

interface AuthContextValue {
  user: SessionUser | null;
  csrfToken: string;
  loading: boolean;
  refreshSession: () => Promise<SessionUser | null>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  csrfToken: "",
  loading: true,
  refreshSession: async () => null,
  logout: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [csrfToken, setCsrf] = useState("");
  const [loading, setLoading] = useState(true);

  const refreshSession = useCallback(async () => {
    try {
      const res = await ursApi.get<{
        status: string;
        data: { user: SessionUser; csrfToken: string };
      }>("/api/auth/me");
      setUser(res.data.user);
      setCsrf(res.data.csrfToken);
      setClientCsrfToken(res.data.csrfToken);
      return res.data.user;
    } catch {
      setUser(null);
      setCsrf("");
      setClientCsrfToken("");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();
  }, [refreshSession]);

  const logout = useCallback(async () => {
    try {
      await ursApi.post("/api/auth/logout", {});
    } catch {
      // Session may already be expired
    } finally {
      setUser(null);
      setCsrf("");
      setClientCsrfToken("");
      window.location.replace("/signin");
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, csrfToken, loading, refreshSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
