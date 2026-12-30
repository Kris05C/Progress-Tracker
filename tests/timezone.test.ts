import { describe, expect, it } from "vitest";
import {
  getLocalDateTimeParts,
  isScheduleDue,
  isValidTimezone,
  shiftCalendarDate,
} from "@/lib/notifications/timezone";

describe("Timezone & DST Scheduling", () => {
  it("converts UTC to Asia/Kolkata accurately for 10:25 PM IST", () => {
    // 22:25 IST = 16:55 UTC (IST is UTC+05:30)
    const utcInstant = new Date("2026-12-30T16:55:00.000Z");
    const parts = getLocalDateTimeParts(utcInstant, "Asia/Kolkata");
    expect(parts.localDate).toBe("2026-12-30");
    expect(parts.localTime).toBe("22:25");

    const dueCheck = isScheduleDue(utcInstant, "22:25:00", "Asia/Kolkata", 10);
    expect(dueCheck.due).toBe(true);
    expect(dueCheck.minutesDiff).toBe(0);
  });

  it("converts UTC to Asia/Kolkata accurately for 10:00 AM IST", () => {
    // 10:00 IST = 04:30 UTC
    const utcInstant = new Date("2026-12-30T04:30:00.000Z");
    const dueCheck = isScheduleDue(utcInstant, "10:00:00", "Asia/Kolkata", 10);
    expect(dueCheck.due).toBe(true);
    expect(dueCheck.localTime).toBe("10:00");
  });

  it("does not trigger before scheduled time or after catch-up window", () => {
    const tooEarly = new Date("2026-12-30T16:54:00.000Z"); // 22:24 IST
    expect(isScheduleDue(tooEarly, "22:25:00", "Asia/Kolkata", 10).due).toBe(false);

    const tooLate = new Date("2026-12-30T17:06:00.000Z"); // 22:36 IST
    expect(isScheduleDue(tooLate, "22:25:00", "Asia/Kolkata", 10).due).toBe(false);
  });

  it("handles Daylight Saving Time shifts in America/New_York", () => {
    // Winter (EST = UTC-5): 10:00 AM EST = 15:00 UTC
    const winter = new Date("2026-01-15T15:00:00.000Z");
    expect(getLocalDateTimeParts(winter, "America/New_York").localTime).toBe("10:00");

    // Summer (EDT = UTC-4): 10:00 AM EDT = 14:00 UTC
    const summer = new Date("2026-07-15T14:00:00.000Z");
    expect(getLocalDateTimeParts(summer, "America/New_York").localTime).toBe("10:00");
  });

  it("shifts calendar dates safely across month and year boundaries", () => {
    expect(shiftCalendarDate("2026-01-01", -1)).toBe("2025-12-31");
    expect(shiftCalendarDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftCalendarDate("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("validates IANA timezone strings", () => {
    expect(isValidTimezone("Asia/Kolkata")).toBe(true);
    expect(isValidTimezone("America/New_York")).toBe(true);
    expect(isValidTimezone("Invalid/Zone_Name")).toBe(false);
  });
});
