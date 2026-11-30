import { connectDB } from "@/lib/db";
import DispatchSchedule from "@/models/DispatchSchedule";

const DAY_CODES = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

/**
 * Calculate the next execution Date based on configured dispatchTime (HH:mm) and activeDays.
 * 
 * @param {string} dispatchTime - "HH:mm" in 24h format (e.g. "18:00")
 * @param {string[]} activeDays - e.g. ["MON", "TUE", "WED", "THU", "FRI", "SAT"]
 * @param {Date} [fromDate=new Date()]
 * @returns {Date}
 */
export function calculateNextRunTime(
  dispatchTime = "18:00",
  activeDays = ["MON", "TUE", "WED", "THU", "FRI", "SAT"],
  fromDate = new Date()
) {
  const [hoursStr, minutesStr] = String(dispatchTime).split(":");
  const targetHour = parseInt(hoursStr, 10) || 18;
  const targetMinute = parseInt(minutesStr, 10) || 0;

  // Search forward up to 8 days to find the next active matching slot
  for (let offset = 0; offset <= 8; offset++) {
    const candidate = new Date(fromDate.getTime());
    candidate.setDate(candidate.getDate() + offset);
    candidate.setHours(targetHour, targetMinute, 0, 0);

    const dayCode = DAY_CODES[candidate.getDay()];
    const isDayActive = Array.isArray(activeDays) && activeDays.includes(dayCode);

    if (isDayActive && candidate.getTime() > fromDate.getTime()) {
      return candidate;
    }
  }

  // Fallback: tomorrow at target time
  const fallback = new Date(fromDate.getTime());
  fallback.setDate(fallback.getDate() + 1);
  fallback.setHours(targetHour, targetMinute, 0, 0);
  return fallback;
}

/**
 * Checks if the automated cron dispatch is due for execution right now.
 * 
 * @param {Object} schedule - DispatchSchedule document
 * @param {Date} [now=new Date()]
 * @returns {{ isDue: boolean, reason: string }}
 */
export function isCronDueNow(schedule, now = new Date()) {
  if (!schedule) {
    return { isDue: false, reason: "No schedule configured." };
  }

  if (!schedule.isEnabled) {
    return { isDue: false, reason: "Automated schedule is currently PAUSED by Administrator." };
  }

  const todayStr = now.toISOString().split("T")[0];
  const dayCode = DAY_CODES[now.getDay()];

  if (!schedule.activeDays || !schedule.activeDays.includes(dayCode)) {
    return { isDue: false, reason: `Today (${dayCode}) is not an active scheduled dispatch day.` };
  }

  // Prevent multiple executions on the same calendar day
  if (schedule.lastRunDate === todayStr && schedule.lastRunStatus === "SUCCESS") {
    return { isDue: false, reason: `Daily dispatch has already completed successfully today (${todayStr}).` };
  }

  const [hoursStr, minutesStr] = String(schedule.dispatchTime || "18:00").split(":");
  const targetHour = parseInt(hoursStr, 10) || 18;
  const targetMinute = parseInt(minutesStr, 10) || 0;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = targetHour * 60 + targetMinute;

  // It is due if current time has reached or passed the target dispatch time
  if (currentMinutes >= targetMinutes) {
    return { isDue: true, reason: `Schedule trigger time ${schedule.dispatchTime} reached.` };
  }

  const diffMinutes = targetMinutes - currentMinutes;
  return {
    isDue: false,
    reason: `Target dispatch time is ${schedule.dispatchTime} (due in ${diffMinutes} minutes).`,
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
      nextRunAt: calculateNextRunTime("18:00", ["MON", "TUE", "WED", "THU", "FRI", "SAT"]),
    });
  } else if (!schedule.nextRunAt) {
    schedule.nextRunAt = calculateNextRunTime(schedule.dispatchTime, schedule.activeDays);
    await schedule.save();
  }

  return schedule;
}
