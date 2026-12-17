"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { Lock, Plus, Radio } from "lucide-react";

interface ChannelRow {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
  descriptionEs: string;
  descriptionEn: string;
  color: string;
  isPublic: boolean;
  subscribed: boolean;
}

export default function ChannelsPage() {
  const { user, t, locale } = useApp();
  const router = useRouter();
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [slug, setSlug] = useState("");
  const [nameEs, setNameEs] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [descriptionEs, setDescriptionEs] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");

  const loadChannels = useCallback(async () => {
    const res = await fetch("/api/channels");
    if (res.ok) {
      const data = await res.json();
      setChannels(data.channels || []);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    let cancelled = false;
    fetch("/api/channels")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setChannels(data.channels || []);
      });
    return () => {
      cancelled = true;
    };
  }, [user, router]);

  if (!user) return null;

  const toggleSubscribe = async (channelId: string, current: boolean) => {
    const res = await fetch("/api/channels/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ channelId, subscribed: !current }),
    });
    if (res.ok) {
      await loadChannels();
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/channels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        nameEs,
        nameEn,
        descriptionEs,
        descriptionEn,
        isPublic: true,
      }),
    });
    if (res.ok) {
      setSlug("");
      setNameEs("");
      setNameEn("");
      setDescriptionEs("");
      setDescriptionEn("");
      await loadChannels();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.channels.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.channels.subtitle}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {channels.map((ch) => (
          <div
            key={ch.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: ch.color }}
                  />
                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {locale === "es" ? ch.nameEs : ch.nameEn}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {!ch.isPublic && <Lock className="h-3 w-3" />}
                  {ch.isPublic
                    ? t.channels.publicBadge
                    : t.channels.restrictedBadge}
                </span>
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">
                {locale === "es" ? ch.descriptionEs : ch.descriptionEn}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
              <code className="text-[11px] text-slate-500">#{ch.slug}</code>
              {(ch.isPublic || user.role === "admin") && (
                <button
                  type="button"
                  onClick={() => toggleSubscribe(ch.id, ch.subscribed)}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                    ch.subscribed
                      ? "bg-emerald-500/15 text-emerald-700 hover:bg-rose-500/15 hover:text-rose-600 dark:text-emerald-300"
                      : "bg-indigo-600 text-white hover:bg-indigo-500"
                  }`}
                >
                  <Radio className="h-3.5 w-3.5" />
                  {ch.subscribed ? t.channels.subscribed : t.channels.subscribe}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {user.role === "admin" && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 space-y-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-indigo-500" />
            {t.channels.createTitle}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <input
              type="text"
              required
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              placeholder={t.channels.slug}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={nameEs}
              onChange={(e) => setNameEs(e.target.value)}
              placeholder={t.channels.nameEs}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={nameEn}
              onChange={(e) => setNameEn(e.target.value)}
              placeholder={t.channels.nameEn}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={descriptionEs}
              onChange={(e) => setDescriptionEs(e.target.value)}
              placeholder={t.channels.descEs}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={descriptionEn}
              onChange={(e) => setDescriptionEn(e.target.value)}
              placeholder={t.channels.descEn}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {t.channels.createBtn}
          </button>
        </form>
      )}
    </div>
  );
}
