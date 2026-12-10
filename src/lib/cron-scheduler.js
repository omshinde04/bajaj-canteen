import { connectDB } from "@/lib/db";
import DispatchSchedule from "@/models/DispatchSchedule";

const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/**
 * Convert a Date into Asia/Kolkata (IST = UTC+5:30) wall-clock parts
 * so cron scheduling works consistently in UTC serverless deployments.
 */
export function getISTParts(date = new Date()) {
  const istMs = date.getTime() + 330 * 60 * 1000;
  const ist = new Date(istMs);
  const year = ist.getUTCFullYear();
  const month = ist.getUTCMonth() + 1;
  const day = ist.getUTCDate();
  const hours = ist.getUTCHours();
  const minutes = ist.getUTCMinutes();
  const dayOfWeek = ist.getUTCDay();
  const dateStr = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  const monthStr = `${year}-${String(month).padStart(2, "0")}`;

  return { year, month, day, hours, minutes, dayOfWeek, dateStr, monthStr, dayCode: DAY_CODES[dayOfWeek] };
}

/**
 * Return previous calendar month string ("YYYY-MM") relative to `now` in IST.
 */
export function getPreviousMonthStr(now = new Date()) {
  const { year, month } = getISTParts(now);
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return `${prevYear}-${String(prevMonth).padStart(2, "0")}`;
}

/**
 * Calculate the next execution Date in IST (+05:30) based on configured dispatchTime (HH:mm) and activeDays.
 */
export function calculateNextRunTime(
  dispatchTime = "18:00",
  activeDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
  fromDate = new Date()
) {
  const [hoursStr, minutesStr] = String(dispatchTime).split(":");
  const parsedH = Number.parseInt(hoursStr, 10);
  const parsedM = Number.parseInt(minutesStr, 10);
  const targetHour = Number.isNaN(parsedH) ? 18 : parsedH;
  const targetMinute = Number.isNaN(parsedM) ? 0 : parsedM;

  // Step forward day-by-day in IST (+05:30) so UTC serverless hosts calculate exact IST slots
  for (let offset = 0; offset <= 8; offset++) {
    const shifted = new Date(fromDate.getTime() + offset * 24 * 60 * 60 * 1000);
    const ist = getISTParts(shifted);
    const candidate = new Date(
      `${ist.dateStr}T${String(targetHour).padStart(2, "0")}:${String(targetMinute).padStart(2, "0")}:00+05:30`
    );

    const isDayActive = Array.isArray(activeDays) && activeDays.includes(ist.dayCode);
    if (isDayActive && candidate.getTime() > fromDate.getTime()) {
      return candidate;
    }
  }

  const nextDayIst = getISTParts(new Date(fromDate.getTime() + 24 * 60 * 60 * 1000));
  return new Date(
    `${nextDayIst.dateStr}T${String(targetHour).padStart(2, "0")}:${String(targetMinute).padStart(2, "0")}:00+05:30`
  );
}

/**
 * Calculate the next monthly cron run Date (e.g., 1st of month at 09:00 IST).
 */
export function calculateNextMonthlyRunTime(
  dayOfMonth = 1,
  monthlyDispatchTime = "09:00",
  fromDate = new Date()
) {
  const safeDay = Math.min(28, Math.max(1, Number(dayOfMonth) || 1));
  const [hStr, mStr] = String(monthlyDispatchTime || "09:00").split(":");
  const targetH = Number.isNaN(Number.parseInt(hStr, 10)) ? 9 : Number.parseInt(hStr, 10);
  const targetM = Number.isNaN(Number.parseInt(mStr, 10)) ? 0 : Number.parseInt(mStr, 10);

  const ist = getISTParts(fromDate);
  const buildIstDate = (y, m) =>
    new Date(`${y}-${String(m).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}T${String(targetH).padStart(2, "0")}:${String(targetM).padStart(2, "0")}:00+05:30`);

  let candidate = buildIstDate(ist.year, ist.month);
  if (candidate.getTime() <= fromDate.getTime()) {
    const nextY = ist.month === 12 ? ist.year + 1 : ist.year;
    const nextM = ist.month === 12 ? 1 : ist.month + 1;
    candidate = buildIstDate(nextY, nextM);
  }
  return candidate;
}

/**
 * Checks if the automated daily cron dispatch is due for execution right now (evaluated in IST +05:30).
 */
export function isCronDueNow(schedule, now = new Date()) {
  if (!schedule) {
    return { isDue: false, reason: "No schedule configured." };
  }

  if (!schedule.isEnabled) {
    return { isDue: false, reason: "Automated schedule is currently PAUSED by Administrator." };
  }

  const ist = getISTParts(now);
  const todayStr = ist.dateStr;
  const dayCode = ist.dayCode;

  if (!schedule.activeDays || !schedule.activeDays.includes(dayCode)) {
    return { isDue: false, reason: `Today (${dayCode}) is not an active scheduled dispatch day.` };
  }

  if (
    schedule.lastRunStatus === "RUNNING" &&
    schedule.lastRunAt &&
    now.getTime() - new Date(schedule.lastRunAt).getTime() < 3 * 60 * 1000
  ) {
    return {
      isDue: false,
      reason: "Daily dispatch is already in progress.",
    };
  }

  if (
    schedule.lastRunDate === todayStr &&
    (schedule.lastRunStatus === "SUCCESS" || schedule.lastRunStatus === "PARTIAL")
  ) {
    return {
      isDue: false,
      reason: `Daily dispatch has already completed today (${todayStr}, status: ${schedule.lastRunStatus}).`,
    };
  }

  if (schedule.lastRunDate === todayStr && schedule.lastRunStatus === "FAILED" && schedule.lastRunAt) {
    const msSinceFail = now.getTime() - new Date(schedule.lastRunAt).getTime();
    if (msSinceFail >= 0 && msSinceFail < 60 * 60 * 1000) {
      return {
        isDue: false,
        reason: `Previous dispatch failed at ${todayStr}; cooling down before next retry.`,
      };
    }
  }

  const [hoursStr, minutesStr] = String(schedule.dispatchTime || "18:00").split(":");
  const parsedH = Number.parseInt(hoursStr, 10);
  const parsedM = Number.parseInt(minutesStr, 10);
  const targetHour = Number.isNaN(parsedH) ? 18 : parsedH;
  const targetMinute = Number.isNaN(parsedM) ? 0 : parsedM;

  const currentMinutes = ist.hours * 60 + ist.minutes;
  const targetMinutes = targetHour * 60 + targetMinute;

  if (currentMinutes >= targetMinutes) {
    return { isDue: true, reason: `Schedule trigger time ${schedule.dispatchTime} IST reached.` };
  }

  const diffMinutes = targetMinutes - currentMinutes;
  return {
    isDue: false,
    reason: `Target dispatch time is ${schedule.dispatchTime} IST (due in ${diffMinutes} minutes).`,
  };
}

/**
 * Checks if the monthly automated cron dispatch is due right now (1st of month at configured IST time).
 */
export function isMonthlyCronDueNow(schedule, now = new Date()) {
  if (!schedule) {
    return { isDue: false, reason: "No schedule configured." };
  }
  if (schedule.monthlyEnabled === false) {
    return { isDue: false, reason: "Automated monthly schedule is currently paused." };
  }

  const ist = getISTParts(now);
  const targetDay = Math.min(28, Math.max(1, Number(schedule.monthlyDayOfMonth) || 1));

  if (ist.day !== targetDay) {
    return {
      isDue: false,
      reason: `Monthly dispatch runs on day ${targetDay} of each month (today is day ${ist.day}).`,
    };
  }

  const targetReportMonth = getPreviousMonthStr(now);
  if (
    schedule.lastMonthlyRunStatus === "RUNNING" &&
    schedule.lastMonthlyRunAt &&
    now.getTime() - new Date(schedule.lastMonthlyRunAt).getTime() < 3 * 60 * 1000
  ) {
    return {
      isDue: false,
      reason: "Monthly dispatch is already in progress.",
    };
  }

  if (
    schedule.lastMonthlyRunMonth === targetReportMonth &&
    (schedule.lastMonthlyRunStatus === "SUCCESS" || schedule.lastMonthlyRunStatus === "PARTIAL")
  ) {
    return {
      isDue: false,
      reason: `Monthly report for ${targetReportMonth} was already dispatched (${schedule.lastMonthlyRunStatus}).`,
    };
  }

  const [hStr, mStr] = String(schedule.monthlyDispatchTime || "09:00").split(":");
  const targetH = Number.isNaN(Number.parseInt(hStr, 10)) ? 9 : Number.parseInt(hStr, 10);
  const targetM = Number.isNaN(Number.parseInt(mStr, 10)) ? 0 : Number.parseInt(mStr, 10);

  const currentMins = ist.hours * 60 + ist.minutes;
  const targetMins = targetH * 60 + targetM;

  if (currentMins >= targetMins) {
    return {
      isDue: true,
      targetMonth: targetReportMonth,
      reason: `Monthly trigger reached for ${targetReportMonth} (${schedule.monthlyDispatchTime || "09:00"} IST).`,
    };
  }

  return {
    isDue: false,
    reason: `Monthly dispatch scheduled for ${schedule.monthlyDispatchTime || "09:00"} IST.`,
  };
}

/**
 * Return human-friendly time remaining description until target date.
 */
export function formatTimeRemaining(targetDate) {
  if (!targetDate) return "Not scheduled";
  const now = new Date();
  const target = new Date(targetDate);
  const diffMs = target.getTime() - now.getTime();

  if (diffMs <= 0) return "Due now / Processing";

  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMinutes / 60);
  const remainingMinutes = diffMinutes % 60;
  const diffDays = Math.floor(diffHours / 24);

  if (diffDays > 0) {
    return `in ${diffDays} day${diffDays > 1 ? "s" : ""} ${diffHours % 24} hr${diffHours % 24 !== 1 ? "s" : ""}`;
  }
  if (diffHours > 0) {
    return `in ${diffHours} hr${diffHours > 1 ? "s" : ""} ${remainingMinutes} min${remainingMinutes !== 1 ? "s" : ""}`;
  }
  return `in ${diffMinutes} minute${diffMinutes !== 1 ? "s" : ""}`;
}

/**
 * Retrieve or initialize the singleton DispatchSchedule configuration in MongoDB.
 */
export async function getOrCreateDispatchSchedule() {
  await connectDB();

  let schedule = await DispatchSchedule.findOne({ singletonKey: "DEFAULT_SCHEDULE" });
  if (!schedule) {
    schedule = await DispatchSchedule.create({
      singletonKey: "DEFAULT_SCHEDULE",
      isEnabled: true,
      dispatchTime: "18:00",
      activeDays: ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
      shiftMilestone: "TIME_BASED",
      autoAttachPdf: true,
      autoAttachExcel: true,
      enableWhatsappCron: true,
      enableEmailCron: true,
      monthlyEnabled: true,
      monthlyDayOfMonth: 1,
      monthlyDispatchTime: "09:00",
      nextRunAt: calculateNextRunTime("18:00", ["MON", "TUE", "WED", "THU", "FRI", "SAT"]),
      nextMonthlyRunAt: calculateNextMonthlyRunTime(1, "09:00"),
    });
  } else {
    let dirty = false;
    if (!schedule.nextRunAt) {
      schedule.nextRunAt = calculateNextRunTime(schedule.dispatchTime, schedule.activeDays);
      dirty = true;
    }
    if (!schedule.nextMonthlyRunAt) {
      schedule.nextMonthlyRunAt = calculateNextMonthlyRunTime(
        schedule.monthlyDayOfMonth || 1,
        schedule.monthlyDispatchTime || "09:00"
      );
      dirty = true;
    }
    if (dirty) await schedule.save();
  }

  return schedule;
}

/**
 * Atomically claim the daily cron execution lock in MongoDB so concurrent cron requests
 * cannot send duplicate batches while a run is in progress or already completed for today.
 */
export async function acquireDailyCronLock(todayStr, { isForced = false, now = new Date() } = {}) {
  await connectDB();
  await getOrCreateDispatchSchedule();

  const staleBefore = new Date(now.getTime() - 3 * 60 * 1000);
  const notRunningFilter = {
    $or: [
      { lastRunStatus: { $ne: "RUNNING" } },
      { lastRunAt: null },
      { lastRunAt: { $lt: staleBefore } },
    ],
  };

  const conditions = [notRunningFilter];
  if (!isForced) {
    conditions.push({
      $or: [
        { lastRunDate: { $ne: todayStr } },
        { lastRunStatus: { $in: ["FAILED", "IDLE"] } },
      ],
    });
  }

  return DispatchSchedule.findOneAndUpdate(
    {
      singletonKey: "DEFAULT_SCHEDULE",
      $and: conditions,
    },
    {
      $set: {
        lastRunDate: todayStr,
        lastRunStatus: "RUNNING",
        lastRunAt: now,
      },
    },
    { returnDocument: "after" }
  );
}

/**
 * Atomically claim the monthly cron execution lock in MongoDB.
 */
export async function acquireMonthlyCronLock(targetMonth, { isForced = false, now = new Date() } = {}) {
  await connectDB();
  await getOrCreateDispatchSchedule();

  const staleBefore = new Date(now.getTime() - 3 * 60 * 1000);
  const notRunningFilter = {
    $or: [
      { lastMonthlyRunStatus: { $ne: "RUNNING" } },
      { lastMonthlyRunAt: null },
      { lastMonthlyRunAt: { $lt: staleBefore } },
    ],
  };

  const conditions = [notRunningFilter];
  if (!isForced) {
    conditions.push({
      $or: [
        { lastMonthlyRunMonth: { $ne: targetMonth } },
        { lastMonthlyRunStatus: { $in: ["FAILED", "IDLE"] } },
      ],
    });
  }

  return DispatchSchedule.findOneAndUpdate(
    {
      singletonKey: "DEFAULT_SCHEDULE",
      $and: conditions,
    },
    {
      $set: {
        lastMonthlyRunMonth: targetMonth,
        lastMonthlyRunStatus: "RUNNING",
        lastMonthlyRunAt: now,
      },
    },
    { returnDocument: "after" }
  );
}

/**
 * Atomically claim a short-lived lock for manual report dispatches (guards double-clicks & retries).
 */
export async function acquireManualDispatchLock(lockKey, { now = new Date(), ttlMs = 45000 } = {}) {
  await connectDB();
  await getOrCreateDispatchSchedule();

  const safeKey = String(lockKey || "DEFAULT").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fieldPath = `manualDispatchLocks.${safeKey}`;
  const expiresAt = new Date(now.getTime() + ttlMs);

  const lockedDoc = await DispatchSchedule.findOneAndUpdate(
    {
      singletonKey: "DEFAULT_SCHEDULE",
      $or: [
        { [fieldPath]: { $exists: false } },
        { [fieldPath]: null },
        { [fieldPath]: { $lt: now } },
      ],
    },
    {
      $set: { [fieldPath]: expiresAt },
    },
    { returnDocument: "after" }
  );

  return Boolean(lockedDoc);
}

export async function releaseManualDispatchLock(lockKey) {
  await connectDB();
  const safeKey = String(lockKey || "DEFAULT").replace(/[^a-zA-Z0-9_-]/g, "_");
  const fieldPath = `manualDispatchLocks.${safeKey}`;

  await DispatchSchedule.updateOne(
    { singletonKey: "DEFAULT_SCHEDULE" },
    { $unset: { [fieldPath]: "" } }
  ).catch(() => {});
}
