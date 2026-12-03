/**
 * Shared IST (Asia/Kolkata, UTC+05:30) date utilities for both client UIs and API routes.
 * Prevents the UTC midnight bug where 00:00–05:29 IST resolved to yesterday via toISOString().
 */

const IST_TIME_ZONE = "Asia/Kolkata";
const IST_OFFSET = "+05:30";

/**
 * Returns today's or a given Date's YYYY-MM-DD string in IST.
 * @param {Date|string|number} [input]
 * @returns {string}
 */
export function getISTDateStr(input = new Date()) {
  const dateObj = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(dateObj.getTime())) {
    return getISTDateStr(new Date());
  }
  // en-CA formats deterministically as YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(dateObj);
}

/**
 * Returns YYYY-MM in IST.
 * @param {Date|string|number} [input]
 * @returns {string}
 */
export function getISTMonthStr(input = new Date()) {
  return getISTDateStr(input).slice(0, 7);
}

/**
 * Returns YYYY in IST.
 * @param {Date|string|number} [input]
 * @returns {string}
 */
export function getISTYearStr(input = new Date()) {
  return getISTDateStr(input).slice(0, 4);
}

/**
 * Shifts an IST YYYY-MM-DD string by `deltaDays` (e.g. -1 for yesterday).
 * @param {string} [baseDateStr]
 * @param {number} [deltaDays]
 * @returns {string}
 */
export function shiftISTDateStr(baseDateStr, deltaDays = 0) {
  const base = baseDateStr || getISTDateStr();
  const anchor = new Date(`${base}T12:00:00.000${IST_OFFSET}`);
  if (Number.isNaN(anchor.getTime())) {
    return getISTDateStr();
  }
  const shifted = new Date(anchor.getTime() + deltaDays * 24 * 60 * 60 * 1000);
  return getISTDateStr(shifted);
}

/**
 * Returns yesterday's YYYY-MM-DD in IST relative to `baseDateStr` or current IST time.
 * @param {string} [baseDateStr]
 * @returns {string}
 */
export function getISTYesterdayStr(baseDateStr) {
  return shiftISTDateStr(baseDateStr || getISTDateStr(), -1);
}

/**
 * Validates whether a string is a strict YYYY-MM-DD date.
 * @param {string} value
 * @returns {boolean}
 */
export function isValidDateStr(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/**
 * Converts an IST YYYY-MM-DD string into exact UTC Date boundaries covering
 * 00:00:00.000+05:30 through 23:59:59.999+05:30.
 * @param {string} [dateStr]
 * @returns {{ dateStr: string, start: Date, end: Date }}
 */
export function getISTDayRange(dateStr) {
  const resolved = isValidDateStr(dateStr) ? dateStr : getISTDateStr();
  const start = new Date(`${resolved}T00:00:00.000${IST_OFFSET}`);
  const end = new Date(`${resolved}T23:59:59.999${IST_OFFSET}`);
  return { dateStr: resolved, start, end };
}

/**
 * Converts an IST YYYY-MM string into exact start/end Date boundaries.
 * @param {string} [monthStr]
 * @returns {{ monthStr: string, start: Date, end: Date }}
 */
export function getISTMonthRange(monthStr) {
  const resolved =
    typeof monthStr === "string" && /^\d{4}-\d{2}$/.test(monthStr)
      ? monthStr
      : getISTMonthStr();
  const [y, m] = resolved.split("-").map(Number);
  const start = new Date(`${resolved}-01T00:00:00.000${IST_OFFSET}`);
  const nextMonthYear = m === 12 ? y + 1 : y;
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextMonthStr = `${nextMonthYear}-${String(nextMonth).padStart(2, "0")}`;
  const nextStart = new Date(`${nextMonthStr}-01T00:00:00.000${IST_OFFSET}`);
  const end = new Date(nextStart.getTime() - 1);
  return { monthStr: resolved, start, end };
}

/**
 * Converts a YYYY year string into exact IST start/end Date boundaries.
 * @param {string} [yearStr]
 * @returns {{ yearStr: string, start: Date, end: Date }}
 */
export function getISTYearRange(yearStr) {
  const resolved =
    typeof yearStr === "string" && /^\d{4}$/.test(yearStr)
      ? yearStr
      : getISTYearStr();
  const start = new Date(`${resolved}-01-01T00:00:00.000${IST_OFFSET}`);
  const nextYear = String(Number(resolved) + 1);
  const nextStart = new Date(`${nextYear}-01-01T00:00:00.000${IST_OFFSET}`);
  const end = new Date(nextStart.getTime() - 1);
  return { yearStr: resolved, start, end };
}

/**
 * Converts start/end YYYY-MM-DD strings into exact IST Date range.
 * @param {string} startDateStr
 * @param {string} endDateStr
 * @returns {{ startDateStr: string, endDateStr: string, start: Date, end: Date }}
 */
export function getISTCustomRange(startDateStr, endDateStr) {
  const fallback = getISTDateStr();
  const safeStart = isValidDateStr(startDateStr) ? startDateStr : fallback;
  const safeEnd = isValidDateStr(endDateStr) ? endDateStr : safeStart;
  const [orderedStart, orderedEnd] =
    safeStart <= safeEnd ? [safeStart, safeEnd] : [safeEnd, safeStart];
  return {
    startDateStr: orderedStart,
    endDateStr: orderedEnd,
    start: new Date(`${orderedStart}T00:00:00.000${IST_OFFSET}`),
    end: new Date(`${orderedEnd}T23:59:59.999${IST_OFFSET}`),
  };
}

/**
 * Formats YYYY-MM-DD as concise display date, e.g. "02 Dec 2026".
 * @param {string} dateStr
 * @returns {string}
 */
export function formatISTDateLabel(dateStr) {
  if (!isValidDateStr(dateStr)) return dateStr || "";
  const dt = new Date(`${dateStr}T12:00:00.000${IST_OFFSET}`);
  return dt.toLocaleDateString("en-IN", {
    timeZone: IST_TIME_ZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}
