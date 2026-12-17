"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import {
  Activity,
  BarChart3,
  Bell,
  Code2,
  FileText,
  Inbox,
  LogOut,
  Menu,
  Moon,
  Radio,
  Send,
  Settings,
  Sun,
  X,
} from "lucide-react";

export function Navbar() {
  const {
    user,
    setUser,
    locale,
    setLocale,
    t,
    theme,
    toggleTheme,
    items,
    unreadCount,
    connectionState,
    performDeliveryAction,
  } = useApp();

  const pathname = usePathname();
  const router = useRouter();
  const [bellOpen, setBellOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/");
  };

  const navLinks = [
    { href: "/dashboard", label: t.nav.inbox, icon: Inbox, show: true },
    {
      href: "/console",
      label: t.nav.console,
      icon: Send,
      show:
        user?.role === "admin" ||
        user?.role === "operator" ||
        user?.role === "developer",
    },
    { href: "/channels", label: t.nav.channels, icon: Radio, show: true },
    {
      href: "/templates",
      label: t.nav.templates,
      icon: FileText,
      show: user?.role === "admin" || user?.role === "operator",
    },
    {
      href: "/analytics",
      label: t.nav.analytics,
      icon: BarChart3,
      show:
        user?.role === "admin" ||
        user?.role === "operator" ||
        user?.role === "developer",
    },
    {
      href: "/developer",
      label: t.nav.developer,
      icon: Code2,
      show: user?.role === "admin" || user?.role === "developer",
    },
    {
      href: "/preferences",
      label: t.nav.preferences,
      icon: Settings,
      show: true,
    },
  ].filter((l) => l.show);

  const connColor =
    connectionState === "live"
      ? "bg-emerald-500"
      : connectionState === "reconnecting"
      ? "bg-amber-500"
      : "bg-slate-400";

  const connLabel =
    connectionState === "live"
      ? t.connection.live
      : connectionState === "reconnecting"
      ? t.connection.reconnecting
      : t.connection.offline;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/80 backdrop-blur-xl dark:border-slate-800/80 dark:bg-slate-950/80">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand + Live Status */}
        <div className="flex items-center gap-3">
          <Link
            href={user ? "/dashboard" : "/"}
            className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900 dark:text-white"
          >
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/25">
              <Activity className="h-5 w-5" />
            </span>
            <span className="text-lg">{t.brand}</span>
          </Link>

          {user && (
            <span
              data-testid="sse-status"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100/80 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
            >
              <span className="relative flex h-2 w-2">
                {connectionState === "live" && (
                  <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
                )}
                <span
                  className={`relative inline-flex h-2 w-2 rounded-full ${connColor}`}
                />
              </span>
              {connLabel}
            </span>
          )}
        </div>

        {/* Desktop Nav */}
        {user && (
          <nav className="hidden lg:flex items-center gap-1">
            {navLinks.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-900 dark:hover:text-slate-100"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right Controls */}
        <div className="flex items-center gap-2">
          {/* Language Switcher */}
          <button
            type="button"
            data-testid="lang-toggle"
            onClick={() => setLocale(locale === "es" ? "en" : "es")}
            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {locale === "es" ? "ES" : "EN"}
          </button>

          {/* Theme Toggle */}
          <button
            type="button"
            data-testid="theme-toggle"
            onClick={toggleTheme}
            aria-label="Toggle theme"
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-indigo-600" />
            )}
          </button>

          {/* Notification Bell */}
          {user && (
            <div className="relative">
              <button
                type="button"
                data-testid="bell-button"
                onClick={() => setBellOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-700 transition hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span
                    data-testid="unread-badge"
                    className="absolute -top-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow"
                  >
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              {bellOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-800 dark:bg-slate-900">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2 dark:border-slate-800">
                    <span className="text-sm font-semibold">
                      {t.inbox.title}
                    </span>
                    {unreadCount > 0 && (
                      <button
                        type="button"
                        onClick={() => performDeliveryAction("mark_all_read")}
                        className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                      >
                        {t.inbox.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                    {items.slice(0, 6).map((item) => (
                      <div
                        key={item.deliveryId}
                        onClick={() => {
                          if (item.deliveryStatus === "delivered") {
                            performDeliveryAction("mark_read", [
                              item.deliveryId,
                            ]);
                          }
                          setBellOpen(false);
                          router.push("/dashboard");
                        }}
                        className={`cursor-pointer rounded-xl p-2.5 text-left transition ${
                          item.deliveryStatus === "delivered"
                            ? "bg-indigo-50/70 dark:bg-indigo-500/10"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {item.body}
                        </p>
                      </div>
                    ))}
                    {items.length === 0 && (
                      <p className="py-6 text-center text-xs text-slate-500">
                        {t.inbox.empty}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* User Info & Logout */}
          {user && (
            <div className="hidden sm:flex items-center gap-2 pl-1">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white"
                style={{ backgroundColor: user.avatarColor }}
                title={`${user.name} (${user.role})`}
              >
                {user.name.slice(0, 2).toUpperCase()}
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title={t.nav.logout}
                className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-100 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-rose-400"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Mobile menu button */}
          {user && (
            <button
              type="button"
              onClick={() => setMobileOpen((o) => !o)}
              className="lg:hidden rounded-lg border border-slate-200 p-2 text-slate-700 dark:border-slate-800 dark:text-slate-200"
              aria-label="Menu"
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Mobile Nav Drawer */}
      {user && mobileOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1 dark:border-slate-800 dark:bg-slate-950">
          {navLinks.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium ${
                  active
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300"
                    : "text-slate-600 dark:text-slate-300"
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 dark:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
            {t.nav.logout}
          </button>
        </div>
      )}
    </header>
  );
}
