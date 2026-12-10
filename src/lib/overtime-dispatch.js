import ReportRecipient from "@/models/ReportRecipient";
import Notification from "@/models/Notification";
import { sendOvertimeCategoryEmail } from "@/lib/mailer";

/**
 * Partition active ReportRecipients with email enabled into Canteen
 * and Transport buckets based on department selected in Admin Panel,
 * and build deduplicated delivery targets:
 *  - BAL OT -> Canteen + Transport
 *  - Contract Labour OT -> Canteen ONLY
 */
export function resolveOvertimeEmailRecipients(recipients = []) {
  const canteenMap = new Map();
  const transportRecipients = [];
  const balMap = new Map();

  for (const r of recipients) {
    if (!r || r.isActive === false || r.sendEmail === false) continue;
    const email = typeof r.email === "string" ? r.email.trim() : "";
    const emailKey = email.toLowerCase();
    if (!emailKey) continue;

    const dept = String(r.departmentName || "").trim().toLowerCase();
    const isCanteen = dept.includes("canteen");
    const isTransport = dept.includes("transport");

    if (isCanteen && !canteenMap.has(emailKey)) {
      canteenMap.set(emailKey, r);
    }
    if (isTransport) {
      transportRecipients.push(r);
    }
    if (isCanteen || isTransport) {
      if (!balMap.has(emailKey)) {
        balMap.set(emailKey, {
          recipient: r,
          routeLabel:
            isCanteen && isTransport
              ? "Canteen & Transport"
              : isCanteen
              ? "Canteen"
              : "Transport",
        });
      } else if (isCanteen && isTransport) {
        balMap.get(emailKey).routeLabel = "Canteen & Transport";
      }
    }
  }

  const canteenRecipients = Array.from(canteenMap.values());

  return {
    canteenRecipients,
    transportRecipients,
    balTargets: Array.from(balMap.values()),
    contractTargets: canteenRecipients.map((recipient) => ({
      recipient,
      routeLabel: "Canteen",
    })),
  };
}

/**
 * Extracts normalized 3-Hour (first) & 2-Hour (second) rows for either BAL or Contract Labour.
 */
export function buildOvertimeCategoryRows(logs = [], category = "BAL") {
  const isBal = category === "BAL";
  const rows = [];
  let threeHourTotal = 0;
  let twoHourTotal = 0;

  for (const l of logs) {
    const threeHour = isBal
      ? Math.max(0, Number(l.threeHourCount) || 0)
      : Math.max(0, Number(l.contractThreeHourCount) || 0);
    const twoHour = isBal
      ? Math.max(0, Number(l.twoHourCount) || 0)
      : Math.max(0, Number(l.contractTwoHourCount) || 0);
    const total = threeHour + twoHour;

    if (total <= 0) continue;

    threeHourTotal += threeHour;
    twoHourTotal += twoHour;
    rows.push({
      departmentName: l.departmentName || "Department",
      shift: l.shift || "GENERAL",
      threeHour,
      twoHour,
      total,
      loggedBy: l.loggedBy || "Supervisor",
    });
  }

  return {
    rows,
    totals: {
      threeHour: threeHourTotal,
      twoHour: twoHourTotal,
      total: threeHourTotal + twoHourTotal,
    },
  };
}

/**
 * Sends instant OT emails on every submit:
 *  - All BAL OT records -> Canteen + Transport email recipients
 *  - All Contract Labour OT records -> Canteen ONLY email recipients
 * Logs every email attempt into MongoDB Notifications for Admin visibility.
 */
export async function dispatchOvertimeSubmissionEmails({
  latestLog,
  previousLog = null,
  allDayLogs = [],
}) {
  const latestBalTotal =
    (Number(latestLog?.threeHourCount) || 0) + (Number(latestLog?.twoHourCount) || 0);
  const prevBalTotal =
    (Number(previousLog?.threeHourCount) || 0) + (Number(previousLog?.twoHourCount) || 0);

  const latestContractTotal =
    (Number(latestLog?.contractThreeHourCount) || 0) +
    (Number(latestLog?.contractTwoHourCount) || 0);
  const prevContractTotal =
    (Number(previousLog?.contractThreeHourCount) || 0) +
    (Number(previousLog?.contractTwoHourCount) || 0);

  const shouldSendBal = latestBalTotal > 0 || prevBalTotal > 0;
  const shouldSendContract = latestContractTotal > 0 || prevContractTotal > 0;

  const summary = {
    balEmailSent: 0,
    balEmailFailed: 0,
    contractEmailSent: 0,
    contractEmailFailed: 0,
    missingCanteenRecipients: false,
    missingTransportRecipients: false,
  };

  if (!shouldSendBal && !shouldSendContract) {
    return summary;
  }

  const allRecipients = await ReportRecipient.find({ isActive: true }).lean();
  const {
    canteenRecipients,
    transportRecipients,
    balTargets,
    contractTargets,
  } = resolveOvertimeEmailRecipients(allRecipients);

  const notificationDocs = [];

  if (shouldSendBal) {
    if (canteenRecipients.length === 0) summary.missingCanteenRecipients = true;
    if (transportRecipients.length === 0) summary.missingTransportRecipients = true;

    if (balTargets.length > 0) {
      const balData = buildOvertimeCategoryRows(allDayLogs, "BAL");
      const balResults = await Promise.allSettled(
        balTargets.map(async ({ recipient: r, routeLabel }) => {
          const res = await sendOvertimeCategoryEmail({
            to: r.email,
            recipientName: r.name,
            category: "BAL",
            latestLog,
            rows: balData.rows,
            totals: balData.totals,
            dateStr: latestLog.date,
          });
          notificationDocs.push({
            title: `BAL OT Email → ${routeLabel} (${latestLog.departmentName})`,
            message: `BAL OT mail to ${r.name} (${r.email}): ${latestLog.departmentName} submitted ${latestBalTotal} BAL workers (3h: ${latestLog.threeHourCount || 0}, 2h: ${latestLog.twoHourCount || 0}). Day BAL Total: ${balData.totals.total}.`,
            channel: "EMAIL",
            direction: "OUTGOING",
            sender: latestLog.loggedBy || "OT System",
            recipient: `${r.name} (${r.email}) [${routeLabel}]`,
            status: res.success ? "SENT" : "FAILED",
            priority: "NORMAL",
            isRead: false,
            link: "/admin/notifications",
            metadata: {
              category: "BAL",
              routeLabel,
              date: latestLog.date,
              department: latestLog.departmentName,
              shift: latestLog.shift,
              messageId: res.messageId || null,
              simulated: res.simulated || false,
              error: res.error || null,
            },
          });
          return res.success;
        })
      );
      balResults.forEach((r) => {
        if (r.status === "fulfilled" && r.value) summary.balEmailSent += 1;
        else summary.balEmailFailed += 1;
      });
    }
  }

  if (shouldSendContract) {
    if (contractTargets.length === 0) {
      summary.missingCanteenRecipients = true;
    } else {
      const contractData = buildOvertimeCategoryRows(allDayLogs, "CONTRACT");
      const contractResults = await Promise.allSettled(
        contractTargets.map(async ({ recipient: r, routeLabel }) => {
          const res = await sendOvertimeCategoryEmail({
            to: r.email,
            recipientName: r.name,
            category: "CONTRACT",
            latestLog,
            rows: contractData.rows,
            totals: contractData.totals,
            dateStr: latestLog.date,
          });
          notificationDocs.push({
            title: `Contract Labour OT Email → ${routeLabel} (${latestLog.departmentName})`,
            message: `Contract Labour OT mail to ${r.name} (${r.email}): ${latestLog.departmentName} submitted ${latestContractTotal} contract workers (3h: ${latestLog.contractThreeHourCount || 0}, 2h: ${latestLog.contractTwoHourCount || 0}). Day Contract Total: ${contractData.totals.total}.`,
            channel: "EMAIL",
            direction: "OUTGOING",
            sender: latestLog.loggedBy || "OT System",
            recipient: `${r.name} (${r.email}) [${routeLabel}]`,
            status: res.success ? "SENT" : "FAILED",
            priority: "NORMAL",
            isRead: false,
            link: "/admin/notifications",
            metadata: {
              category: "CONTRACT",
              routeLabel,
              date: latestLog.date,
              department: latestLog.departmentName,
              shift: latestLog.shift,
              messageId: res.messageId || null,
              simulated: res.simulated || false,
              error: res.error || null,
            },
          });
          return res.success;
        })
      );
      contractResults.forEach((r) => {
        if (r.status === "fulfilled" && r.value) summary.contractEmailSent += 1;
        else summary.contractEmailFailed += 1;
      });
    }
  }

  if (notificationDocs.length > 0) {
    await Notification.insertMany(notificationDocs).catch(() => {});
  }

  return summary;
}
