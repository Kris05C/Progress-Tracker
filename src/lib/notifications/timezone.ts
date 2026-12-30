export interface LocalDateTimeParts {
  localDate: string; // YYYY-MM-DD
  localTime: string; // HH:MM
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
}

/**
 * Validates whether a string is a valid IANA timezone supported by Intl.
 */
export function isValidTimezone(tz: string): boolean {
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a UTC instant (Date) into local calendar date & clock time in an IANA timezone.
 * Properly handles Daylight Saving Time (DST) transitions using ICU timezone rules.
 */
export function getLocalDateTimeParts(
  utcDate: Date,
  timezone = "Asia/Kolkata"
): LocalDateTimeParts {
  const safeTz = isValidTimezone(timezone) ? timezone : "Asia/Kolkata";
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: safeTz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(utcDate);
  const map: Record<string, string> = {};
  for (const part of parts) {
    if (part.type !== "literal") {
      map[part.type] = part.value;
    }
  }

  // Some ICU locales format midnight as "24" when hour12: false
  const rawHour = Number(map.hour ?? "0");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = Number(map.minute ?? "0");
  const year = map.year;
  const month = map.month;
  const day = map.day;

  const paddedHour = String(hour).padStart(2, "0");
  const paddedMinute = String(minute).padStart(2, "0");

  return {
    localDate: `${year}-${month}-${day}`,
    localTime: `${paddedHour}:${paddedMinute}`,
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

/**
 * Shifts a YYYY-MM-DD calendar date by `deltaDays` (e.g. -1 for yesterday, +1 for tomorrow).
 */
export function shiftCalendarDate(localDate: string, deltaDays: number): string {
  const [y, m, d] = localDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Parses "HH:MM" or "HH:MM:SS" into minutes since midnight [0, 1439].
 */
export function parseTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    throw new Error(`Invalid time string: ${timeStr}`);
  }
  return h * 60 + m;
}

/**
 * Determines whether a scheduled daily time ("HH:MM" or "HH:MM:SS") is due at `utcNow`
 * in the user's IANA timezone within `windowMinutes` (inclusive, default 10 minutes
 * so slight cron/cold-start delays do not miss a reminder, while deduplication prevents double sends).
 */
export function isScheduleDue(
  utcNow: Date,
  scheduledTime: string,
  timezone: string,
  windowMinutes = 10
): { due: boolean; localDate: string; localTime: string; minutesDiff: number } {
  const parts = getLocalDateTimeParts(utcNow, timezone);
  const targetMinutes = parseTimeToMinutes(scheduledTime);
  const diff = parts.minutesSinceMidnight - targetMinutes;
  const due = diff >= 0 && diff <= windowMinutes;
  return {
    due,
    localDate: parts.localDate,
    localTime: parts.localTime,
    minutesDiff: diff,
  };
}
