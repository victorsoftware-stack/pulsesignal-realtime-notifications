"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { FileText, Plus } from "lucide-react";

interface TemplateRow {
  id: string;
  slug: string;
  category: string;
  priority: string;
  titleEs: string;
  titleEn: string;
  bodyEs: string;
  bodyEn: string;
  variables: string[];
}

export default function TemplatesPage() {
  const { user, t, locale } = useApp();
  const router = useRouter();
  const [templates, setTemplates] = useState<TemplateRow[]>([]);
  const [slug, setSlug] = useState("");
  const [titleEs, setTitleEs] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [bodyEs, setBodyEs] = useState("");
  const [bodyEn, setBodyEn] = useState("");

  const loadTemplates = useCallback(async () => {
    const res = await fetch("/api/templates");
    if (res.ok) {
      const data = await res.json();
      setTemplates(data.templates || []);
    }
  }, []);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    let cancelled = false;
    fetch("/api/templates")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!cancelled && data) setTemplates(data.templates || []);
      });
    return () => {
      cancelled = true;
    };
  }, [user, router]);

  if (!user) return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        slug,
        category: "info",
        priority: "normal",
        titleEs,
        titleEn,
        bodyEs,
        bodyEn,
        variables: ["usuario", "recurso"],
      }),
    });
    if (res.ok) {
      setSlug("");
      setTitleEs("");
      setTitleEn("");
      setBodyEs("");
      setBodyEn("");
      await loadTemplates();
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t.templates.title}
        </h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          {t.templates.subtitle}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {templates.map((tpl) => (
          <div
            key={tpl.id}
            className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 space-y-2 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400">
                <FileText className="h-4 w-4" />
                {tpl.slug}
              </span>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase dark:bg-slate-800">
                {tpl.category} · {tpl.priority}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {locale === "es" ? tpl.titleEs : tpl.titleEn}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {locale === "es" ? tpl.bodyEs : tpl.bodyEn}
            </p>
            {tpl.variables.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-2">
                {tpl.variables.map((v) => (
                  <code
                    key={v}
                    className="rounded bg-indigo-500/10 px-1.5 py-0.5 text-[10px] text-indigo-700 dark:text-indigo-300"
                  >
                    {`{{${v}}}`}
                  </code>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>

      {(user.role === "admin" || user.role === "operator") && (
        <form
          onSubmit={handleCreate}
          className="rounded-2xl border border-slate-200/80 bg-white/80 p-6 space-y-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75"
        >
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
            <Plus className="h-4 w-4 text-indigo-500" />
            {t.templates.createTitle}
          </h2>
          <input
            type="text"
            required
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={t.templates.slug}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              value={titleEs}
              onChange={(e) => setTitleEs(e.target.value)}
              placeholder={t.templates.titleEs}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              type="text"
              required
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              placeholder={t.templates.titleEn}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <textarea
              required
              rows={2}
              value={bodyEs}
              onChange={(e) => setBodyEs(e.target.value)}
              placeholder={t.templates.bodyEs}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
            <textarea
              required
              rows={2}
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              placeholder={t.templates.bodyEn}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            {t.templates.createBtn}
          </button>
        </form>
      )}
    </div>
  );
}
