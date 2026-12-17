import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { getSessionUser } from "@/lib/auth/session";
import { AppProvider } from "@/components/providers/AppProvider";
import { SignalBackground } from "@/components/ui/SignalBackground";
import { Navbar } from "@/components/layout/Navbar";
import { ToastStack } from "@/components/ui/ToastStack";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "PulseSignal — Real-Time Notification Hub",
  description:
    "Event-driven real-time notification system powered by SSE, Web Push, Neon PostgreSQL, and Next.js.",
};

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const user = await getSessionUser();

  return (
    <html lang="es" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} min-h-screen font-sans`}
      >
        <AppProvider
          initialUser={
            user
              ? {
                  id: user.id,
                  name: user.name,
                  email: user.email,
                  role: user.role,
                  locale: user.locale,
                  theme: user.theme,
                  avatarColor: user.avatarColor,
                }
              : null
          }
        >
          <SignalBackground />
          <Navbar />
          <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>
          <ToastStack />
        </AppProvider>
      </body>
    </html>
  );
}
