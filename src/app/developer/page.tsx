"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { KeyRound, Trash2, Webhook } from "lucide-react";

interface ApiKeyRow {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  revokedAt: string | null;
  createdAt: string;
}

interface WebhookRow {
  id: string;
  name: string;
  url: string;
  isActive: boolean;
  lastStatus: number | null;
  createdAt: string;
}

export default function DeveloperPage() {
  const { user, t } = useApp();
  const router = useRouter();

  const [keys, setKeys] = useState<ApiKeyRow[]>([]);
  const [webhooksList, setWebhooksList] = useState<WebhookRow[]>([]);
  const [keyName, setKeyName] = useState("");
  const [newPlainKey, setNewPlainKey] = useState<string | null>(null);

  const [whName, setWhName] = useState("");
  const [whUrl, setWhUrl] = useState("");
  const [whError, setWhError] = useState<string | null>(null);
  const [newWhSecret, setNewWhSecret] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const [kRes, wRes] = await Promise.all([
      fetch("/api/developer/keys"),
      fetch("/api/developer/webhooks"),
    ]);
    if (kRes.ok) {
      const kData = await kRes.json();
      setKeys(kData.keys || []);
    }
    if (wRes.ok) {
      const wData = await wRes.json();
      setWebhooksList(wData.webhooks || []);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    let cancelled = false;
    Promise.all([
      fetch("/api/developer/keys").then((r) => (r.ok ? r.json() : null)),
      fetch("/api/developer/webhooks").then((r) => (r.ok ? r.json() : null)),
    ]).then(([kData, wData]) => {
      if (cancelled) return;
      if (kData) setKeys(kData.keys || []);
      if (wData) setWebhooksList(wData.webhooks || []);
    });
    return () => {
      cancelled = true;
    };
  }, [user, router]);

  if (!user) return null;

  const createKey = async (e: React.FormEvent) => {
    e.preventDefault();
    setNewPlainKey(null);
    const res = await fetch("/api/developer/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: keyName,
        scopes: ["notifications:write", "notifications:read"],
      }),
    });
    if (res.ok) {
      const data = await res.json();
      setNewPlainKey(data.plaintextKey);
      setKeyName("");
      await loadData();
    }
  };

  const revokeKey = async (id: string) => {
    await fetch(`/api/developer/keys?id=${id}`, { method: "DELETE" });
    await loadData();
  };

  const createWebhook = async (e: React.FormEvent) => {
    e.preventDefault();
    setWhError(null);
    setNewWhSecret(null);
    const res = await fetch("/api/developer/webhooks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: whName,
        url: whUrl,
        events: ["notification.sent"],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setWhError(data.error || "Invalid webhook URL");
      return;
    }
    setNewWhSecret(data.signingSecret);
    setWhName("");
    setWhUrl("");
    await loadData();
  };

  const deleteWebhook = async (id: string) => {
    await fetch(`/api/developer/webhooks?id=${id}`, { method: "DELETE" });
    await loadData();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.developer.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.developer.subtitle}
        </p>
      </div>

      {/* API Keys */}
      <section className="rounded-3xl border border-slate-200/80 bg-white/85 p-6 space-y-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <KeyRound className="h-4 w-4 text-indigo-500" />
          {t.developer.apiKeysTitle}
        </h2>

        <form onSubmit={createKey} className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            required
            value={keyName}
            onChange={(e) => setKeyName(e.target.value)}
            placeholder={t.developer.newKeyName}
            className="flex-1 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {t.developer.createKeyBtn}
          </button>
        </form>

        {newPlainKey && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
            <p className="font-semibold text-emerald-700 dark:text-emerald-300">
              {t.developer.copyOnce}
            </p>
            <code className="mt-1 block break-all font-mono text-slate-900 dark:text-white">
              {newPlainKey}
            </code>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {keys.map((k) => (
            <div
              key={k.id}
              className="flex items-center justify-between py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {k.name}
                </p>
                <code className="text-slate-500">{k.keyPrefix}••••</code>
              </div>
              {k.revokedAt ? (
                <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-rose-600">
                  {t.developer.revoked}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => revokeKey(k.id)}
                  className="text-rose-600 hover:underline"
                >
                  {t.developer.revoke}
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Webhooks */}
      <section className="rounded-3xl border border-slate-200/80 bg-white/85 p-6 space-y-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
          <Webhook className="h-4 w-4 text-emerald-500" />
          {t.developer.webhooksTitle}
        </h2>

        <form onSubmit={createWebhook} className="grid gap-2 sm:grid-cols-3">
          <input
            type="text"
            required
            value={whName}
            onChange={(e) => setWhName(e.target.value)}
            placeholder={t.developer.webhookName}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <input
            type="url"
            required
            value={whUrl}
            onChange={(e) => setWhUrl(e.target.value)}
            placeholder={t.developer.webhookUrl}
            className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <button
            type="submit"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
          >
            {t.developer.createWebhookBtn}
          </button>
        </form>

        {whError && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-600 dark:text-rose-400">
            {whError}
          </div>
        )}

        {newWhSecret && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs">
            <p className="font-semibold text-emerald-700 dark:text-emerald-300">
              {t.developer.signingSecretNote}
            </p>
            <code className="mt-1 block break-all font-mono text-slate-900 dark:text-white">
              {newWhSecret}
            </code>
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {webhooksList.map((w) => (
            <div
              key={w.id}
              className="flex items-center justify-between py-3 text-xs"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  {w.name}
                </p>
                <p className="text-slate-500 break-all">{w.url}</p>
              </div>
              <button
                type="button"
                onClick={() => deleteWebhook(w.id)}
                className="p-1.5 text-slate-400 hover:text-rose-600"
                title={t.developer.delete}
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
