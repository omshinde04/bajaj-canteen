import nodemailer from "nodemailer";

let cachedTransporter = null;

function getSmtpConfig() {
  const host = process.env.SMTP_HOST?.trim() || "smtp-relay.brevo.com";
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const fromEmail = process.env.SMTP_FROM_EMAIL?.trim() || user || "noreply@bajajcanteen.local";
  const fromName = process.env.SMTP_FROM_NAME?.trim() || "Bajaj Canteen Operations OS";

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
  const subject = `[Bajaj Canteen OS] ${otp} is your ${actionLabel} OTP`;

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:28px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background:#0A2540;padding:20px 24px;color:#FFFFFF;">
              <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#93C5FD;font-weight:700;">Bajaj Auto Akurdi • Security Verification</div>
              <div style="font-size:18px;font-weight:800;margin-top:4px;">${actionLabel}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:24px;">
              <p style="margin:0 0 12px 0;font-size:14px;color:#334155;">Hello <strong>${name}</strong>,</p>
              <p style="margin:0 0 18px 0;font-size:13px;line-height:1.5;color:#475569;">
                Use the one-time verification code below to authorize your ${isUpdate ? "admin password change" : "admin password reset"} on Bajaj Canteen Operations OS.
              </p>
              <div style="background:#F8FAFC;border:1px solid #CBD5E1;border-radius:12px;padding:18px;text-align:center;margin:18px 0;">
                <div style="font-size:11px;text-transform:uppercase;letter-spacing:1px;color:#64748B;font-weight:700;margin-bottom:6px;">One-Time Passcode (OTP)</div>
                <div style="font-size:32px;font-weight:800;letter-spacing:8px;color:#0052CC;font-family:'Courier New',monospace;">${otp}</div>
                <div style="font-size:11px;color:#64748B;margin-top:8px;">Valid for <strong>${expiresMinutes} minutes</strong> • Do not share with anyone</div>
              </div>
              <p style="margin:16px 0 0 0;font-size:12px;color:#64748B;line-height:1.5;">
                If you did not request this code, you can safely ignore this email—your current password stays unchanged.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:12px 24px;text-align:center;font-size:11px;color:#94A3B8;">
              Bajaj Canteen Operations OS &bull; Automated Security Mailer
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = `Hello ${name}, your Bajaj Canteen OS ${actionLabel} OTP is ${otp}. Valid for ${expiresMinutes} minutes.`;
  return sendEmail({ to, subject, html, text });
}

/**
 * Send Daily or Monthly Canteen Audit Report with HTML KPI summary + PDF / Excel attachments.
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
  const titleBadge = isMonthly ? "Monthly Consolidated Audit" : "Daily EOD Operations Audit";
  const subject = `[Bajaj Canteen] ${isMonthly ? "Monthly" : "Daily"} Audit Report — ${periodLabel}`;

  const attachments = [];
  if (includePdf && pdfBuffer) {
    attachments.push({
      filename: `Bajaj_Canteen_${isMonthly ? "Monthly" : "Daily"}_Audit_${periodLabel}.pdf`,
      content: pdfBuffer,
      contentType: "application/pdf",
    });
  }
  if (includeExcel && excelBuffer) {
    attachments.push({
      filename: `Bajaj_Canteen_${isMonthly ? "Monthly" : "Daily"}_Ledger_${periodLabel}.xlsx`,
      content: excelBuffer,
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
  }

  const html = `
<!DOCTYPE html>
<html>
<body style="margin:0;padding:0;background:#F4F5F7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F172A;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;background:#FFFFFF;border-radius:16px;border:1px solid #E2E8F0;overflow:hidden;">
          <tr>
            <td style="background:#0A2540;padding:20px 24px;color:#FFFFFF;">
              <div style="font-size:11px;letter-spacing:1.2px;text-transform:uppercase;color:#93C5FD;font-weight:700;">${titleBadge}</div>
              <div style="font-size:20px;font-weight:800;margin-top:4px;">Bajaj Auto Akurdi • Period: ${periodLabel}</div>
            </td>
          </tr>
          <tr>
            <td style="padding:22px 24px;">
              <p style="margin:0 0 14px 0;font-size:13px;color:#334155;">Dear <strong>${recipientName}</strong>,</p>
              <p style="margin:0 0 16px 0;font-size:13px;color:#475569;line-height:1.5;">
                Please find the automated <strong>${isMonthly ? "monthly consolidated" : "daily"}</strong> canteen hygiene, tea logistics, meal counter, and overtime audit summary for <strong>${periodLabel}</strong>.
              </p>

              <table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse;font-size:12px;margin-bottom:18px;border:1px solid #E2E8F0;">
                <tr style="background:#F8FAFC;">
                  <th align="left" style="border-bottom:1px solid #E2E8F0;color:#475569;text-transform:uppercase;font-size:10px;">Module KPI</th>
                  <th align="right" style="border-bottom:1px solid #E2E8F0;color:#475569;text-transform:uppercase;font-size:10px;">Recorded Summary</th>
                </tr>
                <tr>
                  <td style="border-bottom:1px solid #F1F5F9;font-weight:600;color:#0F172A;">Checksheet Compliance</td>
                  <td align="right" style="border-bottom:1px solid #F1F5F9;font-family:monospace;font-weight:700;color:#0052CC;">
                    ${summary.fillupPercentage || 0}% (${summary.filledChecksheets || 0}/${summary.totalChecksheets || 0}) • Defects: ${summary.totalDefectsCount || 0}
                  </td>
                </tr>
                <tr>
                  <td style="border-bottom:1px solid #F1F5F9;font-weight:600;color:#0F172A;">Shop Floor Tea Logistics</td>
                  <td align="right" style="border-bottom:1px solid #F1F5F9;font-family:monospace;font-weight:700;color:#047857;">
                    ${summary.totalDeliveredLiters || 0} L Sent • ${summary.totalConsumedLiters || 0} L Used • ${summary.totalWasteLiters || 0} L Waste (${summary.teaWastageRate || 0}%)
                  </td>
                </tr>
                <tr>
                  <td style="border-bottom:1px solid #F1F5F9;font-weight:600;color:#0F172A;">Meal Counters &amp; Plates</td>
                  <td align="right" style="border-bottom:1px solid #F1F5F9;font-family:monospace;font-weight:700;color:#0F172A;">
                    ${summary.totalConsumedPlates || 0} Consumed / ${summary.totalPreparedPlates || 0} Prepared (Bal: ${summary.totalBalancePlates || 0})
                  </td>
                </tr>
                <tr>
                  <td style="font-weight:600;color:#0F172A;">Overtime (OT) Headcount</td>
                  <td align="right" style="font-family:monospace;font-weight:700;color:#0052CC;">
                    ${summary.totalOvertimeCount || 0} Workers (2h: ${summary.totalTwoHourOT || 0}, 3h: ${summary.totalThreeHourOT || 0})
                  </td>
                </tr>
              </table>

              <div style="background:#EFF6FF;border:1px solid #BFDBFE;border-radius:10px;padding:12px 14px;font-size:12px;color:#1E3A8A;">
                <strong>Attached Files (${attachments.length}):</strong>
                ${attachments.length > 0 ? attachments.map((a) => a.filename).join(" &bull; ") : "Summary only (attachments disabled for this recipient)."}
              </div>
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;border-top:1px solid #E2E8F0;padding:12px 24px;text-align:center;font-size:11px;color:#94A3B8;">
              Generated digitally via Bajaj Canteen Operations OS 2.0 &bull; Akurdi Plant Facility
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`.trim();

  const text = `Bajaj Canteen ${isMonthly ? "Monthly" : "Daily"} Audit (${periodLabel}) — Checksheets: ${summary.fillupPercentage || 0}%, Tea: ${summary.totalDeliveredLiters || 0}L, Plates: ${summary.totalConsumedPlates || 0}, OT: ${summary.totalOvertimeCount || 0}.`;

  return sendEmail({ to, subject, html, text, attachments });
}
