"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp, type InboxItem } from "@/components/providers/AppProvider";
import {
  AlertTriangle,
  Archive,
  Check,
  CheckCheck,
  CheckCircle2,
  ExternalLink,
  Info,
  MailOpen,
  Search,
  ShieldAlert,
  Sparkles,
} from "lucide-react";

function CategoryBadge({
  category,
  label,
}: {
  category: InboxItem["category"];
  label: string;
}) {
  const styles: Record<InboxItem["category"], string> = {
    info: "bg-sky-500/10 text-sky-700 border-sky-500/20 dark:text-sky-300",
    success:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/20 dark:text-emerald-300",
    warning:
      "bg-amber-500/10 text-amber-700 border-amber-500/20 dark:text-amber-300",
    critical:
      "bg-rose-500/10 text-rose-700 border-rose-500/20 dark:text-rose-300",
    system:
      "bg-indigo-500/10 text-indigo-700 border-indigo-500/20 dark:text-indigo-300",
  };

  const icons: Record<InboxItem["category"], React.ReactNode> = {
    info: <Info className="h-3.5 w-3.5" />,
    success: <CheckCircle2 className="h-3.5 w-3.5" />,
    warning: <AlertTriangle className="h-3.5 w-3.5" />,
    critical: <ShieldAlert className="h-3.5 w-3.5" />,
    system: <Sparkles className="h-3.5 w-3.5" />,
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${styles[category]}`}
    >
      {icons[category]}
      {label}
    </span>
  );
}

export default function DashboardPage() {
  const {
    user,
    t,
    locale,
    items,
    unreadCount,
    performDeliveryAction,
    refreshInbox,
  } = useApp();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<
    "all" | "unread" | "read" | "archived"
  >("all");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [priorityFilter, setPriorityFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [archivedItems, setArchivedItems] = useState<InboxItem[] | null>(null);

  React.useEffect(() => {
    if (!user) {
      router.replace("/");
    }
  }, [user, router]);

  const loadArchived = async () => {
    const res = await fetch("/api/notifications?status=archived&limit=50");
    if (res.ok) {
      const data = await res.json();
      setArchivedItems(data.items || []);
    }
  };

  const handleStatusChange = (
    next: "all" | "unread" | "read" | "archived"
  ) => {
    setStatusFilter(next);
    if (next === "archived") {
      loadArchived();
    } else {
      setArchivedItems(null);
    }
  };

  const filteredItems = useMemo(() => {
    const source =
      statusFilter === "archived" && archivedItems ? archivedItems : items;

    return source.filter((item) => {
      if (statusFilter === "unread" && item.deliveryStatus !== "delivered") {
        return false;
      }
      if (statusFilter === "read" && item.deliveryStatus !== "read") {
        return false;
      }
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (priorityFilter !== "all" && item.priority !== priorityFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !item.title.toLowerCase().includes(q) &&
          !item.body.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [
    items,
    archivedItems,
    statusFilter,
    categoryFilter,
    priorityFilter,
    search,
  ]);

  if (!user) return null;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {t.inbox.title}
            </h1>
            <span className="rounded-full bg-indigo-600/10 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
              {unreadCount} {t.inbox.unreadBadge}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {t.inbox.subtitle}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            data-testid="mark-all-read"
            onClick={() => performDeliveryAction("mark_all_read")}
            className="inline-flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
          >
            <CheckCheck className="h-4 w-4" />
            {t.inbox.markAllRead}
          </button>
        )}
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white/80 p-4 backdrop-blur-md lg:flex-row lg:items-center lg:justify-between dark:border-slate-800 dark:bg-slate-900/75">
        <div className="flex flex-wrap gap-1.5">
          {(["all", "unread", "read", "archived"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => handleStatusChange(tab)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === tab
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              }`}
            >
              {t.inbox.filters[tab]}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.inbox.searchPlaceholder}
              className="w-full sm:w-56 rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-1.5 text-xs text-slate-900 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            aria-label="Category filter"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">{t.inbox.categories.all}</option>
            <option value="info">{t.inbox.categories.info}</option>
            <option value="success">{t.inbox.categories.success}</option>
            <option value="warning">{t.inbox.categories.warning}</option>
            <option value="critical">{t.inbox.categories.critical}</option>
            <option value="system">{t.inbox.categories.system}</option>
          </select>

          <select
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
            aria-label="Priority filter"
            className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200"
          >
            <option value="all">{t.inbox.priorities.all}</option>
            <option value="low">{t.inbox.priorities.low}</option>
            <option value="normal">{t.inbox.priorities.normal}</option>
            <option value="high">{t.inbox.priorities.high}</option>
            <option value="urgent">{t.inbox.priorities.urgent}</option>
          </select>
        </div>
      </div>

      {/* Notification List */}
      <div className="space-y-3" data-testid="inbox-list">
        {filteredItems.map((item) => {
          const isUnread = item.deliveryStatus === "delivered";
          const channelName =
            locale === "es" ? item.channelNameEs : item.channelNameEn;

          return (
            <article
              key={item.deliveryId}
              data-testid="notification-card"
              className={`group relative rounded-2xl border p-4 sm:p-5 transition-all backdrop-blur-md ${
                isUnread
                  ? "border-indigo-300 bg-white/95 shadow-md shadow-indigo-500/5 dark:border-indigo-500/40 dark:bg-slate-900/95"
                  : "border-slate-200/80 bg-white/70 dark:border-slate-800/80 dark:bg-slate-900/60"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {isUnread && (
                      <span
                        className="h-2 w-2 rounded-full bg-indigo-600 dark:bg-indigo-400"
                        title="Unread"
                      />
                    )}
                    <CategoryBadge
                      category={item.category}
                      label={t.inbox.categories[item.category]}
                    />
                    <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                      {t.inbox.priorities[item.priority]}
                    </span>
                    {channelName && (
                      <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor: item.channelColor || "#6366F1",
                          }}
                        />
                        {channelName}
                      </span>
                    )}
                    <span className="text-[11px] text-slate-400">
                      {new Date(item.createdAt).toLocaleString(
                        locale === "es" ? "es-ES" : "en-US"
                      )}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                    {item.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {item.body}
                  </p>

                  {item.ctaUrl && item.ctaLabel && (
                    <div className="pt-1">
                      <a
                        href={item.ctaUrl}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-300 dark:hover:bg-indigo-500/25"
                      >
                        {item.ctaLabel}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>

                {/* Actions */}
                <div className="flex items-center gap-1.5 self-end sm:self-start shrink-0">
                  {isUnread ? (
                    <button
                      type="button"
                      onClick={() =>
                        performDeliveryAction("mark_read", [item.deliveryId])
                      }
                      title={t.inbox.actions.markRead}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-emerald-400"
                    >
                      <Check className="h-4 w-4" />
                    </button>
                  ) : (
                    statusFilter !== "archived" && (
                      <button
                        type="button"
                        onClick={() =>
                          performDeliveryAction("mark_unread", [item.deliveryId])
                        }
                        title={t.inbox.actions.markUnread}
                        className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                      >
                        <MailOpen className="h-4 w-4" />
                      </button>
                    )
                  )}

                  {statusFilter !== "archived" && (
                    <button
                      type="button"
                      onClick={async () => {
                        await performDeliveryAction("archive", [
                          item.deliveryId,
                        ]);
                        await refreshInbox();
                      }}
                      title={t.inbox.actions.archive}
                      className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 transition hover:border-amber-400 hover:text-amber-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:text-amber-400"
                    >
                      <Archive className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}

        {filteredItems.length === 0 && (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-12 text-center dark:border-slate-700 dark:bg-slate-900/40">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t.inbox.empty}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
