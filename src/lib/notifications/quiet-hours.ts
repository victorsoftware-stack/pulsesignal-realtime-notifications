export interface QuietHoursConfig {
  quietHoursEnabled: boolean;
  quietStart: string; // "HH:MM"
  quietEnd: string; // "HH:MM"
  timezone: string;
  criticalBypassQuiet: boolean;
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

/**
 * Determines the current HH:MM in the user's IANA timezone,
 * falling back to UTC if the timezone string is invalid.
 */
export function getMinutesInTimezone(date: Date, timezone: string): number {
  try {
    const formatter = new Intl.DateTimeFormat("en-GB", {
      timeZone: timezone,
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const parts = formatter.formatToParts(date);
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? 0);
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
    return (hour % 24) * 60 + minute;
  } catch {
    return date.getUTCHours() * 60 + date.getUTCMinutes();
  }
}

/**
 * Returns true if a notification should be suppressed due to Quiet Hours.
 */
export function isSuppressedByQuietHours(
  config: QuietHoursConfig,
  category: string,
  priority: string,
  now: Date = new Date()
): boolean {
  if (!config.quietHoursEnabled) return false;
  if (
    config.criticalBypassQuiet &&
    (category === "critical" || priority === "urgent")
  ) {
    return false;
  }

  const current = getMinutesInTimezone(now, config.timezone);
  const start = parseMinutes(config.quietStart);
  const end = parseMinutes(config.quietEnd);

  if (start === end) return false;
  if (start < end) {
    // Same-day range, e.g., 13:00 -> 15:00
    return current >= start && current < end;
  }
  // Overnight range, e.g., 22:00 -> 07:00
  return current >= start || current < end;
}
