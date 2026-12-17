"use client";

import { useApp, type InboxItem } from "@/components/providers/AppProvider";
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";

function CategoryIcon({ category }: { category: InboxItem["category"] }) {
  switch (category) {
    case "success":
      return <CheckCircle2 className="h-5 w-5 text-emerald-500 shrink-0" />;
    case "warning":
      return <AlertTriangle className="h-5 w-5 text-amber-500 shrink-0" />;
    case "critical":
      return <ShieldAlert className="h-5 w-5 text-rose-500 shrink-0" />;
    case "system":
      return <Sparkles className="h-5 w-5 text-indigo-500 shrink-0" />;
    default:
      return <Info className="h-5 w-5 text-sky-500 shrink-0" />;
  }
}

const BORDER_MAP: Record<InboxItem["category"], string> = {
  info: "border-l-sky-500",
  success: "border-l-emerald-500",
  warning: "border-l-amber-500",
  critical: "border-l-rose-500",
  system: "border-l-indigo-500",
};

export function ToastStack() {
  const { toasts, dismissToast, performDeliveryAction } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5 px-4 sm:px-0"
    >
      {toasts.map((toast) => (
        <div
          key={toast.deliveryId}
          role="status"
          className={`group relative flex items-start gap-3 rounded-xl border border-slate-200/80 border-l-4 bg-white/95 p-4 shadow-xl shadow-slate-900/10 backdrop-blur-md transition-all dark:border-slate-800 dark:bg-slate-900/95 dark:shadow-black/40 ${BORDER_MAP[toast.category]}`}
        >
          <CategoryIcon category={toast.category} />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <Bell className="h-3 w-3 text-indigo-500" />
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {toast.priority}
              </span>
            </div>
            <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-slate-100 line-clamp-1">
              {toast.title}
            </p>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
              {toast.body}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              dismissToast(toast.deliveryId);
              performDeliveryAction("mark_read", [toast.deliveryId]);
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
