import nodemailer from "nodemailer";

let cachedTransporter = null;

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || "smtp-relay.brevo.com";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const fromEmail = process.env.SMTP_FROM_EMAIL?.trim() || user || "noreply@bajajcanteen.local";
  const fromName = process.env.SMTP_FROM_NAME?.trim() || "Bajaj Plant II Canteen";

  return { host, port, user, pass, fromEmail, fromName };
}

function getTransporter() {
  const { host, port, user, pass } = getSmtpConfig();
  if (!user || !pass) return null;

  if (!cachedTransporter) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      requireTLS: port === 587,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
      auth: { user, pass },
    });
  }
  return cachedTransporter;
}

/**
 * Send an email via configured SMTP relay (Brevo / Outlook SMTP) to any recipient inbox.
 * Falls back cleanly to simulation mode if SMTP credentials are not configured.
 */
export async function sendEmail({ to, subject, html, text, attachments = [] }) {
  const recipient = String(to || "").trim();
  if (!recipient || !/^\S+@\S+\.\S+$/.test(recipient)) {
    return { success: false, error: `Invalid recipient email address: "${to}"` };
  }

  const { fromEmail, fromName } = getSmtpConfig();
  const transporter = getTransporter();

  if (!transporter) {
    console.log(`[EMAIL SIMULATION MODE] To: ${recipient} | Subject: ${subject}`);
    return {
      success: true,
      simulated: true,
      messageId: `sim_email_${Date.now()}`,
      attachments: attachments.map((a) => ({ filename: a.filename, success: true })),
    };
  }

  try {
    const info = await transporter.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: recipient,
      replyTo: fromEmail,
      subject,
      text: text || subject,
      html,
      attachments: attachments.map((a) => ({
        filename: a.filename,
        content: a.content,
        contentType: a.contentType,
      })),
    });

    return {
      success: true,
      simulated: false,
      messageId: info.messageId || `smtp_${Date.now()}`,
      attachments: attachments.map((a) => ({ filename: a.filename, success: true })),
    };
  } catch (err) {
    console.error("SMTP Email Delivery Error:", err);
    return {
      success: false,
      error: err.message || "Failed to deliver email via SMTP",
      attachments: attachments.map((a) => ({ filename: a.filename, success: false })),
    };
  }
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getEmailTimestampIST() {
  return new Date().toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Send a 6-digit Admin security OTP directly to their Outlook/corporate inbox.
 */
export async function sendAdminOtpEmail({
  to,
  name = "Administrator",
  otp,
  purpose = "FORGOT_PASSWORD",
  expiresMinutes = 10,
}) {
  const isUpdate = purpose === "UPDATE_PASSWORD";
  const actionLabel = isUpdate ? "Password Update Verification" : "Admin Password Reset";
  const subject = `[Bajaj Auto Plant II] ${otp} is your ${actionLabel} OTP`;
  const safeName = escapeHtml(name);
  const safeOtp = escapeHtml(otp);
  const timestamp = getEmailTimestampIST();

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${actionLabel}</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0F172A;-webkit-font-smoothing:antialiased;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Your Bajaj Auto Plant II verification code is ${safeOtp} (valid for ${expiresMinutes} minutes).</span>
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F1F5F9;padding:32px 14px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:540px;background-color:#FFFFFF;border-radius:14px;border:1px solid #E2E8F0;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="background-color:#0A2540;padding:22px 26px;border-bottom:4px solid #0052CC;">
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td width="44" valign="middle">
                    <div style="width:38px;height:38px;border-radius:10px;background-color:#0052CC;color:#FFFFFF;font-size:19px;font-weight:800;line-height:38px;text-align:center;">B</div>
                  </td>
                  <td valign="middle" style="padding-left:12px;">
                    <div style="font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#93C5FD;font-weight:700;">Bajaj Auto Plant II &bull; Security Governance</div>
                    <div style="font-size:19px;font-weight:800;color:#FFFFFF;margin-top:2px;letter-spacing:-0.2px;">${actionLabel}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:26px;">
              <p style="margin:0 0 10px 0;font-size:14px;color:#0F172A;">Hello <strong>${safeName}</strong>,</p>
              <p style="margin:0 0 20px 0;font-size:13px;line-height:1.6;color:#475569;">
                A request was initiated to authorize your <strong>${isUpdate ? "admin account password update" : "admin password reset"}</strong> for <strong>Bajaj Plant II Canteen Portal</strong>. Enter the 6-digit verification code below:
              </p>

              <!-- OTP Box -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F8FAFC;border:1px solid #CBD5E1;border-top:3px solid #0052CC;border-radius:10px;margin:0 0 20px 0;">
                <tr>
                  <td align="center" style="padding:22px 16px;">
                    <div style="font-size:10px;text-transform:uppercase;letter-spacing:1.4px;color:#64748B;font-weight:700;margin-bottom:8px;">One-Time Verification Code</div>
                    <div style="font-size:34px;font-weight:800;letter-spacing:10px;color:#0A2540;font-family:'Courier New',Consolas,monospace;line-height:1.2;">${safeOtp}</div>
                    <div style="margin-top:10px;">
                      <span style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:#DBEAFE;color:#1E40AF;font-size:11px;font-weight:700;">Expires in ${expiresMinutes} minutes</span>
                    </div>
                  </td>
                </tr>
              </table>

              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#FFFBEB;border:1px solid #FDE68A;border-radius:8px;">
                <tr>
                  <td style="padding:12px 14px;font-size:12px;line-height:1.5;color:#92400E;">
                    <strong>Security Notice:</strong> Never share this code with anyone. If you did not initiate this request, you may safely ignore this email—your existing password remains unchanged.
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 26px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#475569;">Bajaj Auto Limited &bull; Bajaj Auto Plant II</div>
              <div style="font-size:10px;color:#94A3B8;margin-top:3px;">Bajaj Plant II Canteen Portal &bull; Requested ${timestamp} IST</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = `Hello ${name}, your Bajaj Auto Plant II (${actionLabel}) OTP is ${otp}. Valid for ${expiresMinutes} minutes.`;
  return sendEmail({ to, subject, html, text });
}

/**
 * Send Daily or Monthly Canteen Audit Report with Executive KPI Cards, Defect Register, & PDF / Excel attachments.
 */
export async function sendOperationsReportEmail({
  to,
  recipientName = "Plant Administrator",
  periodLabel,
  periodType = "DAILY",
  reportData,
  pdfBuffer = null,
  excelBuffer = null,
  includePdf = true,
  includeExcel = true,
}) {
  const isMonthly = periodType === "MONTHLY";
  const summary = reportData?.summary || {};
  const defectRecords = reportData?.defectRecords || [];
  const teaLogs = reportData?.teaLogs || [];
  const counterLogs = reportData?.counterLogs || [];
  const overtimeLogs = reportData?.overtimeLogs || [];
  const stockProductSummary = reportData?.stockProductSummary || [];
  const stockAuditLogs = reportData?.stockAuditLogs || [];
  const photoEvidence = reportData?.photoEvidence || [];
  const biscuitRows = stockProductSummary.length > 0 ? stockProductSummary : stockAuditLogs;

  const titleBadge = isMonthly ? "Monthly Consolidated Operations Audit" : "Daily EOD Operations Audit";
  const subject = `[Bajaj Auto Plant II] ${isMonthly ? "Monthly Consolidated" : "Daily"} Canteen Audit — ${periodLabel}`;

  const safeRecipient = escapeHtml(recipientName);
  const safePeriod = escapeHtml(periodLabel);
  const generatedAt = getEmailTimestampIST();

  const fillupPct = Number(summary.fillupPercentage || 0);
  const filledCount = Number(summary.filledChecksheets || 0);
  const totalChecksheets = Number(summary.totalChecksheets || 0);
  const pendingChecksheets = Number(summary.pendingChecksheets || 0);
  const totalDefects = Number(summary.totalDefectsCount || 0);
  const deliveredTea = Number(summary.totalDeliveredLiters || 0);
  const consumedTea = Number(summary.totalConsumedLiters || 0);
  const wasteTea = Number(summary.totalWasteLiters || 0);
  const wasteRate = Number(summary.teaWastageRate || 0);
  const preparedPlates = Number(summary.totalPreparedPlates || 0);
  const consumedPlates = Number(summary.totalConsumedPlates || 0);
  const balancePlates = Number(summary.totalBalancePlates || 0);
  const plateRate = Number(summary.plateConsumptionRate || 0);
  const threeHrOt = Number(summary.totalThreeHourOT || 0);
  const twoHrOt = Number(summary.totalTwoHourOT || 0);
  const balOt = Number(summary.totalBalOT ?? threeHrOt + twoHrOt);
  const contractOt = Number(summary.totalContractOT || 0);
  const totalOt = Number(summary.totalOvertimeCount || balOt + contractOt);
  const stockOpening = Number(summary.totalStockOpening || 0);
  const stockAdded = Number(summary.totalStockAdded || 0);
  const stockConsumed = Number(summary.totalStockConsumed || 0);
  const stockClosing = Number(summary.totalStockClosing || 0);
  const garbageFoodKg = Number(summary.totalFoodWasteKg || 0);
  const garbageDryKg = Number(summary.totalDryWasteKg || 0);
  const garbageWetKg = Number(summary.totalWetWasteKg || 0);
  const garbageTotalKg = Number(summary.totalGarbageWasteKg || 0);
  const garbageLogs = reportData?.garbageLogs || [];

  const hasDefects = totalDefects > 0;
  const statusBg = hasDefects ? "#FEE2E2" : "#DCFCE7";
  const statusText = hasDefects ? "#991B1B" : "#166534";
  const statusLabel = hasDefects ? `${totalDefects} Defect(s) Flagged` : "100% HACCP Compliant";

  const attachments = [];
  if (includePdf && pdfBuffer) {
    attachments.push({
      filename: `Bajaj_Plant_II_${isMonthly ? "Monthly" : "Daily"}_Audit_${periodLabel}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf",
    });
  }
  if (includeExcel && excelBuffer) {
    attachments.push({
      filename: `Bajaj_Plant_II_${isMonthly ? "Monthly" : "Daily"}_Ledger_${periodLabel}.xlsx`,
      content: excelBuffer,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  // Flatten up to 5 top defective items for executive visibility directly inside email
  const flattenedDefects = [];
  defectRecords.forEach((rec) => {
    (rec.failedItems || []).forEach((item) => {
      flattenedDefects.push({
        code: rec.checksheetCode || "CHS",
        title: rec.checksheetTitle || "Checksheet",
        dept: rec.departmentName || "Plant Floor",
        shift: rec.shiftName || "Shift",
        label: item.label || "Inspection Item",
        value: item.value || "NON-CONFORMING",
        remarks: item.remarks || "Corrective action logged",
      });
    });
  });

  const defectsHtml =
    flattenedDefects.length > 0
      ? `
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #FECACA;border-radius:10px;overflow:hidden;margin-bottom:20px;">
        <tr>
          <td style="background-color:#FEF2F2;padding:12px 16px;border-bottom:1px solid #FECACA;">
            <div style="font-size:11px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#991B1B;">
              Quality Defect Register &amp; CAPA Alert (${flattenedDefects.length} Item${flattenedDefects.length === 1 ? "" : "s"})
            </div>
          </td>
        </tr>
        ${flattenedDefects
          .slice(0, 5)
          .map(
            (d, i) => `
        <tr>
          <td style="padding:10px 16px;background-color:${i % 2 === 0 ? "#FFFFFF" : "#FFF8F8"};border-bottom:${i === Math.min(flattenedDefects.length, 5) - 1 ? "none" : "1px solid #FEE2E2"};">
            <div style="font-size:12px;font-weight:700;color:#0F172A;">
              <span style="color:#991B1B;">${escapeHtml(d.code)}</span> &bull; ${escapeHtml(d.dept)} <span style="color:#64748B;font-weight:500;">(${escapeHtml(d.shift)})</span>
            </div>
            <div style="font-size:12px;color:#B91C1C;font-weight:600;margin-top:2px;">${escapeHtml(d.label)} [${escapeHtml(d.value)}]</div>
            <div style="font-size:11px;color:#475569;margin-top:2px;font-style:italic;">&ldquo;${escapeHtml(d.remarks)}&rdquo;</div>
          </td>
        </tr>`
          )
          .join("")}
        ${
          flattenedDefects.length > 5
            ? `<tr><td style="padding:8px 16px;background-color:#FEF2F2;font-size:11px;font-weight:600;color:#991B1B;">+ ${flattenedDefects.length - 5} additional defect(s) recorded in the attached PDF &amp; Excel audit ledger.</td></tr>`
            : ""
        }
      </table>`
      : `
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#F0FDF4;border:1px solid #BBF7D0;border-radius:10px;margin-bottom:20px;">
        <tr>
          <td style="padding:12px 16px;font-size:12px;color:#166534;line-height:1.5;">
            <strong>Zero Defects Verified:</strong> All <strong>${filledCount}</strong> executed checksheets for <strong>Bajaj Auto Plant II</strong> met 100% operational &amp; HACCP food safety standards.
          </td>
        </tr>
      </table>`;

  const biscuitTableHtml =
    biscuitRows.length > 0
      ? `
      <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #DDD6FE;border-radius:10px;overflow:hidden;margin-bottom:20px;font-size:12px;">
        <tr style="background-color:#4C1D95;color:#FFFFFF;">
          <th align="left" style="padding:9px 14px;font-size:10px;text-transform:uppercase;letter-spacing:0.6px;font-weight:700;">Biscuit Pantry Breakdown</th>
          <th align="right" style="padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:0.6px;font-weight:700;">Open</th>
          <th align="right" style="padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:0.6px;font-weight:700;">Added</th>
          <th align="right" style="padding:9px 10px;font-size:10px;text-transform:uppercase;letter-spacing:0.6px;font-weight:700;">Used</th>
          <th align="right" style="padding:9px 14px;font-size:10px;text-transform:uppercase;letter-spacing:0.6px;font-weight:700;">Closing Bal</th>
        </tr>
        ${biscuitRows
          .map(
            (b, i) => `
        <tr style="background-color:${i % 2 === 0 ? "#FFFFFF" : "#F5F3FF"};">
          <td style="padding:9px 14px;border-bottom:${i === biscuitRows.length - 1 ? "none" : "1px solid #EDE9FE"};font-weight:700;color:#0F172A;">${escapeHtml(b.productName || b.productId || "Biscuit")}</td>
          <td align="right" style="padding:9px 10px;border-bottom:${i === biscuitRows.length - 1 ? "none" : "1px solid #EDE9FE"};font-family:'Courier New',Consolas,monospace;color:#475569;">${Number(b.openingStock || 0)}</td>
          <td align="right" style="padding:9px 10px;border-bottom:${i === biscuitRows.length - 1 ? "none" : "1px solid #EDE9FE"};font-family:'Courier New',Consolas,monospace;color:#047857;">+${Number(b.newAddedStock || 0)}</td>
          <td align="right" style="padding:9px 10px;border-bottom:${i === biscuitRows.length - 1 ? "none" : "1px solid #EDE9FE"};font-family:'Courier New',Consolas,monospace;font-weight:700;color:#6D28D9;">${Number(b.totalConsumption || 0)}</td>
          <td align="right" style="padding:9px 14px;border-bottom:${i === biscuitRows.length - 1 ? "none" : "1px solid #EDE9FE"};font-family:'Courier New',Consolas,monospace;font-weight:800;color:#0A2540;">${Number(b.closingStock || 0)} pkts</td>
        </tr>`
          )
          .join("")}
      </table>`
      : "";

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(subject)}</title>
</head>
<body style="margin:0;padding:0;background-color:#EEF2F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;color:#0F172A;-webkit-font-smoothing:antialiased;">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">Bajaj Auto Plant II ${isMonthly ? "Monthly" : "Daily"} Canteen Audit (${safePeriod}): SLA ${fillupPct}% | Defects ${totalDefects} | Tea ${deliveredTea}L | Plates ${consumedPlates} | Biscuits ${stockConsumed} pkts | OT ${totalOt}</span>
  <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#EEF2F6;padding:28px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="max-width:650px;background-color:#FFFFFF;border-radius:14px;border:1px solid #CBD5E1;overflow:hidden;">

          <!-- CORPORATE HEADER -->
          <tr>
            <td style="background-color:#0A2540;padding:24px 28px;border-bottom:4px solid #0052CC;">
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation">
                <tr>
                  <td valign="top">
                    <table cellpadding="0" cellspacing="0" role="presentation">
                      <tr>
                        <td width="40" valign="middle">
                          <div style="width:38px;height:38px;border-radius:10px;background-color:#0052CC;color:#FFFFFF;font-size:19px;font-weight:800;line-height:38px;text-align:center;">B</div>
                        </td>
                        <td valign="middle" style="padding-left:12px;">
                          <div style="font-size:10px;letter-spacing:1.4px;text-transform:uppercase;color:#93C5FD;font-weight:700;">Bajaj Auto Plant II &bull; ${titleBadge}</div>
                          <div style="font-size:21px;font-weight:800;color:#FFFFFF;margin-top:2px;letter-spacing:-0.3px;">Canteen Operations Audit</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="top">
                    <div style="display:inline-block;padding:4px 10px;border-radius:999px;background-color:${statusBg};color:${statusText};font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.5px;">
                      ${statusLabel}
                    </div>
                    <div style="font-size:12px;font-weight:700;color:#E2E8F0;margin-top:6px;">Period: ${safePeriod}</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- METADATA STRIP -->
          <tr>
            <td style="background-color:#F8FAFC;padding:10px 28px;border-bottom:1px solid #E2E8F0;">
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="font-size:11px;color:#475569;">
                <tr>
                  <td align="left"><strong>Facility:</strong> Bajaj Auto Plant II</td>
                  <td align="center"><strong>Cycle:</strong> ${isMonthly ? "Monthly Consolidated" : "Daily EOD"}</td>
                  <td align="right"><strong>Dispatched:</strong> ${generatedAt} IST</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- MAIN CONTENT -->
          <tr>
            <td style="padding:26px 28px;">
              <p style="margin:0 0 8px 0;font-size:14px;color:#0F172A;">Dear <strong>${safeRecipient}</strong>,</p>
              <p style="margin:0 0 22px 0;font-size:13px;line-height:1.6;color:#475569;">
                Please find the verified <strong>${isMonthly ? "monthly consolidated" : "daily"}</strong> operational audit dossier for <strong>Bajaj Auto Plant II</strong> covering checksheet compliance, tea kettle logistics, meal counter reconciliation, and factory overtime headcount for <strong>${safePeriod}</strong>.
              </p>

              <!-- 4 KPI SCORECARDS -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="margin-bottom:22px;">
                <tr>
                  <td width="24%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-top:3px solid #0052CC;border-radius:8px;padding:12px 10px;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:0.7px;text-transform:uppercase;color:#64748B;">Checksheets SLA</div>
                    <div style="font-size:20px;font-weight:800;color:#0A2540;margin:4px 0 2px 0;">${fillupPct}%</div>
                    <div style="font-size:10px;color:#475569;">${filledCount}/${totalChecksheets} Executed</div>
                  </td>
                  <td width="1.3%"></td>
                  <td width="24%" valign="top" style="background-color:${hasDefects ? "#FEF2F2" : "#F0FDF4"};border:1px solid ${hasDefects ? "#FECACA" : "#BBF7D0"};border-top:3px solid ${hasDefects ? "#DC2626" : "#059669"};border-radius:8px;padding:12px 10px;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:0.7px;text-transform:uppercase;color:${hasDefects ? "#991B1B" : "#166534"};">Quality Defects</div>
                    <div style="font-size:20px;font-weight:800;color:${hasDefects ? "#B91C1C" : "#15803D"};margin:4px 0 2px 0;">${totalDefects}</div>
                    <div style="font-size:10px;color:${hasDefects ? "#991B1B" : "#166534"};">${hasDefects ? "CAPA Required" : "Zero Defects"}</div>
                  </td>
                  <td width="1.3%"></td>
                  <td width="24%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-top:3px solid #047857;border-radius:8px;padding:12px 10px;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:0.7px;text-transform:uppercase;color:#64748B;">Tea Dispatched</div>
                    <div style="font-size:20px;font-weight:800;color:#0A2540;margin:4px 0 2px 0;">${deliveredTea} L</div>
                    <div style="font-size:10px;color:${wasteRate > 5 ? "#DC2626" : "#047857"};font-weight:600;">Waste: ${wasteTea} L (${wasteRate}%)</div>
                  </td>
                  <td width="1.3%"></td>
                  <td width="24%" valign="top" style="background-color:#F8FAFC;border:1px solid #E2E8F0;border-top:3px solid #4F46E5;border-radius:8px;padding:12px 10px;">
                    <div style="font-size:9px;font-weight:800;letter-spacing:0.7px;text-transform:uppercase;color:#64748B;">Plates &amp; OT</div>
                    <div style="font-size:20px;font-weight:800;color:#0A2540;margin:4px 0 2px 0;">${consumedPlates}</div>
                    <div style="font-size:10px;color:#475569;">OT Staff: <strong>${totalOt}</strong></div>
                  </td>
                </tr>
              </table>

              <!-- MODULE KPI LEDGER TABLE -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #CBD5E1;border-radius:10px;overflow:hidden;margin-bottom:20px;font-size:12px;">
                <tr style="background-color:#0A2540;color:#FFFFFF;">
                  <th align="left" style="padding:10px 14px;font-size:10px;text-transform:uppercase;letter-spacing:0.7px;font-weight:700;">Operational Module</th>
                  <th align="right" style="padding:10px 14px;font-size:10px;text-transform:uppercase;letter-spacing:0.7px;font-weight:700;">Recorded Telemetry</th>
                  <th align="right" style="padding:10px 14px;font-size:10px;text-transform:uppercase;letter-spacing:0.7px;font-weight:700;">Status / SLA</th>
                </tr>
                <tr style="background-color:#FFFFFF;">
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-weight:700;color:#0F172A;">Checksheets &amp; HACCP Compliance</div>
                    <div style="font-size:11px;color:#64748B;">${filledCount} executed, ${pendingChecksheets} pending (${totalChecksheets} scheduled)</div>
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#0052CC;">
                    ${fillupPct}% SLA &bull; ${totalDefects} Defect(s)
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:${statusBg};color:${statusText};font-size:10px;font-weight:700;">${hasDefects ? "Action Due" : "Compliant"}</span>
                  </td>
                </tr>
                <tr style="background-color:#F8FAFC;">
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-weight:700;color:#0F172A;">Shop Floor Tea Kettle Logistics</div>
                    <div style="font-size:11px;color:#64748B;">${teaLogs.length} floor batch log(s) &bull; Net consumed: ${consumedTea} L</div>
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#047857;">
                    ${deliveredTea} L Sent &bull; ${wasteTea} L Waste
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:${wasteRate > 5 ? "#FEE2E2" : "#DCFCE7"};color:${wasteRate > 5 ? "#991B1B" : "#166534"};font-size:10px;font-weight:700;">${wasteRate}% Waste</span>
                  </td>
                </tr>
                <tr style="background-color:#FFFFFF;">
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-weight:700;color:#0F172A;">Canteen Meal Counters &amp; Plates</div>
                    <div style="font-size:11px;color:#64748B;">${counterLogs.length} counter shift log(s) &bull; Balance: ${balancePlates} plates</div>
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#0F172A;">
                    ${consumedPlates} / ${preparedPlates} Plates
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:#E0E7FF;color:#3730A3;font-size:10px;font-weight:700;">${plateRate}% Served</span>
                  </td>
                </tr>
                <tr style="background-color:#F8FAFC;">
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-weight:700;color:#0F172A;">Factory Overtime (OT) Headcount</div>
                    <div style="font-size:11px;color:#64748B;">${overtimeLogs.length} department OT log(s) &bull; Meals allocated</div>
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#0052CC;">
                    ${totalOt} Workers (BAL 3h: ${threeHrOt}, 2h: ${twoHrOt} | Contract: ${contractOt})
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:#F1F5F9;color:#334155;font-size:10px;font-weight:700;">Reconciled</span>
                  </td>
                </tr>
                <tr style="background-color:#FFFFFF;">
                  <td style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <div style="font-weight:700;color:#0F172A;">Biscuit &amp; Pantry Stock Ledger</div>
                    <div style="font-size:11px;color:#64748B;">Open: ${stockOpening} pkts &bull; Added: +${stockAdded} pkts &bull; Close: ${stockClosing} pkts</div>
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#6D28D9;">
                    ${stockConsumed} Pkts Consumed
                  </td>
                  <td align="right" style="padding:11px 14px;border-bottom:1px solid #E2E8F0;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:#EDE9FE;color:#5B21B6;font-size:10px;font-weight:700;">Bal: ${stockClosing} Pkts</span>
                  </td>
                </tr>
                <tr style="background-color:#F8FAFC;">
                  <td style="padding:11px 14px;">
                    <div style="font-weight:700;color:#0F172A;">Garbage &amp; Waste Stored</div>
                    <div style="font-size:11px;color:#64748B;">${garbageLogs.length} entry(s) &bull; Food: ${garbageFoodKg}kg | Dry: ${garbageDryKg}kg | Wet: ${garbageWetKg}kg</div>
                  </td>
                  <td align="right" style="padding:11px 14px;font-family:'Courier New',Consolas,monospace;font-weight:700;color:#047857;">
                    ${garbageTotalKg} kg Total
                  </td>
                  <td align="right" style="padding:11px 14px;">
                    <span style="display:inline-block;padding:3px 8px;border-radius:4px;background-color:#D1FAE5;color:#065F46;font-size:10px;font-weight:700;">Logged</span>
                  </td>
                </tr>
              </table>

              <!-- BISCUIT PANTRY BREAKDOWN (WHEN LOGGED) -->
              ${biscuitTableHtml}

              <!-- DEFECT ALERT OR COMPLIANCE BANNER -->
              ${defectsHtml}

              ${
                photoEvidence.length > 0
                  ? `
              <!-- OPERATOR PHOTO EVIDENCE QUICK LINKS -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border-collapse:collapse;border:1px solid #BFDBFE;border-radius:10px;overflow:hidden;margin-bottom:20px;font-size:12px;">
                <tr style="background-color:#EFF6FF;">
                  <td colspan="2" style="padding:10px 14px;border-bottom:1px solid #BFDBFE;font-size:10px;font-weight:800;letter-spacing:0.6px;text-transform:uppercase;color:#1E40AF;">
                    Operator Photo Evidence (${photoEvidence.length} Photo${photoEvidence.length === 1 ? "" : "s"})
                  </td>
                </tr>
                ${photoEvidence
                  .slice(0, 6)
                  .map(
                    (p, idx) => `
                <tr style="background-color:${idx % 2 === 0 ? "#FFFFFF" : "#F8FAFC"};">
                  <td style="padding:8px 14px;border-bottom:1px solid #E2E8F0;color:#0F172A;">
                    <div style="font-weight:700;">${escapeHtml(p.module || "Evidence")} &bull; ${escapeHtml(p.stage || "Photo")}</div>
                    <div style="font-size:11px;color:#475569;">${escapeHtml(p.reference || "")} &bull; ${escapeHtml(p.capturedAt || "")}</div>
                  </td>
                  <td align="right" style="padding:8px 14px;border-bottom:1px solid #E2E8F0;white-space:nowrap;">
                    <a href="${escapeHtml(p.url)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:5px 10px;border-radius:6px;background-color:#0052CC;color:#FFFFFF;font-size:11px;font-weight:700;text-decoration:none;">Open Photo &#8599;</a>
                  </td>
                </tr>`
                  )
                  .join("")}
                ${
                  photoEvidence.length > 6
                    ? `<tr><td colspan="2" style="padding:8px 14px;background-color:#EFF6FF;font-size:11px;font-weight:600;color:#1E3A8A;">+ ${photoEvidence.length - 6} more photo(s) inside the Photo Evidence tab of the attached Excel workbook.</td></tr>`
                    : ""
                }
              </table>`
                  : ""
              }

              <!-- ATTACHMENTS BOX -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="background-color:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;margin-bottom:20px;">
                <tr>
                  <td style="padding:12px 16px;font-size:12px;color:#1E3A8A;line-height:1.5;">
                    <strong>Attached Audit Documents (${attachments.length}):</strong><br/>
                    ${
                      attachments.length > 0
                        ? attachments.map((a) => `&bull; <span style="font-family:'Courier New',Consolas,monospace;font-weight:700;">${escapeHtml(a.filename)}</span>`).join("<br/>")
                        : "Executive email summary only (attachments disabled for this recipient)."
                    }
                  </td>
                </tr>
              </table>

              <!-- 3-TIER GOVERNANCE SIGN-OFF -->
              <table width="100%" cellpadding="0" cellspacing="0" role="presentation" style="border:1px solid #E2E8F0;border-radius:10px;background-color:#F8FAFC;">
                <tr>
                  <td colspan="3" style="padding:8px 14px;border-bottom:1px solid #E2E8F0;font-size:10px;font-weight:800;letter-spacing:0.8px;text-transform:uppercase;color:#475569;">
                    3-Tier Governance Verification &bull; SOP-OPS-04
                  </td>
                </tr>
                <tr>
                  <td width="33%" style="padding:10px 14px;border-right:1px solid #E2E8F0;">
                    <div style="font-size:9px;text-transform:uppercase;color:#64748B;font-weight:700;">1. Prepared By</div>
                    <div style="font-size:11px;font-weight:700;color:#0F172A;margin-top:2px;">Floor In-charge</div>
                    <div style="font-size:10px;color:#059669;font-weight:600;margin-top:2px;">Signed Digitally</div>
                  </td>
                  <td width="33%" style="padding:10px 14px;border-right:1px solid #E2E8F0;">
                    <div style="font-size:9px;text-transform:uppercase;color:#64748B;font-weight:700;">2. Verified By</div>
                    <div style="font-size:11px;font-weight:700;color:#0F172A;margin-top:2px;">HACCP Quality Officer</div>
                    <div style="font-size:10px;color:#059669;font-weight:600;margin-top:2px;">Audited</div>
                  </td>
                  <td width="34%" style="padding:10px 14px;">
                    <div style="font-size:9px;text-transform:uppercase;color:#64748B;font-weight:700;">3. Authorized By</div>
                    <div style="font-size:11px;font-weight:700;color:#0F172A;margin-top:2px;">Plant II Admin</div>
                    <div style="font-size:10px;color:#0052CC;font-weight:600;margin-top:2px;">Dispatched</div>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- CORPORATE FOOTER -->
          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:16px 28px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#334155;">Bajaj Auto Limited &bull; Bajaj Auto Plant II</div>
              <div style="font-size:10px;color:#94A3B8;margin-top:4px;">Generated automatically for Bajaj Plant II Canteen Operations &bull; Confidential Internal Record</div>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = `Bajaj Auto Plant II — ${isMonthly ? "Monthly Consolidated" : "Daily"} Canteen Audit (${periodLabel}) | Checksheets: ${fillupPct}% (${filledCount}/${totalChecksheets}) | Defects: ${totalDefects} | Tea: ${deliveredTea}L (Waste: ${wasteRate}%) | Plates: ${consumedPlates}/${preparedPlates} | Biscuits: ${stockConsumed} pkts used (Bal: ${stockClosing} pkts) | OT: ${totalOt} Workers.`;

  return sendEmail({ to, subject, html, text, attachments });
}

/**
 * Instant Email Dispatcher on Overtime (OT) Submit:
 *  - category = "BAL": sent to Canteen recipients with latest entry + all today's BAL records.
 *  - category = "CONTRACT": sent to Transport recipients with latest entry + all today's Contract Labour records.
 */
export async function sendOvertimeCategoryEmail({
  to,
  recipientName = "Operations Team",
  category = "BAL",
  latestLog = {},
  rows = [],
  totals = { threeHour: 0, twoHour: 0, total: 0 },
  dateStr = "",
}) {
  const isBal = category === "BAL";
  const categoryTitle = isBal ? "BAL Overtime (Regular Employees)" : "Contract Labour Overtime";
  const routingTeam = isBal ? "Canteen + Transport Mail" : "Canteen Mail";
  const accentColor = isBal ? "#0052CC" : "#0F766E";
  const accentBg = isBal ? "#EFF6FF" : "#F0FDFA";
  const accentBorder = isBal ? "#BFDBFE" : "#99F6E4";

  const deptName = latestLog.departmentName || "Factory Department";
  const shiftLabel = latestLog.shift || "GENERAL";
  const submittedBy = latestLog.loggedBy || "OT Supervisor";
  const latest3h = isBal
    ? Number(latestLog.threeHourCount || 0)
    : Number(latestLog.contractThreeHourCount || 0);
  const latest2h = isBal
    ? Number(latestLog.twoHourCount || 0)
    : Number(latestLog.contractTwoHourCount || 0);
  const latestTotal = latest3h + latest2h;
  const effectiveDate = dateStr || latestLog.date || new Date().toISOString().slice(0, 10);
  const timestamp = getEmailTimestampIST();

  const subject = `[Bajaj Plant II • ${isBal ? "Canteen & Transport" : "Canteen"}] ${
    isBal ? "BAL OT" : "Contract Labour OT"
  }: ${deptName} (${effectiveDate})`;

  const tableRowsHtml =
    rows.length > 0
      ? rows
          .map(
            (r) => `
          <tr>
            <td style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#0F172A;font-size:12px;">${escapeHtml(
              r.departmentName
            )}</td>
            <td style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-family:monospace;font-size:11px;color:#475569;">${escapeHtml(
              r.shift
            )}</td>
            <td align="center" style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#1E3A8A;font-size:12px;">${
              r.threeHour
            }</td>
            <td align="center" style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-weight:700;color:#0369A1;font-size:12px;">${
              r.twoHour
            }</td>
            <td align="center" style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-weight:800;color:${accentColor};font-size:12px;">${
              r.total
            }</td>
            <td style="padding:8px 10px;border-bottom:1px solid #E2E8F0;font-size:11px;color:#64748B;">${escapeHtml(
              r.loggedBy || "Supervisor"
            )}</td>
          </tr>`
          )
          .join("")
      : `<tr><td colspan="6" style="padding:14px;text-align:center;color:#64748B;font-size:12px;">No non-zero records for ${escapeHtml(
          effectiveDate
        )}.</td></tr>`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F1F5F9;padding:20px 10px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" style="max-width:640px;background-color:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background-color:#0B1E3F;padding:20px 24px;">
              <div style="font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:1.2px;color:#93C5FD;">Bajaj Plant II &bull; ${escapeHtml(
                routingTeam
              )}</div>
              <div style="font-size:18px;font-weight:800;color:#FFFFFF;margin-top:4px;">${escapeHtml(
                categoryTitle
              )}</div>
              <div style="font-size:12px;color:#CBD5E1;margin-top:3px;">Date: <strong>${escapeHtml(
                effectiveDate
              )}</strong> &bull; Updated ${escapeHtml(timestamp)} IST</div>
            </td>
          </tr>

          <tr>
            <td style="padding:18px 24px 10px 24px;">
              <p style="margin:0 0 12px 0;font-size:13px;color:#334155;">Hello <strong>${escapeHtml(
                recipientName
              )}</strong>,</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${accentBg};border:1px solid ${accentBorder};border-radius:10px;">
                <tr>
                  <td style="padding:14px 16px;">
                    <div style="font-size:10px;font-weight:800;text-transform:uppercase;letter-spacing:0.8px;color:${accentColor};">Latest Department Submission</div>
                    <div style="font-size:15px;font-weight:800;color:#0F172A;margin-top:3px;">${escapeHtml(
                      deptName
                    )} &bull; <span style="font-family:monospace;font-size:12px;">${escapeHtml(
                      shiftLabel
                    )}</span></div>
                    <div style="font-size:12px;color:#475569;margin-top:4px;">Submitted by <strong>${escapeHtml(
                      submittedBy
                    )}</strong></div>
                    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-top:10px;background:#FFFFFF;border-radius:8px;border:1px solid #E2E8F0;">
                      <tr>
                        <td width="33%" align="center" style="padding:10px;border-right:1px solid #E2E8F0;">
                          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">3-Hour OT (1st)</div>
                          <div style="font-size:20px;font-weight:800;color:#1E3A8A;margin-top:2px;">${latest3h}</div>
                        </td>
                        <td width="33%" align="center" style="padding:10px;border-right:1px solid #E2E8F0;">
                          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">2-Hour OT (2nd)</div>
                          <div style="font-size:20px;font-weight:800;color:#0369A1;margin-top:2px;">${latest2h}</div>
                        </td>
                        <td width="34%" align="center" style="padding:10px;">
                          <div style="font-size:10px;font-weight:700;color:#64748B;text-transform:uppercase;">${
                            isBal ? "BAL Total" : "Contract Total"
                          }</div>
                          <div style="font-size:20px;font-weight:800;color:${accentColor};margin-top:2px;">${latestTotal}</div>
                        </td>
                      </tr>
                    </table>
                    ${
                      latestLog.notes
                        ? `<div style="margin-top:8px;font-size:11px;color:#334155;font-style:italic;">Notes: "${escapeHtml(
                            latestLog.notes
                          )}"</div>`
                        : ""
                    }
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="padding:10px 24px 20px 24px;">
              <div style="font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:0.6px;color:#0B1E3F;margin-bottom:8px;">
                All ${isBal ? "BAL" : "Contract Labour"} Records for ${escapeHtml(effectiveDate)}
              </div>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #E2E8F0;border-radius:8px;overflow:hidden;">
                <tr style="background-color:#F8FAFC;">
                  <th align="left" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#475569;border-bottom:1px solid #E2E8F0;">Department</th>
                  <th align="left" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#475569;border-bottom:1px solid #E2E8F0;">Shift</th>
                  <th align="center" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#1E3A8A;border-bottom:1px solid #E2E8F0;">3-Hr</th>
                  <th align="center" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#0369A1;border-bottom:1px solid #E2E8F0;">2-Hr</th>
                  <th align="center" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#0F172A;border-bottom:1px solid #E2E8F0;">Total</th>
                  <th align="left" style="padding:8px 10px;font-size:10px;text-transform:uppercase;color:#475569;border-bottom:1px solid #E2E8F0;">Logged By</th>
                </tr>
                ${tableRowsHtml}
                <tr style="background-color:#F1F5F9;font-weight:800;">
                  <td colspan="2" style="padding:9px 10px;font-size:12px;color:#0B1E3F;">Grand Total (${rows.length} entries)</td>
                  <td align="center" style="padding:9px 10px;font-size:13px;color:#1E3A8A;">${
                    totals.threeHour
                  }</td>
                  <td align="center" style="padding:9px 10px;font-size:13px;color:#0369A1;">${
                    totals.twoHour
                  }</td>
                  <td align="center" style="padding:9px 10px;font-size:13px;color:${accentColor};">${
                    totals.total
                  }</td>
                  <td style="padding:9px 10px;font-size:10px;color:#64748B;">${
                    isBal ? "Canteen & Transport" : "Canteen Refreshments"
                  }</td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color:#F8FAFC;border-top:1px solid #E2E8F0;padding:14px 24px;text-align:center;">
              <div style="font-size:11px;font-weight:700;color:#334155;">Bajaj Plant II &bull; Overtime Automation Notification</div>
              <div style="font-size:10px;color:#94A3B8;margin-top:3px;">Managed via Admin Panel Report Dispatch &bull; Sent ${escapeHtml(
                timestamp
              )} IST</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = `Bajaj Plant II (${effectiveDate}) — ${categoryTitle}: ${deptName} (${shiftLabel}) submitted by ${submittedBy} -> 3-Hr: ${latest3h}, 2-Hr: ${latest2h}, Total: ${latestTotal}. Day Grand Total across bays: 3-Hr=${totals.threeHour}, 2-Hr=${totals.twoHour}, Total=${totals.total} workers.`;

  return sendEmail({ to, subject, html, text });
}
