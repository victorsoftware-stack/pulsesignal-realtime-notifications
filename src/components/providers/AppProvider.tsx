"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { dictionaries, type Dictionary, type Locale } from "@/lib/i18n/dictionaries";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "admin" | "operator" | "developer" | "recipient";
  locale: string;
  theme: string;
  avatarColor: string;
}

export interface InboxItem {
  deliveryId: string;
  deliveryStatus: "queued" | "sent" | "delivered" | "read" | "archived" | "failed";
  deliveredAt: string | null;
  readAt?: string | null;
  archivedAt?: string | null;
  createdAt: string;
  notificationId: string;
  category: "info" | "success" | "warning" | "critical" | "system";
  priority: "low" | "normal" | "high" | "urgent";
  targetType: "user" | "channel" | "broadcast";
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  channelSlug: string | null;
  channelNameEs: string | null;
  channelNameEn: string | null;
  channelColor: string | null;
}

export type ConnectionState = "live" | "reconnecting" | "offline";

interface AppContextValue {
  user: AuthUser | null;
  setUser: (u: AuthUser | null) => void;
  locale: Locale;
  setLocale: (l: Locale) => void;
  t: Dictionary;
  theme: "light" | "dark";
  toggleTheme: () => void;
  items: InboxItem[];
  unreadCount: number;
  connectionState: ConnectionState;
  toasts: InboxItem[];
  dismissToast: (deliveryId: string) => void;
  refreshInbox: () => Promise<void>;
  performDeliveryAction: (
    action: "mark_read" | "mark_unread" | "archive" | "mark_all_read",
    deliveryIds?: string[]
  ) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}

export function AppProvider({
  children,
  initialUser,
}: {
  children: React.ReactNode;
  initialUser: AuthUser | null;
}) {
  const [user, setUser] = useState<AuthUser | null>(initialUser);
  const [locale, setLocaleState] = useState<Locale>(
    initialUser?.locale === "en" ? "en" : "es"
  );
  const [theme, setTheme] = useState<"light" | "dark">("dark");
  const [items, setItems] = useState<InboxItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [connectionState, setConnectionState] =
    useState<ConnectionState>("offline");
  const [toasts, setToasts] = useState<InboxItem[]>([]);

  const cursorRef = useRef<string | null>(null);
  const retryRef = useRef<number>(0);

  // Initialize theme from localStorage or system preference
  useEffect(() => {
    const saved = localStorage.getItem("pulsesignal_theme");
    const savedLocale = localStorage.getItem("pulsesignal_locale");

    let resolved: "light" | "dark" = "dark";
    if (saved === "light" || saved === "dark") {
      resolved = saved;
    } else if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-color-scheme: light)").matches
    ) {
      resolved = "light";
    }
    document.documentElement.classList.toggle("dark", resolved === "dark");

    queueMicrotask(() => {
      if (savedLocale === "es" || savedLocale === "en") {
        setLocaleState(savedLocale);
      }
      setTheme(resolved);
    });
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      localStorage.setItem("pulsesignal_theme", next);
      document.documentElement.classList.toggle("dark", next === "dark");
      return next;
    });
  }, []);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem("pulsesignal_locale", next);
  }, []);

  const dismissToast = useCallback((deliveryId: string) => {
    setToasts((prev) => prev.filter((t) => t.deliveryId !== deliveryId));
  }, []);

  const refreshInbox = useCallback(async () => {
    if (!user) return;
    try {
      const res = await fetch("/api/notifications?limit=60", {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = await res.json();
      setItems(data.items || []);
      setUnreadCount(data.unreadCount ?? 0);
      if (data.items?.length > 0) {
        cursorRef.current = data.items[0].createdAt;
      }
    } catch {
      // ignore network error during refresh
    }
  }, [user]);

  const performDeliveryAction = useCallback(
    async (
      action: "mark_read" | "mark_unread" | "archive" | "mark_all_read",
      deliveryIds?: string[]
    ) => {
      await fetch("/api/notifications/deliveries", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, deliveryIds }),
      });
      await refreshInbox();
    },
    [refreshInbox]
  );

  // Load initial inbox & connect SSE with exponential backoff
  useEffect(() => {
    if (!user) {
      queueMicrotask(() => {
        setItems([]);
        setUnreadCount(0);
        setConnectionState("offline");
      });
      return;
    }

    queueMicrotask(() => {
      refreshInbox();
    });

    let es: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let cancelled = false;

    const connect = () => {
      if (cancelled) return;
      const sinceQuery = cursorRef.current
        ? `?since=${encodeURIComponent(cursorRef.current)}`
        : "";
      es = new EventSource(`/api/notifications/stream${sinceQuery}`);

      es.addEventListener("connected", () => {
        retryRef.current = 0;
        setConnectionState("live");
      });

      es.addEventListener("notification", (ev) => {
        try {
          const item = JSON.parse((ev as MessageEvent).data) as InboxItem;
          cursorRef.current = item.createdAt;
          setItems((prev) => {
            if (prev.some((p) => p.deliveryId === item.deliveryId)) return prev;
            return [item, ...prev];
          });
          if (item.deliveryStatus === "delivered") {
            setUnreadCount((c) => c + 1);
            setToasts((prev) => [item, ...prev].slice(0, 4));
            setTimeout(() => {
              setToasts((prev) =>
                prev.filter((t) => t.deliveryId !== item.deliveryId)
              );
            }, 6000);
          }
        } catch {
          // ignore parse error
        }
      });

      es.addEventListener("reconnect", () => {
        es?.close();
        if (!cancelled) {
          setConnectionState("reconnecting");
          reconnectTimer = setTimeout(connect, 400);
        }
      });

      es.onerror = () => {
        es?.close();
        if (!cancelled) {
          setConnectionState("reconnecting");
          const delay = Math.min(1000 * 2 ** retryRef.current, 15000);
          retryRef.current += 1;
          reconnectTimer = setTimeout(connect, delay);
        }
      };
    };

    connect();

    return () => {
      cancelled = true;
      es?.close();
      if (reconnectTimer) clearTimeout(reconnectTimer);
    };
  }, [user, refreshInbox]);

  const t = dictionaries[locale];

  return (
    <AppContext.Provider
      value={{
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
        toasts,
        dismissToast,
        refreshInbox,
        performDeliveryAction,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
