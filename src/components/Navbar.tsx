"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Bell,
  Briefcase,
  Compass,
  LogIn,
  LogOut,
  Menu,
  Mic,
  Moon,
  ShieldCheck,
  Sparkles,
  Sun,
  UserCheck,
  Wifi,
  WifiOff,
  X,
  BarChart3,
  Zap,
} from "lucide-react";
import { useApp } from "./AppProvider";
import type { AppLanguage, AppNotification, UserRole } from "@/types/domain";

export function Navbar() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const {
    language,
    setLanguage,
    darkMode,
    toggleDarkMode,
    liteMode,
    toggleLiteMode,
    isOnline,
    pendingOfflineCount,
    persona,
    isAuthenticated,
    switchPersona,
    signOut,
  } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await fetch(`/api/notifications?profileId=${encodeURIComponent(persona.profileId)}`);
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch {
      // ignore offline
    }
  }, [persona.profileId]);

  useEffect(() => {
    loadNotifications();
    const timer = setInterval(loadNotifications, 15000);
    return () => clearInterval(timer);
  }, [loadNotifications]);

  const markAllRead = async () => {
    const res = await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profileId: persona.profileId }),
    });
    if (res.ok) {
      const data = await res.json();
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    }
  };

  const links = [
    { href: "/", label: t("home"), icon: ShieldCheck },
    { href: "/discover", label: t("discover"), icon: Compass },
    { href: "/worker/voice-onboarding", label: t("voice"), icon: Mic },
    { href: "/worker/dashboard", label: t("worker"), icon: UserCheck },
    { href: "/customer/dashboard", label: t("customer"), icon: Briefcase },
    { href: "/pipeline", label: t("pipeline"), icon: Zap },
    { href: "/assistant", label: t("assistant"), icon: Sparkles },
    { href: "/admin", label: t("admin"), icon: ShieldCheck },
    { href: "/impact", label: t("impact"), icon: BarChart3 },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex h-16 items-center justify-between gap-2">
          {/* Brand */}
          <Link href="/" className="flex items-center gap-2.5 shrink-0">
            <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-teal-700 to-saffron-500 flex items-center justify-center text-white font-bold text-base shadow-sm">
              KS
            </div>
            <div className="leading-tight">
              <div className="font-bold tracking-tight text-sm sm:text-base text-foreground">
                KAAM-SETU <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-full bg-saffron-100 text-saffron-800 dark:bg-saffron-900/50 dark:text-saffron-200">V2.0</span>
              </div>
              <div className="hidden sm:block text-[11px] text-muted-foreground">
                Har Hunar Ki Pehchaan
              </div>
            </div>
          </Link>

          {/* Desktop nav */}
          <nav className="hidden xl:flex items-center gap-1">
            {links.map((item) => {
              const active =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-muted"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          {/* Controls */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            {/* Language Switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="flex items-center rounded-lg border border-border bg-muted/60 p-0.5 text-xs"
            >
              {(
                [
                  { code: "en", label: "EN" },
                  { code: "hi", label: "हिं" },
                  { code: "mr", label: "म" },
                ] as { code: AppLanguage; label: string }[]
              ).map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLanguage(l.code)}
                  className={`px-2 py-1 rounded-md font-semibold transition-colors ${
                    language === l.code
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Persona Quick Switch */}
            <select
              aria-label="Active demo role"
              value={persona.role}
              onChange={(e) => switchPersona(e.target.value as UserRole)}
              className="hidden sm:block h-8 rounded-lg border border-border bg-card px-2 text-xs font-medium text-foreground"
            >
              <option value="worker">Worker: {persona.role === "worker" ? persona.fullName.split(" ")[0] : "Ramesh"}</option>
              <option value="customer">Customer: {persona.role === "customer" ? persona.fullName.split(" ")[0] : "Ananya"}</option>
              <option value="admin">Admin: Trust Ops</option>
            </select>

            {/* Sign In / Sign Out */}
            {isAuthenticated ? (
              <button
                type="button"
                onClick={signOut}
                title={`Signed in as ${persona.fullName} — Sign Out`}
                className="hidden md:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border border-border bg-card text-xs font-semibold hover:bg-muted"
              >
                <LogOut className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Sign Out</span>
              </button>
            ) : (
              <Link
                href="/register"
                className="hidden md:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg bg-secondary text-secondary-foreground text-xs font-bold"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In</span>
              </Link>
            )}

            {/* Lite Mode */}
            <button
              type="button"
              onClick={toggleLiteMode}
              title="Toggle Low-Bandwidth Lite Mode"
              className={`hidden md:inline-flex items-center gap-1 h-8 px-2.5 rounded-lg border text-xs font-medium ${
                liteMode
                  ? "border-saffron-500 bg-saffron-50 text-saffron-800 dark:bg-saffron-950 dark:text-saffron-200"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5 text-amber-500" />}
              <span>{liteMode ? "Lite On" : "Lite"}</span>
              {pendingOfflineCount > 0 && (
                <span className="ml-0.5 rounded-full bg-amber-500 text-white px-1.5 text-[10px]">
                  {pendingOfflineCount}
                </span>
              )}
            </button>

            {/* Notifications Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen(!notifOpen);
                  if (!notifOpen) loadNotifications();
                }}
                aria-label="Notifications and activity feed"
                className="relative h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-saffron-500 text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-border bg-card shadow-xl p-3 z-50 space-y-2">
                  <div className="flex items-center justify-between border-b border-border pb-2">
                    <span className="text-xs font-bold">Activity &amp; Notifications</span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={markAllRead}
                        className="text-[11px] font-semibold text-primary hover:underline"
                      >
                        Mark all read
                      </button>
                    )}
                  </div>
                  <div className="max-h-64 overflow-y-auto space-y-1.5">
                    {notifications.length === 0 ? (
                      <div className="text-xs text-muted-foreground py-4 text-center">
                        No recent activity yet.
                      </div>
                    ) : (
                      notifications.slice(0, 6).map((n) => (
                        <Link
                          key={n.id}
                          href={n.link || "/pipeline"}
                          onClick={() => setNotifOpen(false)}
                          className={`block rounded-xl p-2.5 text-xs transition-colors ${
                            n.isRead ? "bg-muted/30" : "bg-teal-50/70 dark:bg-teal-950/40 border border-teal-200/60"
                          }`}
                        >
                          <div className="font-bold text-foreground">{n.title}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">{n.message}</div>
                        </Link>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Dark Mode */}
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label="Toggle dark mode"
              className="h-8 w-8 inline-flex items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-muted"
            >
              {darkMode ? <Sun className="h-4 w-4 text-saffron-400" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Mobile Menu Button */}
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              aria-label="Toggle navigation menu"
              className="xl:hidden h-9 w-9 inline-flex items-center justify-center rounded-lg border border-border bg-card text-foreground"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <div className="xl:hidden border-t border-border py-3 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {links.map((item) => {
                const Icon = item.icon;
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium ${
                      active
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted/60 text-foreground hover:bg-muted"
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-border">
              <select
                aria-label="Mobile active role"
                value={persona.role}
                onChange={(e) => switchPersona(e.target.value as UserRole)}
                className="flex-1 h-9 rounded-lg border border-border bg-card px-2.5 text-xs font-medium"
              >
                <option value="worker">Worker Mode</option>
                <option value="customer">Customer Mode</option>
                <option value="admin">Admin Mode</option>
              </select>
              <button
                type="button"
                onClick={toggleLiteMode}
                className="h-9 px-3 rounded-lg border border-border bg-card text-xs font-medium"
              >
                {liteMode ? "Lite: ON" : "Lite: OFF"}
              </button>
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="h-9 px-3 inline-flex items-center rounded-lg bg-secondary text-secondary-foreground text-xs font-semibold"
              >
                Email / OAuth
              </Link>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
