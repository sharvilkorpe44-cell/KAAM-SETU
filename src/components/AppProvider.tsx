"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { flushOfflineQueue, listOfflineQueue } from "@/lib/offline-db";
import type { AppLanguage, UserRole } from "@/types/domain";

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "error";
}

interface ActivePersona {
  profileId: string;
  workerId?: string;
  fullName: string;
  role: UserRole;
  phoneMasked: string;
}

interface AppContextValue {
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => Promise<void>;
  darkMode: boolean;
  toggleDarkMode: () => void;
  liteMode: boolean;
  toggleLiteMode: () => void;
  isOnline: boolean;
  pendingOfflineCount: number;
  syncOfflineNow: () => Promise<void>;
  persona: ActivePersona;
  isAuthenticated: boolean;
  switchPersona: (role: UserRole, workerId?: string) => Promise<void>;
  signOut: () => Promise<void>;
  refreshSession: () => Promise<void>;
  toast: (t: Omit<ToastItem, "id">) => void;
}

const DEFAULT_PERSONA: ActivePersona = {
  profileId: "prof_w_1",
  workerId: "wrk_01",
  fullName: "Ramesh Jadhav",
  role: "worker",
  phoneMasked: "+91 98101 •••21",
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialLocale,
}: {
  children: React.ReactNode;
  initialLocale: AppLanguage;
}) {
  const router = useRouter();
  const [language, setLangState] = useState<AppLanguage>(initialLocale || "en");
  const [darkMode, setDarkMode] = useState(false);
  const [liteMode, setLiteMode] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [persona, setPersona] = useState<ActivePersona>(DEFAULT_PERSONA);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((item: Omit<ToastItem, "id">) => {
    const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...item, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((x) => x.id !== id));
    }, 4200);
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const items = await listOfflineQueue();
    setPendingOfflineCount(items.length);
  }, []);

  const syncOfflineNow = useCallback(async () => {
    const res = await flushOfflineQueue();
    await refreshQueueCount();
    if (res.synced > 0) {
      toast({
        title: `Synced ${res.synced} offline action(s)`,
        description: "Your queued applications/updates have been saved to KAAM-SETU.",
        variant: "success",
      });
    }
  }, [refreshQueueCount, toast]);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session");
      if (res.ok) {
        const data = await res.json();
        if (data.session) {
          setPersona(data.session);
          setIsAuthenticated(true);
        } else {
          setIsAuthenticated(false);
        }
        if (data.language) {
          setLangState(data.language);
        }
      }
    } catch {
      // Offline fallback keeps cached persona
    }
  }, []);

  useEffect(() => {
    refreshSession();
    refreshQueueCount();

    const savedDark = localStorage.getItem("ks_dark") === "true";
    const savedLite = localStorage.getItem("ks_lite") === "true";
    setDarkMode(savedDark);
    setLiteMode(savedLite);
    if (savedDark) document.documentElement.classList.add("dark");
    if (savedLite) document.documentElement.classList.add("lite-mode");

    setIsOnline(navigator.onLine);
    const onOnline = () => {
      setIsOnline(true);
      syncOfflineNow();
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
      navigator.serviceWorker.addEventListener("message", (event) => {
        if (event.data?.type === "TRIGGER_OFFLINE_SYNC") {
          syncOfflineNow();
        }
      });
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [refreshQueueCount, refreshSession, syncOfflineNow]);

  const setLanguage = async (lang: AppLanguage) => {
    setLangState(lang);
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "set_language", language: lang }),
    });
    router.refresh();
  };

  const toggleDarkMode = () => {
    const next = !darkMode;
    setDarkMode(next);
    localStorage.setItem("ks_dark", String(next));
    document.documentElement.classList.toggle("dark", next);
  };

  const toggleLiteMode = () => {
    const next = !liteMode;
    setLiteMode(next);
    localStorage.setItem("ks_lite", String(next));
    document.documentElement.classList.toggle("lite-mode", next);
    toast({
      title: next ? "Low-Bandwidth Lite Mode Enabled" : "Standard Rich UI Mode Enabled",
      description: next
        ? "Reduced animations & lightweight rendering active for 2G/3G networks."
        : "Full animations and interactive overlays restored.",
    });
  };

  const switchPersona = async (role: UserRole, workerId?: string) => {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "switch_persona", role, workerId, language }),
    });
    if (res.ok) {
      const data = await res.json();
      if (data.session) {
        setPersona(data.session);
        setIsAuthenticated(true);
      }
      toast({
        title: `Switched to ${role.toUpperCase()} view`,
        description: `Active profile: ${data.session?.fullName || role}`,
        variant: "success",
      });
      router.refresh();
    }
  };

  const signOut = async () => {
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setPersona(DEFAULT_PERSONA);
    setIsAuthenticated(false);
    toast({ title: "Signed out cleanly" });
    router.refresh();
  };

  return (
    <AppContext.Provider
      value={{
        language,
        setLanguage,
        darkMode,
        toggleDarkMode,
        liteMode,
        toggleLiteMode,
        isOnline,
        pendingOfflineCount,
        syncOfflineNow,
        persona,
        isAuthenticated,
        switchPersona,
        signOut,
        refreshSession,
        toast,
      }}
    >
      {!isOnline && (
        <div
          role="status"
          className="bg-amber-600 text-white text-xs sm:text-sm font-medium px-4 py-2 text-center"
        >
          Offline Mode Active — Viewing cached profiles & queueing actions locally ({pendingOfflineCount} queued).
        </div>
      )}
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full px-4 sm:px-0 pointer-events-none"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto rounded-xl border p-3.5 shadow-lg text-sm transition-all ${
              t.variant === "error"
                ? "bg-red-600 text-white border-red-700"
                : t.variant === "success"
                ? "bg-teal-800 text-white border-teal-700"
                : "bg-card text-card-foreground border-border"
            }`}
          >
            <div className="font-semibold">{t.title}</div>
            {t.description && <div className="text-xs opacity-90 mt-0.5">{t.description}</div>}
          </div>
        ))}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
