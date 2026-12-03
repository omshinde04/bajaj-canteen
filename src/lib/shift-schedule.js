/**
 * Canonical factory shift timings for Bajaj Plant II (IST / Asia/Kolkata).
 *
 * Operational Windows:
 *  - First Shift (SHIFT_1 / SHIFT_A):  06:30 – 15:30  (6:30 AM – 3:30 PM)
 *  - 2nd Shift   (SHIFT_2 / SHIFT_B):  15:30 – 00:30  (3:30 PM – 12:30 AM)
 *  - 3rd Shift   (SHIFT_3 / SHIFT_C):  00:30 – 06:00  (12:30 AM – 6:00 AM)
 *  - General     (GENERAL):            08:00 – 17:00  (8:00 AM – 5:00 PM)
 */

export const PLANT_SHIFTS = {
  SHIFT_1: {
    code: "SHIFT_1",
    dbCode: "SHIFT_A",
    name: "First Shift",
    shortName: "Shift 1",
    startTime: "06:30",
    endTime: "15:30",
    window24h: "06:30 – 15:30",
    window12h: "6:30 AM – 3:30 PM",
  },
  SHIFT_2: {
    code: "SHIFT_2",
    dbCode: "SHIFT_B",
    name: "2nd Shift",
    shortName: "Shift 2",
    startTime: "15:30",
    endTime: "00:30",
    window24h: "15:30 – 00:30",
    window12h: "3:30 PM – 12:30 AM",
  },
  SHIFT_3: {
    code: "SHIFT_3",
    dbCode: "SHIFT_C",
    name: "3rd Shift",
    shortName: "Shift 3",
    startTime: "00:30",
    endTime: "06:00",
    window24h: "00:30 – 06:00",
    window12h: "12:30 AM – 6:00 AM",
  },
  GENERAL: {
    code: "GENERAL",
    dbCode: "GENERAL",
    name: "General Shift",
    shortName: "General",
    startTime: "08:00",
    endTime: "17:00",
    window24h: "08:00 – 17:00",
    window12h: "8:00 AM – 5:00 PM",
  },
};

function getISTClockParts(input = new Date()) {
  const dateObj = input instanceof Date ? input : new Date(input);
  const safeDate = Number.isNaN(dateObj.getTime()) ? new Date() : dateObj;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(safeDate);

  const map = {};
  parts.forEach((p) => {
    if (p.type !== "literal") map[p.type] = p.value;
  });

  const hour = Number(map.hour === "24" ? 0 : map.hour || 0);
  const minute = Number(map.minute || 0);
  const second = Number(map.second || 0);
  const pad = (n) => String(n).padStart(2, "0");

  return {
    hour,
    minute,
    second,
    totalMinutes: hour * 60 + minute,
    time24h: `${pad(hour)}:${pad(minute)}`,
    time24hSeconds: `${pad(hour)}:${pad(minute)}:${pad(second)}`,
  };
}

/**
 * Resolves the active operational shift, window string, parallel General Shift flag,
 * and percentage elapsed in IST (Asia/Kolkata).
 */
export function getCurrentISTShiftStatus(input = new Date()) {
  const clock = getISTClockParts(input);
  const mins = clock.totalMinutes;
  const generalActive = mins >= 8 * 60 && mins < 17 * 60;

  let active = PLANT_SHIFTS.SHIFT_1;
  let progress = 0;

  if (mins >= 6 * 60 + 30 && mins < 15 * 60 + 30) {
    // First Shift: 06:30 (390m) -> 15:30 (930m) = 540 mins
    active = PLANT_SHIFTS.SHIFT_1;
    progress = Math.round(((mins - 390) / 540) * 100);
  } else if (mins >= 15 * 60 + 30 || mins < 30) {
    // 2nd Shift: 15:30 (930m) -> 00:30 (+24h = 1470m) = 540 mins
    active = PLANT_SHIFTS.SHIFT_2;
    const elapsed = mins >= 930 ? mins - 930 : mins + (1440 - 930);
    progress = Math.round((elapsed / 540) * 100);
  } else if (mins >= 30 && mins < 6 * 60) {
    // 3rd Shift: 00:30 (30m) -> 06:00 (360m) = 330 mins
    active = PLANT_SHIFTS.SHIFT_3;
    progress = Math.round(((mins - 30) / 330) * 100);
  } else {
    // Handover Gap: 06:00 (360m) -> 06:30 (390m) = 30 mins
    active = {
      code: "HANDOVER",
      dbCode: "HANDOVER",
      name: "Shift Handover",
      shortName: "Handover",
      startTime: "06:00",
      endTime: "06:30",
      window24h: "06:00 – 06:30",
      window12h: "6:00 AM – 6:30 AM",
    };
    progress = Math.round(((mins - 360) / 30) * 100);
  }

  return {
    ...active,
    generalActive,
    shortLabel:
      active.code === "SHIFT_1" && generalActive
        ? "Shift 1 & Gen"
        : active.shortName,
    headerLabel:
      active.code === "SHIFT_1" && generalActive
        ? "Shift 1 & General"
        : active.name,
    progress: Math.max(0, Math.min(100, progress)),
    time24h: clock.time24h,
    time24hSeconds: clock.time24hSeconds,
  };
}
