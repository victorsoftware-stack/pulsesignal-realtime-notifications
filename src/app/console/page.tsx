"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { Send, Sparkles } from "lucide-react";

interface ChannelOption {
  id: string;
  slug: string;
  nameEs: string;
  nameEn: string;
}

interface UserOption {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface TemplateOption {
  id: string;
  slug: string;
  category: "info" | "success" | "warning" | "critical" | "system";
  priority: "low" | "normal" | "high" | "urgent";
  titleEs: string;
  titleEn: string;
  bodyEs: string;
  bodyEn: string;
  ctaLabelEs: string | null;
  ctaLabelEn: string | null;
}

export default function ConsolePage() {
  const { user, t, locale } = useApp();
  const router = useRouter();

  const [targetType, setTargetType] = useState<"user" | "channel" | "broadcast">("broadcast");
  const [targetUserId, setTargetUserId] = useState("");
  const [channelId, setChannelId] = useState("");
  const [category, setCategory] = useState<"info" | "success" | "warning" | "critical" | "system">("info");
  const [priority, setPriority] = useState<"low" | "normal" | "high" | "urgent">("normal");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [ctaLabel, setCtaLabel] = useState("");
  const [ctaUrl, setCtaUrl] = useState("");
  const [idempotencyKey, setIdempotencyKey] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");

  const [usersList, setUsersList] = useState<UserOption[]>([]);
  const [channelsList, setChannelsList] = useState<ChannelOption[]>([]);
  const [templatesList, setTemplatesList] = useState<TemplateOption[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; msg: string } | null>(null);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    Promise.all([
      fetch("/api/channels").then((r) => (r.ok ? r.json() : { channels: [] })),
      fetch("/api/templates").then((r) => (r.ok ? r.json() : { templates: [] })),
      fetch("/api/users").then((r) => (r.ok ? r.json() : { users: [] })),
    ]).then(([ch, tp, us]) => {
      setChannelsList(ch.channels || []);
      setTemplatesList(tp.templates || []);
      setUsersList(us.users || []);
      if (ch.channels?.[0]) setChannelId(ch.channels[0].id);
      if (us.users?.[0]) setTargetUserId(us.users[0].id);
    });
  }, [user, router]);

  if (!user) return null;

  const canSend =
    user.role === "admin" ||
    user.role === "operator" ||
    user.role === "developer";

  if (!canSend) {
    return (
      <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-6 text-sm text-amber-700 dark:text-amber-300">
        {t.console.forbidden}
      </div>
    );
  }

  const applyTemplate = (tplId: string) => {
    const tpl = templatesList.find((item) => item.id === tplId);
    if (!tpl) return;
    setCategory(tpl.category);
    setPriority(tpl.priority);
    setTitle(locale === "es" ? tpl.titleEs : tpl.titleEn);
    setBody(locale === "es" ? tpl.bodyEs : tpl.bodyEn);
    setCtaLabel((locale === "es" ? tpl.ctaLabelEs : tpl.ctaLabelEn) || "");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      const res = await fetch("/api/notifications", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetType,
          targetUserId: targetType === "user" ? targetUserId : undefined,
          channelId: targetType === "channel" ? channelId : undefined,
          category,
          priority,
          title,
          body,
          ctaLabel: ctaLabel.trim() || null,
          ctaUrl: ctaUrl.trim() || null,
          idempotencyKey: idempotencyKey.trim() || undefined,
          scheduledFor: scheduledFor
            ? new Date(scheduledFor).toISOString()
            : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: "err", msg: data.error || "Dispatch failed" });
        return;
      }

      setFeedback({
        type: "ok",
        msg: data.deduplicated
          ? t.console.dedupInfo
          : `${t.console.sentSuccess} (${data.deliveredCount})`,
      });
      setTitle("");
      setBody("");
      setIdempotencyKey("");
    } catch {
      setFeedback({ type: "err", msg: "Network error" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.console.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.console.subtitle}
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-5 rounded-3xl border border-slate-200/80 bg-white/85 p-6 shadow-xl backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/85"
      >
        {/* Template Picker */}
        <div>
          <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
            {t.console.useTemplate}
          </label>
          <select
            onChange={(e) => applyTemplate(e.target.value)}
            defaultValue=""
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          >
            <option value="">{t.console.noTemplate}</option>
            {templatesList.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.slug} — {locale === "es" ? tpl.titleEs : tpl.titleEn}
              </option>
            ))}
          </select>
        </div>

        {/* Target & Segment */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.targetType}
            </label>
            <select
              data-testid="console-target-type"
              value={targetType}
              onChange={(e) =>
                setTargetType(e.target.value as "user" | "channel" | "broadcast")
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="broadcast">{t.console.targetBroadcast}</option>
              <option value="channel">{t.console.targetChannel}</option>
              <option value="user">{t.console.targetUser}</option>
            </select>
          </div>

          {targetType === "user" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t.console.selectUser}
              </label>
              <select
                value={targetUserId}
                onChange={(e) => setTargetUserId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {usersList.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          {targetType === "channel" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                {t.console.selectChannel}
              </label>
              <select
                value={channelId}
                onChange={(e) => setChannelId(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              >
                {channelsList.map((c) => (
                  <option key={c.id} value={c.id}>
                    {locale === "es" ? c.nameEs : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Category & Priority */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.category}
            </label>
            <select
              data-testid="console-category"
              value={category}
              onChange={(e) =>
                setCategory(
                  e.target.value as
                    | "info"
                    | "success"
                    | "warning"
                    | "critical"
                    | "system"
                )
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="info">{t.inbox.categories.info}</option>
              <option value="success">{t.inbox.categories.success}</option>
              <option value="warning">{t.inbox.categories.warning}</option>
              <option value="critical">{t.inbox.categories.critical}</option>
              <option value="system">{t.inbox.categories.system}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.priority}
            </label>
            <select
              data-testid="console-priority"
              value={priority}
              onChange={(e) =>
                setPriority(
                  e.target.value as "low" | "normal" | "high" | "urgent"
                )
              }
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-800 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            >
              <option value="low">{t.inbox.priorities.low}</option>
              <option value="normal">{t.inbox.priorities.normal}</option>
              <option value="high">{t.inbox.priorities.high}</option>
              <option value="urgent">{t.inbox.priorities.urgent}</option>
            </select>
          </div>
        </div>

        {/* Title & Body */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {t.console.titleLabel}
          </label>
          <input
            type="text"
            required
            data-testid="console-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
            {t.console.bodyLabel}
          </label>
          <textarea
            required
            rows={3}
            data-testid="console-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
        </div>

        {/* Optional CTA & Idempotency */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.ctaLabel}
            </label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.ctaUrl}
            </label>
            <input
              type="text"
              value={ctaUrl}
              onChange={(e) => setCtaUrl(e.target.value)}
              placeholder="/analytics"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.idempotencyKey}
            </label>
            <input
              type="text"
              value={idempotencyKey}
              onChange={(e) => setIdempotencyKey(e.target.value)}
              placeholder="evt-deploy-2026-001"
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
              {t.console.scheduleLabel}
            </label>
            <input
              type="datetime-local"
              value={scheduledFor}
              onChange={(e) => setScheduledFor(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>
        </div>

        {feedback && (
          <div
            data-testid="console-feedback"
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              feedback.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            {feedback.msg}
          </div>
        )}

        <button
          type="submit"
          disabled={submitting}
          data-testid="console-submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 transition hover:from-indigo-500 hover:to-violet-500 disabled:opacity-60"
        >
          <Send className="h-4 w-4" />
          {submitting ? t.console.sending : t.console.sendNow}
        </button>
      </form>
    </div>
  );
}
