"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { getISTDateStr, getISTYesterdayStr } from "@/lib/ist-date";

/**
 * React hook for IST-aware dashboard date state with automatic midnight rollover.
 * When the IST calendar day changes (and the user was viewing "Today"),
 * `selectedDate` automatically advances to the new date so stale yesterday data clears.
 *
 * @param {string} [initialOverride] - Optional initial YYYY-MM-DD (e.g. from URL ?date=)
 */
export function useISTDateState(initialOverride = "") {
  const [todayStr, setTodayStr] = useState("");
  const [selectedDate, setSelectedDateState] = useState("");
  const todayRef = useRef("");
  const selectedRef = useRef("");

  useEffect(() => {
    const syncDates = () => {
      const latestToday = getISTDateStr();
      const prevToday = todayRef.current;

      if (!prevToday) {
        const initial =
          initialOverride && (/^\d{4}-\d{2}-\d{2}$/.test(initialOverride) || initialOverride === "ALL")
            ? initialOverride
            : latestToday;
        todayRef.current = latestToday;
        selectedRef.current = initial;
        setTodayStr(latestToday);
        setSelectedDateState(initial);
        return;
      }

      if (latestToday !== prevToday) {
        const wasOnPrevToday = selectedRef.current === prevToday;
        todayRef.current = latestToday;
        setTodayStr(latestToday);
        if (wasOnPrevToday) {
          selectedRef.current = latestToday;
          setSelectedDateState(latestToday);
        }
      }
    };

    const initTimer = setTimeout(syncDates, 0);
    const interval = setInterval(syncDates, 60 * 1000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        syncDates();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      clearTimeout(initTimer);
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [initialOverride]);

  const setSelectedDate = useCallback(
    (nextVal) => {
      if (!nextVal) return;
      if (nextVal === "ALL") {
        selectedRef.current = "ALL";
        setSelectedDateState("ALL");
        return;
      }
      const cap = todayRef.current || getISTDateStr();
      const safe = nextVal > cap ? cap : nextVal;
      selectedRef.current = safe;
      setSelectedDateState(safe);
    },
    []
  );

  const yesterdayStr = todayStr ? getISTYesterdayStr(todayStr) : "";
  const isToday = Boolean(todayStr && selectedDate === todayStr);
  const isYesterday = Boolean(yesterdayStr && selectedDate === yesterdayStr);
  const isAllDates = selectedDate === "ALL";
  const isHistorical = Boolean(selectedDate && todayStr && selectedDate !== todayStr && !isAllDates);

  const goToToday = useCallback(() => {
    const current = todayRef.current || getISTDateStr();
    selectedRef.current = current;
    setSelectedDateState(current);
  }, []);

  const goToYesterday = useCallback(() => {
    const current = todayRef.current || getISTDateStr();
    const yest = getISTYesterdayStr(current);
    selectedRef.current = yest;
    setSelectedDateState(yest);
  }, []);

  return {
    selectedDate,
    setSelectedDate,
    todayStr,
    yesterdayStr,
    isToday,
    isYesterday,
    isAllDates,
    isHistorical,
    goToToday,
    goToYesterday,
  };
}
