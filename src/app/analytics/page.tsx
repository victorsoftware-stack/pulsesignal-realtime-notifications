"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/providers/AppProvider";
import { BarChart3, Download } from "lucide-react";

interface AnalyticsPayload {
  summary: {
    totalNotifications: number;
    totalDeliveries: number;
    deliveryRate: number;
    readRate: number;
    failedCount: number;
  };
  byCategory: { category: string; total: number }[];
  byPriority: { priority: string; total: number }[];
  recentLogs: {
    id: string;
    action: string;
    resourceType: string;
    actorEmail: string | null;
    createdAt: string;
  }[];
}

export default function AnalyticsPage() {
  const { user, t, locale } = useApp();
  const router = useRouter();
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    if (!user) {
      router.replace("/");
      return;
    }
    fetch("/api/analytics")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setData(d);
      });
  }, [user, router]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {t.analytics.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.analytics.subtitle}
          </p>
        </div>

        <a
          href="/api/analytics?export=csv"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
        >
          <Download className="h-4 w-4" />
          {t.analytics.exportCsv}
        </a>
      </div>

      {data && (
        <>
          {/* KPI Cards */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <p className="text-xs font-medium text-slate-500">
                {t.analytics.totalSent}
              </p>
              <p className="mt-2 text-3xl font-bold text-slate-900 dark:text-white">
                {data.summary.totalNotifications}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <p className="text-xs font-medium text-slate-500">
                {t.analytics.totalDeliveries}
              </p>
              <p className="mt-2 text-3xl font-bold text-indigo-600 dark:text-indigo-400">
                {data.summary.totalDeliveries}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <p className="text-xs font-medium text-slate-500">
                {t.analytics.deliveryRate}
              </p>
              <p className="mt-2 text-3xl font-bold text-emerald-600 dark:text-emerald-400">
                {data.summary.deliveryRate}%
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <p className="text-xs font-medium text-slate-500">
                {t.analytics.readRate}
              </p>
              <p className="mt-2 text-3xl font-bold text-sky-600 dark:text-sky-400">
                {data.summary.readRate}%
              </p>
            </div>
          </div>

          {/* Breakdowns */}
          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-indigo-500" />
                {t.analytics.byCategory}
              </h2>
              <div className="mt-4 space-y-2.5">
                {data.byCategory.map((row) => (
                  <div key={row.category} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-slate-600 dark:text-slate-300">
                        {row.category}
                      </span>
                      <span className="font-semibold">{row.total}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (row.total /
                                Math.max(1, data.summary.totalNotifications)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
              <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-emerald-500" />
                {t.analytics.byPriority}
              </h2>
              <div className="mt-4 space-y-2.5">
                {data.byPriority.map((row) => (
                  <div key={row.priority} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="capitalize text-slate-600 dark:text-slate-300">
                        {row.priority}
                      </span>
                      <span className="font-semibold">{row.total}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (row.total /
                                Math.max(1, data.summary.totalNotifications)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Audit Log */}
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/75">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {t.analytics.auditLog}
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-2 pr-4">Action</th>
                    <th className="py-2 pr-4">Resource</th>
                    <th className="py-2 pr-4">Actor</th>
                    <th className="py-2">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {data.recentLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pr-4 font-mono text-indigo-600 dark:text-indigo-400">
                        {log.action}
                      </td>
                      <td className="py-2 pr-4">{log.resourceType}</td>
                      <td className="py-2 pr-4 text-slate-500">
                        {log.actorEmail || "system"}
                      </td>
                      <td className="py-2 text-slate-500">
                        {new Date(log.createdAt).toLocaleString(
                          locale === "es" ? "es-ES" : "en-US"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
