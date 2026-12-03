import { describe, it, expect, beforeEach, afterEach } from "vitest";
import {
  resolveOvertimeEmailRecipients,
  buildOvertimeCategoryRows,
} from "../lib/overtime-dispatch";
import { sendOvertimeCategoryEmail } from "../lib/mailer";

describe("Overtime BAL -> Canteen & Contract Labour -> Transport Dispatch", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("routes BAL OT to Canteen + Transport (deduplicated) and Contract Labour OT to Canteen only", () => {
    const recipients = [
      {
        _id: "r1",
        name: "Canteen Lead",
        email: "canteen@bajaj.com",
        departmentName: "Canteen",
        sendEmail: true,
        isActive: true,
      },
      {
        _id: "r2",
        name: "Transport Desk",
        email: "transport@bajaj.com",
        departmentName: "Transport",
        sendEmail: true,
        isActive: true,
      },
      {
        _id: "r3",
        name: "Dual Ops Coordinator",
        email: "dual@bajaj.com",
        departmentName: "Canteen & Transport",
        sendEmail: true,
        isActive: true,
      },
      {
        _id: "r4",
        name: "Plant AuditOnly",
        email: "audit@bajaj.com",
        departmentName: "All Departments",
        sendEmail: true,
        isActive: true,
      },
      {
        _id: "r5",
        name: "Paused Transport",
        email: "paused@bajaj.com",
        departmentName: "Transport",
        sendEmail: false,
        isActive: true,
      },
    ];

    const { canteenRecipients, transportRecipients, balTargets, contractTargets } =
      resolveOvertimeEmailRecipients(recipients);

    expect(canteenRecipients.map((r) => r.email)).toEqual([
      "canteen@bajaj.com",
      "dual@bajaj.com",
    ]);
    expect(transportRecipients.map((r) => r.email)).toEqual([
      "transport@bajaj.com",
      "dual@bajaj.com",
    ]);

    // BAL OT -> Canteen + Transport (with Canteen & Transport deduplicated)
    expect(balTargets.map((t) => t.recipient.email)).toEqual([
      "canteen@bajaj.com",
      "transport@bajaj.com",
      "dual@bajaj.com",
    ]);

    // Contract Labour OT -> Canteen ONLY (Transport excluded)
    expect(contractTargets.map((t) => t.recipient.email)).toEqual([
      "canteen@bajaj.com",
      "dual@bajaj.com",
    ]);
  });

  it("builds separate BAL and Contract Labour tables with 3-Hour first and 2-Hour second", () => {
    const logs = [
      {
        departmentName: "Engine Assembly",
        shift: "GENERAL",
        threeHourCount: 15,
        twoHourCount: 5,
        contractThreeHourCount: 8,
        contractTwoHourCount: 2,
        loggedBy: "Engine Sup",
      },
      {
        departmentName: "Machine Shop",
        shift: "SHIFT_1",
        threeHourCount: 10,
        twoHourCount: 4,
        contractThreeHourCount: 0,
        contractTwoHourCount: 0,
        loggedBy: "Machine Sup",
      },
    ];

    const bal = buildOvertimeCategoryRows(logs, "BAL");
    expect(bal.rows).toHaveLength(2);
    expect(bal.rows[0]).toMatchObject({
      departmentName: "Engine Assembly",
      threeHour: 15,
      twoHour: 5,
      total: 20,
    });
    expect(bal.totals).toEqual({ threeHour: 25, twoHour: 9, total: 34 });

    const contract = buildOvertimeCategoryRows(logs, "CONTRACT");
    expect(contract.rows).toHaveLength(1);
    expect(contract.rows[0]).toMatchObject({
      departmentName: "Engine Assembly",
      threeHour: 8,
      twoHour: 2,
      total: 10,
    });
    expect(contract.totals).toEqual({ threeHour: 8, twoHour: 2, total: 10 });
  });

  it("generates BAL Canteen & Contract Labour Transport emails safely in simulation mode", async () => {
    const latestLog = {
      departmentName: "Paint Shop",
      date: "2026-12-03",
      shift: "SHIFT_1",
      threeHourCount: 12,
      twoHourCount: 6,
      contractThreeHourCount: 9,
      contractTwoHourCount: 3,
      loggedBy: "Paint Shop Supervisor",
    };

    const balRes = await sendOvertimeCategoryEmail({
      to: "canteen@bajaj.com",
      recipientName: "Canteen Team",
      category: "BAL",
      latestLog,
      rows: [{ departmentName: "Paint Shop", shift: "SHIFT_1", threeHour: 12, twoHour: 6, total: 18, loggedBy: "Paint Shop Supervisor" }],
      totals: { threeHour: 12, twoHour: 6, total: 18 },
      dateStr: "2026-12-03",
    });

    expect(balRes.success).toBe(true);
    expect(balRes.simulated).toBe(true);

    const contractRes = await sendOvertimeCategoryEmail({
      to: "transport@bajaj.com",
      recipientName: "Transport Team",
      category: "CONTRACT",
      latestLog,
      rows: [{ departmentName: "Paint Shop", shift: "SHIFT_1", threeHour: 9, twoHour: 3, total: 12, loggedBy: "Paint Shop Supervisor" }],
      totals: { threeHour: 9, twoHour: 3, total: 12 },
      dateStr: "2026-12-03",
    });

    expect(contractRes.success).toBe(true);
    expect(contractRes.simulated).toBe(true);
  });
});
