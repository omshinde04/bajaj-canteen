import { describe, it, expect } from "vitest";
import {
  getISTDateStr,
  getISTMonthStr,
  getISTYearStr,
  getISTYesterdayStr,
  shiftISTDateStr,
  getISTDayRange,
  getISTMonthRange,
  getISTYearRange,
  getISTCustomRange,
  isValidDateStr,
  formatISTDateLabel,
} from "../lib/ist-date";

describe("IST Date Utilities (Asia/Kolkata)", () => {
  it("resolves early-morning IST dates correctly instead of UTC yesterday", () => {
    // 2026-12-02T19:00:00Z is 2026-12-03 00:30:00 IST
    const earlyMorningIST = new Date("2026-12-02T19:00:00.000Z");
    expect(getISTDateStr(earlyMorningIST)).toBe("2026-12-03");
    expect(getISTMonthStr(earlyMorningIST)).toBe("2026-12");
    expect(getISTYearStr(earlyMorningIST)).toBe("2026");

    // Month & year rollover at 01:00 AM IST on Jan 1 (Dec 31 19:30 UTC)
    const jan1EarlyIST = new Date("2026-12-31T19:30:00.000Z");
    expect(getISTDateStr(jan1EarlyIST)).toBe("2027-01-01");
    expect(getISTMonthStr(jan1EarlyIST)).toBe("2027-01");
    expect(getISTYearStr(jan1EarlyIST)).toBe("2027");
  });

  it("computes yesterday and shifted IST dates cleanly across month/year boundaries", () => {
    expect(getISTYesterdayStr("2026-12-02")).toBe("2026-12-01");
    expect(getISTYesterdayStr("2026-03-01")).toBe("2026-02-28");
    expect(getISTYesterdayStr("2026-01-01")).toBe("2025-12-31");
    expect(shiftISTDateStr("2026-12-02", -7)).toBe("2026-11-25");
  });

  it("builds exact UTC Date boundaries for IST midnight-to-midnight", () => {
    const { dateStr, start, end } = getISTDayRange("2026-12-02");
    expect(dateStr).toBe("2026-12-02");
    expect(start.toISOString()).toBe("2026-12-01T18:30:00.000Z");
    expect(end.toISOString()).toBe("2026-12-02T18:29:59.999Z");
  });

  it("builds exact IST month, year, and normalized custom ranges", () => {
    const m = getISTMonthRange("2026-12");
    expect(m.start.toISOString()).toBe("2026-11-30T18:30:00.000Z");
    expect(m.end.toISOString()).toBe("2026-12-31T18:29:59.999Z");

    const y = getISTYearRange("2026");
    expect(y.start.toISOString()).toBe("2025-12-31T18:30:00.000Z");
    expect(y.end.toISOString()).toBe("2026-12-31T18:29:59.999Z");

    // Swaps inverted dates safely
    const custom = getISTCustomRange("2026-12-05", "2026-12-01");
    expect(custom.startDateStr).toBe("2026-12-01");
    expect(custom.endDateStr).toBe("2026-12-05");
  });

  it("validates and formats YYYY-MM-DD strings", () => {
    expect(isValidDateStr("2026-12-02")).toBe(true);
    expect(isValidDateStr("ALL")).toBe(false);
    expect(isValidDateStr("2026/12/02")).toBe(false);
    expect(formatISTDateLabel("2026-12-02")).toContain("2026");
  });
});
