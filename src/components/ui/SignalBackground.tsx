"use client";

export function SignalBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden select-none"
    >
      {/* Base ambient gradient */}
      <div className="absolute inset-0 bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 dark:from-slate-950 dark:via-indigo-950/25 dark:to-slate-950 transition-colors duration-300" />

      {/* Subtle geometric signal node grid */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.045] dark:opacity-[0.07]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern
            id="signal-grid"
            width="48"
            height="48"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 48 0 L 0 0 0 48"
              fill="none"
              stroke="currentColor"
              strokeWidth="1"
              className="text-indigo-600 dark:text-indigo-400"
            />
            <circle
              cx="0"
              cy="0"
              r="1.8"
              className="fill-indigo-600 dark:fill-indigo-400"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#signal-grid)" />
      </svg>

      {/* Concentric radar / pulse waves */}
      <div className="absolute -top-32 -right-32 h-[520px] w-[520px] opacity-30 dark:opacity-20">
        <div className="absolute inset-0 rounded-full border border-indigo-400/30 dark:border-indigo-400/20 motion-safe:animate-[ping_6s_cubic-bezier(0,0,0.2,1)_infinite]" />
        <div className="absolute inset-12 rounded-full border border-emerald-400/25 dark:border-emerald-400/20" />
        <div className="absolute inset-24 rounded-full border border-indigo-500/25 dark:border-indigo-400/25" />
        <div className="absolute inset-36 rounded-full bg-indigo-500/10 blur-3xl dark:bg-indigo-500/20" />
      </div>

      {/* Bottom-left soft emerald pulse aura */}
      <div className="absolute -bottom-40 -left-40 h-[460px] w-[460px] rounded-full bg-emerald-400/10 blur-3xl dark:bg-emerald-500/10" />
    </div>
  );
}
