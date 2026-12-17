"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import {
  Activity,
  BellRing,
  Lock,
  Radio,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

const DEMO_ACCOUNTS = [
  { email: "admin@pulsesignal.dev", role: "admin" as const, color: "bg-indigo-600" },
  { email: "operator@pulsesignal.dev", role: "operator" as const, color: "bg-sky-600" },
  { email: "developer@pulsesignal.dev", role: "developer" as const, color: "bg-emerald-600" },
  { email: "user@pulsesignal.dev", role: "recipient" as const, color: "bg-amber-600" },
];

export default function HomePage() {
  const { user, setUser, t, locale } = useApp();
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (user) {
      router.replace("/dashboard");
    }
  }, [user, router]);

  const submitAuth = async (
    targetEmail: string,
    targetPassword: string,
    isRegister = false
  ) => {
    setError(null);
    setLoading(true);
    try {
      const endpoint = isRegister ? "/api/auth/register" : "/api/auth/login";
      const payload = isRegister
        ? { name, email: targetEmail, password: targetPassword, locale }
        : { email: targetEmail, password: targetPassword };

      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || t.auth.invalidCreds);
        return;
      }
      setUser(data.user);
      router.push("/dashboard");
    } catch {
      setError("Network error");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    submitAuth(email, password, mode === "register");
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-10 py-6 lg:grid-cols-12 lg:items-center lg:py-12">
      {/* Left Hero */}
      <div className="lg:col-span-7 space-y-6">
        <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3.5 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 motion-safe:animate-ping" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          SSE Streaming + Web Push + Neon PostgreSQL
        </div>

        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl dark:text-white leading-tight">
          {t.auth.welcomeTitle}
        </h1>

        <p className="max-w-xl text-base text-slate-600 sm:text-lg dark:text-slate-300">
          {t.auth.welcomeSubtitle}
        </p>

        {/* Feature Cards */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 text-indigo-600 dark:text-indigo-400 font-semibold text-sm">
              <Zap className="h-4 w-4" />
              {locale === "es" ? "Tiempo Real Resiliente" : "Resilient Real-Time"}
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {locale === "es"
                ? "Reconexión automática con backoff exponencial y recuperación de eventos por cursor."
                : "Automatic exponential backoff reconnection with cursor-based event recovery."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
              <ShieldCheck className="h-4 w-4" />
              {locale === "es" ? "Seguridad OWASP Top 10" : "OWASP Top 10 Security"}
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {locale === "es"
                ? "Control RBAC estricto, anti-IDOR, anti-SSRF en webhooks y firmas HMAC-SHA256."
                : "Strict RBAC, anti-IDOR checks, anti-SSRF webhook validation, and HMAC-SHA256."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 text-amber-600 dark:text-amber-400 font-semibold text-sm">
              <BellRing className="h-4 w-4" />
              {locale === "es" ? "Control de Fatiga" : "Fatigue Control"}
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {locale === "es"
                ? "Horarios silenciosos por zona horaria, filtros por categoría y bypass crítico."
                : "Timezone-aware quiet hours, category toggles, and critical alert bypass."}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200/80 bg-white/75 p-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/70">
            <div className="flex items-center gap-2.5 text-sky-600 dark:text-sky-400 font-semibold text-sm">
              <Radio className="h-4 w-4" />
              {locale === "es" ? "Multi-Canal & API" : "Multi-Channel & API"}
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-slate-400">
              {locale === "es"
                ? "Bandeja in-app, Web Push VAPID, plantillas ES/EN y API Keys con idempotencia."
                : "In-app inbox, VAPID Web Push, ES/EN templates, and idempotent API keys."}
            </p>
          </div>
        </div>
      </div>

      {/* Right Auth Card */}
      <div className="lg:col-span-5">
        <div className="rounded-3xl border border-slate-200/90 bg-white/90 p-6 sm:p-8 shadow-2xl shadow-indigo-500/10 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-900/90 dark:shadow-black/50">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                {mode === "login" ? t.auth.signIn : t.auth.signUp}
              </h2>
            </div>
            <Lock className="h-4 w-4 text-slate-400" />
          </div>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === "register" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  {t.auth.name}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  placeholder="Ada Lovelace"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t.auth.email}
              </label>
              <input
                type="email"
                required
                data-testid="email-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder="admin@pulsesignal.dev"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t.auth.password}
              </label>
              <input
                type="password"
                required
                data-testid="password-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                placeholder="••••••••••••"
              />
            </div>

            {error && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              data-testid="login-submit"
              className="w-full rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
            >
              {loading
                ? "..."
                : mode === "login"
                ? t.auth.signIn
                : t.auth.signUp}
            </button>
          </form>

          <div className="mt-4 text-center">
            <button
              type="button"
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError(null);
              }}
              className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {mode === "login" ? t.auth.noAccount : t.auth.hasAccount}{" "}
              {mode === "login" ? t.auth.signUp : t.auth.signIn}
            </button>
          </div>

          {/* Demo RBAC Quick Login */}
          <div className="mt-6 border-t border-slate-200 pt-5 dark:border-slate-800">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400">
              <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
              {t.auth.demoAccounts}
            </div>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {t.auth.demoNote}
            </p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  data-testid={`demo-${acc.role}`}
                  disabled={loading}
                  onClick={() => submitAuth(acc.email, "PulseDemo2026!", false)}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-2 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-400 hover:bg-indigo-50/50 dark:border-slate-800 dark:bg-slate-950/70 dark:text-slate-200 dark:hover:border-indigo-500/60 dark:hover:bg-indigo-950/30"
                >
                  <span
                    className={`flex h-2 w-2 shrink-0 rounded-full ${acc.color}`}
                  />
                  <span className="truncate">{t.auth.roles[acc.role]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
