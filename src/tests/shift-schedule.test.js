import { describe, it, expect } from "vitest";
import { PLANT_SHIFTS, getCurrentISTShiftStatus } from "../lib/shift-schedule";

describe("Bajaj Plant II Shift Schedule (IST)", () => {
  it("defines exact configured shift timing windows", () => {
    expect(PLANT_SHIFTS.SHIFT_1).toMatchObject({
      startTime: "06:30",
      endTime: "15:30",
      window24h: "06:30 – 15:30",
    });
    expect(PLANT_SHIFTS.SHIFT_2).toMatchObject({
      startTime: "15:30",
      endTime: "00:30",
      window24h: "15:30 – 00:30",
    });
    expect(PLANT_SHIFTS.SHIFT_3).toMatchObject({
      startTime: "00:30",
      endTime: "06:00",
      window24h: "00:30 – 06:00",
    });
    expect(PLANT_SHIFTS.GENERAL).toMatchObject({
      startTime: "08:00",
      endTime: "17:00",
      window24h: "08:00 – 17:00",
    });
  });

  it("identifies First Shift (06:30 - 15:30) and parallel General Shift (08:00 - 17:00)", () => {
    const earlyFirst = getCurrentISTShiftStatus(new Date("2026-12-03T06:30:00+05:30"));
    expect(earlyFirst.code).toBe("SHIFT_1");
    expect(earlyFirst.generalActive).toBe(false);
    expect(earlyFirst.progress).toBe(0);

    const midFirstWithGeneral = getCurrentISTShiftStatus(new Date("2026-12-03T11:00:00+05:30"));
    expect(midFirstWithGeneral.code).toBe("SHIFT_1");
    expect(midFirstWithGeneral.generalActive).toBe(true);
    expect(midFirstWithGeneral.shortLabel).toBe("Shift 1 & Gen");
    expect(midFirstWithGeneral.progress).toBe(50);
  });

  it("identifies 2nd Shift (15:30 - 00:30) including past midnight rollover", () => {
    const startSecond = getCurrentISTShiftStatus(new Date("2026-12-03T15:30:00+05:30"));
    expect(startSecond.code).toBe("SHIFT_2");
    expect(startSecond.generalActive).toBe(true);
    expect(startSecond.window24h).toBe("15:30 – 00:30");

    const eveningSecond = getCurrentISTShiftStatus(new Date("2026-12-03T20:00:00+05:30"));
    expect(eveningSecond.code).toBe("SHIFT_2");
    expect(eveningSecond.generalActive).toBe(false);
    expect(eveningSecond.progress).toBe(50);

    const midnightSecond = getCurrentISTShiftStatus(new Date("2026-12-04T00:15:00+05:30"));
    expect(midnightSecond.code).toBe("SHIFT_2");
    expect(midnightSecond.window24h).toBe("15:30 – 00:30");
  });

  it("identifies 3rd Shift (00:30 - 06:00) and Handover (06:00 - 06:30)", () => {
    const startThird = getCurrentISTShiftStatus(new Date("2026-12-04T00:30:00+05:30"));
    expect(startThird.code).toBe("SHIFT_3");
    expect(startThird.window24h).toBe("00:30 – 06:00");
    expect(startThird.progress).toBe(0);

    const endThird = getCurrentISTShiftStatus(new Date("2026-12-04T05:45:00+05:30"));
    expect(endThird.code).toBe("SHIFT_3");

    const handover = getCurrentISTShiftStatus(new Date("2026-12-04T06:15:00+05:30"));
    expect(handover.code).toBe("HANDOVER");
    expect(handover.window24h).toBe("06:00 – 06:30");
    expect(handover.progress).toBe(50);
  });
});
