"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { BellRing, MoonStar, Save } from "lucide-react";

export default function PreferencesPage() {
  const { user, t, locale, theme } = useApp();
  const router = useRouter();

  const [categoryPrefs, setCategoryPrefs] = useState<Record<string, boolean>>({
    info: true,
    success: true,
    warning: true,
    critical: true,
    system: true,
  });
  const [channelPrefs, setChannelPrefs] = useState({
    in_app: true,
    web_push: true,
  });
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietStart, setQuietStart] = useState("22:00");
  const [quietEnd, setQuietEnd] = useState("07:00");
  const [timezone, setTimezone] = useState("America/Bogota");
  const [criticalBypassQuiet, setCriticalBypassQuiet] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    fetch("/api/preferences")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data?.preferences) return;
        const p = data.preferences;
        setCategoryPrefs(p.categoryPrefs);
        setChannelPrefs(p.channelPrefs);
        setQuietHoursEnabled(p.quietHoursEnabled);
        setQuietStart(p.quietStart);
        setQuietEnd(p.quietEnd);
        setTimezone(p.timezone);
        setCriticalBypassQuiet(p.criticalBypassQuiet);
        setSoundEnabled(p.soundEnabled);
      });
  }, [user, router]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavedMsg(null);
    const res = await fetch("/api/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        categoryPrefs,
        channelPrefs,
        quietHoursEnabled,
        quietStart,
        quietEnd,
        timezone,
        criticalBypassQuiet,
        soundEnabled,
        locale,
        theme,
      }),
    });
    if (res.ok) {
      setSavedMsg(t.preferences.savedMsg);
    }
  };

  const enableWebPush = async () => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
      setPushStatus("Web Push is not supported in this browser.");
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm !== "granted") {
      setPushStatus("Permission denied.");
      return;
    }
    const reg = await navigator.serviceWorker.register("/sw.js");
    const vapidKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
    if (!vapidKey) {
      setPushStatus("Service Worker registered (VAPID key optional in dev).");
      return;
    }
    const sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: vapidKey,
    });
    await fetch("/api/push/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(sub.toJSON()),
    });
    setPushStatus("Web Push active!");
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.preferences.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.preferences.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="space-y-6 rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85"
      >
        {/* Categories */}
        <div>
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.preferences.categoriesTitle}
          </h2>
          <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3">
            {(["info", "success", "warning", "critical", "system"] as const).map(
              (cat) => (
                <label
                  key={cat}
                  className="flex cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <input
                    type="checkbox"
                    checked={categoryPrefs[cat] ?? true}
                    onChange={(e) =>
                      setCategoryPrefs((prev) => ({
                        ...prev,
                        [cat]: e.target.checked,
                      }))
                    }
                    className="rounded text-indigo-600"
                  />
                  {t.inbox.categories[cat]}
                </label>
              )
            )}
          </div>
        </div>

        {/* Channels & Web Push */}
        <div className="border-t border-slate-200 pt-5 dark:border-slate-800">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            {t.preferences.channelsTitle}
          </h2>
          <div className="mt-3 space-y-2.5">
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={channelPrefs.in_app}
                onChange={(e) =>
                  setChannelPrefs((p) => ({ ...p, in_app: e.target.checked }))
                }
              />
              {t.preferences.inAppChannel}
            </label>
            <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={channelPrefs.web_push}
                onChange={(e) =>
                  setChannelPrefs((p) => ({ ...p, web_push: e.target.checked }))
                }
              />
              {t.preferences.webPushChannel}
            </label>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={enableWebPush}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300"
              >
                <BellRing className="h-3.5 w-3.5" />
                {t.preferences.enablePushBtn}
              </button>
              {pushStatus && (
                <span className="text-xs text-slate-500">{pushStatus}</span>
              )}
            </div>
          </div>
        </div>

        {/* Quiet Hours */}
        <div className="border-t border-slate-200 pt-5 space-y-3 dark:border-slate-800">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
            <MoonStar className="h-4 w-4 text-indigo-500" />
            {t.preferences.quietHoursTitle}
          </h2>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              data-testid="quiet-hours-toggle"
              checked={quietHoursEnabled}
              onChange={(e) => setQuietHoursEnabled(e.target.checked)}
            />
            {t.preferences.quietEnabled}
          </label>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                {t.preferences.quietStart}
              </label>
              <input
                type="time"
                value={quietStart}
                onChange={(e) => setQuietStart(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                {t.preferences.quietEnd}
              </label>
              <input
                type="time"
                value={quietEnd}
                onChange={(e) => setQuietEnd(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-500">
                {t.preferences.timezone}
              </label>
              <input
                type="text"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={criticalBypassQuiet}
              onChange={(e) => setCriticalBypassQuiet(e.target.checked)}
            />
            {t.preferences.criticalBypass}
          </label>

          <label className="flex items-center gap-2.5 text-xs font-medium text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={soundEnabled}
              onChange={(e) => setSoundEnabled(e.target.checked)}
            />
            {t.preferences.soundEnabled}
          </label>
        </div>

        {savedMsg && (
          <div
            data-testid="prefs-saved"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-700 dark:text-emerald-300"
          >
            {savedMsg}
          </div>
        )}

        <button
          type="submit"
          data-testid="prefs-save"
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-indigo-500"
        >
          <Save className="h-4 w-4" />
          {t.preferences.saveBtn}
        </button>
      </form>
    </div>
  );
}
