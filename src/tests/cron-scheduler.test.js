import { describe, it, expect } from "vitest";
import {
  calculateNextRunTime,
  isCronDueNow,
  formatTimeRemaining,
  getPreviousMonthStr,
  calculateNextMonthlyRunTime,
  isMonthlyCronDueNow,
} from "@/lib/cron-scheduler";

describe("Production Automated Cron Scheduler & Timing Logic", () => {
  it("calculates next run time today if target time is in the future on an active day", () => {
    // 10:00 AM on Monday (2026-11-30 is Monday)
    const mondayMorning = new Date("2026-11-30T10:00:00.000");
    const nextRun = calculateNextRunTime("18:00", ["MON", "TUE", "WED", "THU", "FRI", "SAT"], mondayMorning);

    expect(nextRun.getDate()).toBe(mondayMorning.getDate());
    expect(nextRun.getHours()).toBe(18);
    expect(nextRun.getMinutes()).toBe(0);
  });

  it("advances to the next active day if target time for today has already passed", () => {
    // 19:30 on Monday evening (2026-11-30)
    const mondayNight = new Date("2026-11-30T19:30:00.000");
    const nextRun = calculateNextRunTime("18:00", ["MON", "TUE", "WED", "THU", "FRI", "SAT"], mondayNight);

    // 2026-11-30 + 1 day is Tuesday 2026-12-01
    expect(nextRun.getDate()).toBe(1); // Dec 1
    expect(nextRun.getMonth()).toBe(11); // December (0-indexed 11)
    expect(nextRun.getHours()).toBe(18);
    expect(nextRun.getMinutes()).toBe(0);
  });

  it("skips excluded/inactive weekend days (e.g. Sunday when activeDays is Mon-Sat)", () => {
    // 2026-12-05 is Saturday
    // Saturday evening at 19:00 (past 18:00)
    const saturdayEvening = new Date("2026-12-05T19:00:00.000");
    const nextRun = calculateNextRunTime("18:00", ["MON", "TUE", "WED", "THU", "FRI", "SAT"], saturdayEvening);

    // Next active day is Monday (skips Sunday 2026-12-06)
    expect(nextRun.getDay()).toBe(1); // 1 = Monday
    expect(nextRun.getDate()).toBe(7); // Dec 7 Monday
    expect(nextRun.getHours()).toBe(18);
  });

  it("checks whether cron is due now based on status and timings", () => {
    const mondayMorning = new Date("2026-11-30T10:00:00.000");
    const mondayEvening = new Date("2026-11-30T18:05:00.000");

    // Case 1: Disabled schedule
    const disabledSchedule = {
      isEnabled: false,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: null,
    };
    expect(isCronDueNow(disabledSchedule, mondayEvening).isDue).toBe(false);

    // Case 2: Inactive day
    const inactiveDaySchedule = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["SUN"], // Only Sunday
      lastRunDate: null,
    };
    expect(isCronDueNow(inactiveDaySchedule, mondayEvening).isDue).toBe(false);

    // Case 3: Already completed today (SUCCESS or PARTIAL)
    const alreadyRunSchedule = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: "2026-11-30",
      lastRunStatus: "SUCCESS",
    };
    expect(isCronDueNow(alreadyRunSchedule, mondayEvening).isDue).toBe(false);

    const partialRunSchedule = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: "2026-11-30",
      lastRunStatus: "PARTIAL",
    };
    expect(isCronDueNow(partialRunSchedule, mondayEvening).isDue).toBe(false);

    const recentFailedSchedule = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: "2026-11-30",
      lastRunStatus: "FAILED",
      lastRunAt: new Date(mondayEvening.getTime() - 5 * 60 * 1000),
    };
    expect(isCronDueNow(recentFailedSchedule, mondayEvening).isDue).toBe(false);

    // Case 4: Target time not yet reached
    const pendingSchedule = {
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON"],
      lastRunDate: null,
    };
    expect(isCronDueNow(pendingSchedule, mondayMorning).isDue).toBe(false);

    // Case 5: Target time reached and ready
    expect(isCronDueNow(pendingSchedule, mondayEvening).isDue).toBe(true);
  });

  it("formats human-friendly time remaining descriptions", () => {
    const now = new Date();
    const future2Hours = new Date(now.getTime() + 2 * 60 * 60 * 1000 + 15 * 60 * 1000); // 2 hrs 15 mins
    const futureDays = new Date(now.getTime() + 2 * 24 * 60 * 60 * 1000 + 3 * 60 * 60 * 1000); // 2 days

    expect(formatTimeRemaining(future2Hours)).toContain("2 hrs 15 mins");
    expect(formatTimeRemaining(futureDays)).toContain("2 days");
    expect(formatTimeRemaining(new Date(now.getTime() - 1000))).toBe("Due now / Processing");
  });

  it("computes previous month label and monthly due status accurately in IST", () => {
    const dec1MorningIst = new Date("2026-12-01T09:05:00+05:30");
    const jan1EarlyIst = new Date("2027-01-01T08:30:00+05:30");

    expect(getPreviousMonthStr(dec1MorningIst)).toBe("2026-11");
    expect(getPreviousMonthStr(jan1EarlyIst)).toBe("2026-12");

    const monthlySchedule = {
      monthlyEnabled: true,
      monthlyDayOfMonth: 1,
      monthlyDispatchTime: "09:00",
      lastMonthlyRunMonth: null,
    };

    const dueCheck = isMonthlyCronDueNow(monthlySchedule, dec1MorningIst);
    expect(dueCheck.isDue).toBe(true);
    expect(dueCheck.targetMonth).toBe("2026-11");

    expect(
      isMonthlyCronDueNow({ ...monthlySchedule, lastMonthlyRunMonth: "2026-11", lastMonthlyRunStatus: "SUCCESS" }, dec1MorningIst).isDue
    ).toBe(false);
    expect(isMonthlyCronDueNow(monthlySchedule, jan1EarlyIst).isDue).toBe(false);

    const nextMonthly = calculateNextMonthlyRunTime(1, "09:00", dec1MorningIst);
    expect(nextMonthly.getTime()).toBeGreaterThan(dec1MorningIst.getTime());
  });
});
