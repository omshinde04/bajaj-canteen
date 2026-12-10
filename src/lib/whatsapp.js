import {
  getOperationalAuditData,
  generateExcelBuffer,
  generateExcelWorkbookBuffer,
  generatePdfBuffer,
} from "@/lib/report-generator";
import { getISTDateStr } from "@/lib/ist-date";

/**
 * META WHATSAPP BUSINESS CLOUD API INTEGRATION UTILITY (OPTION A)
 * Official Graph API v21.0 implementation for automated canteen audit dispatch.
 */

/**
 * Standardize phone number into E.164 international format without '+' sign.
 * E.g., "+91 98220 12345" -> "919822012345"
 *       "9822012345"      -> "919822012345"
 *       "09822012345"     -> "919822012345"
 */
export function cleanPhoneNumber(phone) {
  if (!phone) return "";
  let digits = String(phone).replace(/\D/g, "");

  // If 11 digits starting with 0 (Indian local trunk prefix), replace leading 0 with 91
  if (digits.length === 11 && digits.startsWith("0")) {
    digits = "91" + digits.slice(1);
  }

  // If standard 10-digit Indian mobile number, prepend India country code 91
  if (digits.length === 10) {
    digits = "91" + digits;
  }

  return digits;
}

/**
 * Dispatch an approved Message Template via Meta WhatsApp Cloud API.
 * 
 * @param {Object} options
 * @param {string} options.to - Recipient phone number (e.g. "+91 98220 12345")
 * @param {string} options.templateName - Approved template name (e.g. "canteen_daily_report_v1")
 * @param {string} [options.languageCode="en"] - Language code (e.g. "en", "en_US", "mr", "hi")
 * @param {Array<string|number>} [options.bodyParameters=[]] - Dynamic template body variables ({{1}}, {{2}}...)
 * @param {string} [options.documentUrl] - Optional public HTTPS URL for attached PDF
 * @param {string} [options.documentFilename] - Optional filename for attached document
 */
export async function sendWhatsAppTemplate({
  to,
  templateName = "canteen_daily_report_v1",
  languageCode = "en_US",
  bodyParameters = [],
  documentUrl = null,
  documentFilename = "Bajaj_Canteen_Report.pdf",
}) {
  const formattedPhone = cleanPhoneNumber(to);
  if (!formattedPhone || formattedPhone.length < 10) {
    return {
      success: false,
      error: `Invalid phone number format: "${to}". Must contain at least 10 digits.`,
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";

  // Build the official Meta Cloud API components structure
  const components = [];

  // 1. Header component (if document PDF is provided)
  if (documentUrl) {
    components.push({
      type: "header",
      parameters: [
        {
          type: "document",
          document: {
            link: documentUrl,
            filename: documentFilename || "Bajaj_Canteen_Audit_Report.pdf",
          },
        },
      ],
    });
  }

  // 2. Body component (for positional variables {{1}}, {{2}}...)
  if (bodyParameters && bodyParameters.length > 0) {
    components.push({
      type: "body",
      parameters: bodyParameters.map((val) => ({
        type: "text",
        text: String(val != null ? val : ""),
      })),
    });
  }

  // For hello_world, Meta requires en_US language code and no parameters
  const effectiveLanguage = templateName === "hello_world" ? "en_US" : languageCode;
  const effectiveComponents = templateName === "hello_world" ? [] : components;

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: formattedPhone,
    type: "template",
    template: {
      name: templateName,
      language: {
        code: effectiveLanguage,
      },
      ...(effectiveComponents.length > 0 ? { components: effectiveComponents } : {}),
    },
  };

  // If live credentials are provided in .env.local, make actual HTTP request to Meta Graph API
  if (token && phoneId) {
    try {
      const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      // If custom template is not yet registered in Meta Manager, gracefully fallback to pre-approved 'hello_world' in dev
      if (!res.ok && data.error && (data.error.code === 132001 || String(data.error.message).toLowerCase().includes("template"))) {
        console.warn(`Template "${templateName}" not yet approved in Meta WABA. Retrying with pre-approved "hello_world"...`);
        const fallbackRes = await fetch(endpoint, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: formattedPhone,
            type: "template",
            template: {
              name: "hello_world",
              language: { code: "en_US" },
            },
          }),
        });
        const fallbackData = await fallbackRes.json();
        if (fallbackRes.ok && fallbackData.messages?.[0]?.id) {
          return {
            success: true,
            messageId: fallbackData.messages[0].id,
            recipientId: formattedPhone,
            fallbackUsed: true,
            notice: `Delivered via pre-approved 'hello_world' template while '${templateName}' is pending creation in Meta WhatsApp Manager.`,
            payload,
          };
        }
      }

      if (!res.ok || data.error) {
        console.error("Meta WhatsApp Cloud API Error:", data.error || data);
        let errorMsg = data.error?.message || "Failed to dispatch WhatsApp message via Meta Cloud API";
        if (data.error?.code === 190) {
          errorMsg = "Meta WhatsApp Access Token has expired. Please generate a fresh access token in Meta Developer Portal (Step 1. Try it out > Generate token) and update WHATSAPP_ACCESS_TOKEN in .env.local.";
        }
        return {
          success: false,
          error: errorMsg,
          details: data.error,
          payload,
          simulated: false,
        };
      }

      const messageId = data.messages?.[0]?.id || null;
      return {
        success: true,
        messageId,
        recipientId: data.contacts?.[0]?.wa_id || formattedPhone,
        simulated: false,
        payload,
      };
    } catch (err) {
      console.error("Meta WhatsApp Fetch Network Error:", err);
      return {
        success: false,
        error: err.message || "Network error connecting to Meta WhatsApp Cloud API",
        simulated: false,
      };
    }
  }

  // Fallback Simulation Mode (when live tokens are not yet added to .env.local)
  const mockMessageId = `sim_wamid_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  console.log(`[WHATSAPP SIMULATION MODE] Message to ${formattedPhone} processed with payload:`, payload);

  return {
    success: true,
    simulated: true,
    messageId: mockMessageId,
    recipientPhone: formattedPhone,
    notice: "Live Meta credentials not configured. Simulation logged successfully. Add WHATSAPP_ACCESS_TOKEN and WHATSAPP_PHONE_NUMBER_ID to .env.local to activate real dispatch.",
    payload,
  };
}

/**
 * Upload a binary document buffer (PDF, Excel, CSV) to Meta WhatsApp Media API.
 * Returns media ID on success.
 */
export async function uploadWhatsAppMedia({ fileBuffer, mimeType, filename = "document.pdf" }) {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";

  if (!token || !phoneId) {
    return {
      success: true,
      simulated: true,
      mediaId: `sim_media_${Date.now()}`,
    };
  }

  try {
    const formData = new FormData();
    const blob = new Blob([fileBuffer], { type: mimeType });
    formData.append("file", blob, filename);
    formData.append("type", mimeType);
    formData.append("messaging_product", "whatsapp");

    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneId}/media`;
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: formData,
    });

    const data = await res.json();
    if (!res.ok || !data.id) {
      console.warn("Meta Media Upload Notice:", data.error || data);
      let errorMsg = data.error?.message || "Failed to upload document to Meta Media API";
      if (data.error?.code === 190) {
        errorMsg = "Meta WhatsApp Access Token has expired. Please refresh WHATSAPP_ACCESS_TOKEN in .env.local.";
      }
      return {
        success: false,
        error: errorMsg,
      };
    }

    return {
      success: true,
      mediaId: data.id,
    };
  } catch (err) {
    console.error("Meta Media Upload Network Error:", err);
    return {
      success: false,
      error: err.message || "Network error uploading document to WhatsApp",
    };
  }
}

/**
 * Dispatch an official document (PDF, Excel, CSV) to a WhatsApp recipient.
 */
export async function sendWhatsAppDocument({
  to,
  mediaId = null,
  documentUrl = null,
  filename = "Bajaj_Canteen_Report.pdf",
  caption = "",
}) {
  const formattedPhone = cleanPhoneNumber(to);
  if (!formattedPhone || formattedPhone.length < 10) {
    return {
      success: false,
      error: `Invalid phone number format: "${to}". Must contain at least 10 digits.`,
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";

  const docPayload = {};
  if (mediaId) {
    docPayload.id = mediaId;
  } else if (documentUrl) {
    docPayload.link = documentUrl;
  } else {
    return {
      success: false,
      error: "Must provide either mediaId or documentUrl to send WhatsApp document.",
    };
  }

  if (filename) docPayload.filename = filename;
  if (caption) docPayload.caption = caption;

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: formattedPhone,
    type: "document",
    document: docPayload,
  };

  if (token && phoneId) {
    try {
      const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`;
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.error) {
        console.warn("WhatsApp Document Dispatch Warning:", data.error || data);
        let errorMsg = data.error?.message || "Failed to send WhatsApp document";
        if (data.error?.code === 190) {
          errorMsg = "Meta WhatsApp Access Token has expired. Please refresh WHATSAPP_ACCESS_TOKEN in .env.local.";
        }
        return {
          success: false,
          error: errorMsg,
          details: data.error,
        };
      }

      return {
        success: true,
        messageId: data.messages?.[0]?.id,
        recipientId: formattedPhone,
        filename,
      };
    } catch (err) {
      console.error("WhatsApp Document Dispatch Fetch Error:", err);
      return { success: false, error: err.message };
    }
  }

  // Simulation mode
  return {
    success: true,
    simulated: true,
    messageId: `sim_doc_${Date.now()}`,
    filename,
  };
}

/**
 * Build positional {{1}}..{{7}} body parameters matching the approved Meta template schema.
 */
function buildReportTemplateParameters(templateName, { recipientName, date, summary }) {
  const wasteVal = summary.totalWasteLiters || 0;
  const wastageParam =
    templateName === "canteen_daily_report_v1"
      ? `${wasteVal}` // template renders "(Wastage: {{5}}L)"
      : `${wasteVal}L (${summary.teaWastageRate || 0}%)`;

  return [
    recipientName,
    date,
    `${summary.fillupPercentage || 0}%`,
    summary.totalDeliveredLiters || 0,
    wastageParam,
    summary.totalConsumedPlates || 0,
    summary.totalOvertimeCount || 0,
  ];
}

/**
 * Dispatch full verified operational report to WhatsApp.
 * Defaults to an approved Meta Utility template first because Meta Cloud API
 * returns 200 OK synchronously for free-form text outside the 24h window and
 * drops delivery silently via webhook (error 131047).
 */
export async function sendWhatsAppReportMessage({
  to,
  summary = {},
  recipientName = "Operations Manager",
  dateStr = "",
  templateName = "daily_facility_report_v1",
  includePdf = true,
  includeExcel = true,
  reportData = null,
}) {
  const formattedPhone = cleanPhoneNumber(to);
  if (!formattedPhone || formattedPhone.length < 10) {
    return {
      success: false,
      error: `Invalid phone number format: "${to}". Must contain at least 10 digits.`,
    };
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const apiVersion = process.env.WHATSAPP_API_VERSION?.trim() || "v21.0";
  const date = dateStr || getISTDateStr();
  const hostUrl = (
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.NEXTAUTH_URL ||
    process.env.APP_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "") ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "") ||
    "http://localhost:3000"
  ).replace(/\/+$/, "");

  let auditData = reportData;
  if (!auditData) {
    try {
      auditData = await getOperationalAuditData(date);
    } catch (dataErr) {
      console.warn("Could not retrieve audit data for report dispatch:", dataErr?.message);
    }
  }

  const effectiveSummary = auditData?.summary || summary;
  const defectRecords = auditData?.defectRecords || [];
  const biscuitRows =
    auditData?.stockProductSummary?.length > 0
      ? auditData.stockProductSummary
      : auditData?.stockAuditLogs || [];
  const photoEvidence = auditData?.photoEvidence || [];

  const fullReportLines = [
    `🏭 *SAVORA CANTEEN — BAJAJ AUTO PLANT II*`,
    `📋 *${auditData?.periodType === "MONTHLY" ? "Monthly Consolidated" : "Daily"} Audit Report*`,
    `📅 *Period:* ${date}`,
    ``,
    `Hello *${recipientName}*, here is today's verified operational ledger:`,
    ``,
    `✅ *OPERATIONAL KPI SUMMARY:*`,
    `• 📋 *Checksheets SLA:* ${effectiveSummary.fillupPercentage || 0}% (${effectiveSummary.filledChecksheets || 0}/${effectiveSummary.totalChecksheets || 0} Executed)`,
    `• ⚠️ *Defects Flagged:* ${effectiveSummary.totalDefectsCount || 0} (${(effectiveSummary.totalDefectsCount || 0) > 0 ? "Corrective Action Required" : "Zero Defects"})`,
    `• ☕ *Tea Dispatched:* ${effectiveSummary.totalDeliveredLiters || 0} Liters`,
    `• ☕ *Net Tea Consumed:* ${effectiveSummary.totalConsumedLiters || 0} Liters`,
    `• ⚠️ *Tea Wastage:* ${effectiveSummary.totalWasteLiters || 0} Liters (${effectiveSummary.teaWastageRate || 0}%)`,
    `• 🍽️ *Meal Service Plates:* ${effectiveSummary.totalConsumedPlates || 0} Consumed (Balance: ${effectiveSummary.totalBalancePlates || 0})`,
    `• 🍪 *Biscuit Pantry:* ${effectiveSummary.totalStockConsumed || 0} Pkts Used (Open: ${effectiveSummary.totalStockOpening || 0} | Added: +${effectiveSummary.totalStockAdded || 0} | Close: ${effectiveSummary.totalStockClosing || 0})`,
    `• ⏱️ *Factory Overtime:* ${effectiveSummary.totalOvertimeCount || 0} Workers (Meal Allocated)`,
    `• 🗑️ *Garbage & Waste:* ${effectiveSummary.totalGarbageWasteKg || 0} kg (Food: ${effectiveSummary.totalFoodWasteKg || 0}kg | Dry: ${effectiveSummary.totalDryWasteKg || 0}kg | Wet: ${effectiveSummary.totalWetWasteKg || 0}kg)`,
    `• 📸 *Live Photo Evidence:* ${photoEvidence.length} Photo(s) Captured`,
    ``,
  ];

  if (biscuitRows.length > 0) {
    fullReportLines.push(`🍪 *BISCUIT STOCK BREAKDOWN (PACKETS):*`);
    biscuitRows.forEach((b) => {
      fullReportLines.push(
        `• *${b.productName || b.productId}:* Used ${b.totalConsumption || 0} pkts (Open: ${b.openingStock || 0}, +${b.newAddedStock || 0}) → Close: ${b.closingStock || 0} pkts`
      );
    });
    fullReportLines.push(``);
  }

  if (defectRecords.length > 0) {
    fullReportLines.push(`🚨 *QUALITY DEFECT REGISTER (${effectiveSummary.totalDefectsCount || defectRecords.length} Issues):*`);
    defectRecords.forEach((rec) => {
      fullReportLines.push(`• *${rec.checksheetCode}* - ${rec.checksheetTitle}`);
      fullReportLines.push(`  📍 Dept: ${rec.departmentName} (${rec.shiftName}) | Op: ${rec.operatorName}`);
      rec.failedItems.forEach((f) => {
        fullReportLines.push(`  ⚠️ *Defect:* ${f.label} [${f.value}]`);
        if (f.remarks) {
          fullReportLines.push(`  💬 *Remark:* "${f.remarks}"`);
        }
      });
      fullReportLines.push(`  🔧 *Action:* Floor remediation required`);
    });
    fullReportLines.push(``);
  } else {
    fullReportLines.push(`✅ *QUALITY STATUS:* Zero Defects (100% Compliant across all executed checksheets)`);
    fullReportLines.push(``);
  }

  if (photoEvidence.length > 0) {
    fullReportLines.push(`📸 *OPERATOR PHOTO PROOFS (${photoEvidence.length}):*`);
    photoEvidence.slice(0, 8).forEach((p) => {
      fullReportLines.push(`• *[${p.module} - ${p.stage}]* ${p.reference}: ${p.url}`);
    });
    if (photoEvidence.length > 8) {
      fullReportLines.push(`• _+ ${photoEvidence.length - 8} more photo(s) inside attached PDF & Excel._`);
    }
    fullReportLines.push(``);
  }

  fullReportLines.push(
    `📥 *OFFICIAL REPORT ATTACHMENTS & DOWNLOADS:*`,
    `• 📄 Audit PDF: ${hostUrl}/api/reports/export?${auditData?.periodType === "MONTHLY" ? `type=monthly&month=${date}` : `date=${date}`}&format=pdf`,
    `• 📊 Excel Workbook (.xlsx): ${hostUrl}/api/reports/export?${auditData?.periodType === "MONTHLY" ? `type=monthly&month=${date}` : `date=${date}`}&format=excel`,
    ``,
    `🔒 *3-TIER GOVERNANCE SIGN-OFF:*`,
    `• Prepared By: Floor Operations In-charge`,
    `• Verified By: HACCP Quality Officer`,
    `• Authorized By: Bajaj Auto Plant II Admin`,
    ``,
    `_Generated automatically for Bajaj Plant II Canteen Operations_`
  );

  const fullReportText = fullReportLines.join("\n");

  if (token && phoneId) {
    try {
      const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`;
      let primaryResult = { success: false, messageId: null };

      // Default to approved Utility template delivery: free-form type:"text" returns HTTP 200 OK
      // synchronously even when the 24h customer-service window is closed, and is silently dropped
      // asynchronously by Meta (error 131047). Allow opting into free-form text only when
      // explicitly set (WHATSAPP_USE_TEMPLATE=false).
      const preferFreeformText = process.env.WHATSAPP_USE_TEMPLATE === "false";
      const resolvedTemplate =
        process.env.WHATSAPP_REPORT_TEMPLATE?.trim() || templateName || "daily_facility_report_v1";

      if (preferFreeformText) {
        try {
          const textRes = await fetch(endpoint, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${token}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              messaging_product: "whatsapp",
              recipient_type: "individual",
              to: formattedPhone,
              type: "text",
              text: { body: fullReportText },
            }),
          });
          const textData = await textRes.json();
          if (textRes.ok && textData.messages?.[0]?.id) {
            primaryResult = {
              success: true,
              messageId: textData.messages[0].id,
              recipientId: textData.contacts?.[0]?.wa_id || formattedPhone,
              simulated: false,
            };
          } else if (textData.error?.code === 190) {
            return {
              success: false,
              error:
                "Meta WhatsApp Access Token has expired. Please refresh WHATSAPP_ACCESS_TOKEN in your environment settings.",
              details: textData.error,
              simulated: false,
            };
          }
        } catch (err) {
          console.warn("Outbound rich text dispatch fallback notice:", err?.message);
        }
      }

      if (!primaryResult.success) {
        primaryResult = await sendWhatsAppTemplate({
          to: formattedPhone,
          templateName: resolvedTemplate,
          languageCode: "en_US",
          bodyParameters: buildReportTemplateParameters(resolvedTemplate, {
            recipientName,
            date,
            summary: effectiveSummary,
          }),
        });
      }

      // Dispatch PDF & Excel Attachments if requested
      const attachments = [];
      const periodTag = auditData?.periodType === "MONTHLY" ? "Monthly" : "Daily";

      // Send PDF Document
      if (includePdf && auditData) {
        try {
          const pdfBuffer = await generatePdfBuffer(auditData);
          const pdfUpload = await uploadWhatsAppMedia({
            fileBuffer: pdfBuffer,
            mimeType: "application/pdf",
            filename: `Savora_Plant_II_${periodTag}_Audit_${date}.pdf`,
          });

          if (pdfUpload.success && pdfUpload.mediaId) {
            const pdfDocResult = await sendWhatsAppDocument({
              to: formattedPhone,
              mediaId: pdfUpload.mediaId,
              filename: `Savora_Plant_II_${periodTag}_Audit_${date}.pdf`,
              caption: `📊 Savora Canteen (Bajaj Auto Plant II) ${periodTag} Audit PDF - ${date}`,
            });
            attachments.push({ type: "PDF", ...pdfDocResult });
          }
        } catch (pdfErr) {
          console.warn("PDF generation/dispatch warning:", pdfErr?.message);
        }
      }

      // Send Genuine Microsoft Excel (.xlsx) Document
      if (includeExcel && auditData) {
        try {
          const excelBuffer = await generateExcelWorkbookBuffer(auditData);
          const excelUpload = await uploadWhatsAppMedia({
            fileBuffer: excelBuffer,
            mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            filename: `Savora_Plant_II_${periodTag}_Ledger_${date}.xlsx`,
          });

          if (excelUpload.success && excelUpload.mediaId) {
            const excelDocResult = await sendWhatsAppDocument({
              to: formattedPhone,
              mediaId: excelUpload.mediaId,
              filename: `Savora_Plant_II_${periodTag}_Ledger_${date}.xlsx`,
              caption: `📊 Savora Canteen (Bajaj Auto Plant II) ${periodTag} Excel Ledger (.xlsx) - ${date}`,
            });
            attachments.push({ type: "EXCEL", ...excelDocResult });
          }
        } catch (excelErr) {
          console.warn("Excel generation/dispatch warning:", excelErr?.message);
        }
      }

      return {
        ...primaryResult,
        reportText: fullReportText,
        attachments,
      };
    } catch (err) {
      console.error("WhatsApp Report Dispatch Error:", err);
      return { success: false, error: err.message };
    }
  }

  // Simulation mode
  return {
    success: true,
    simulated: true,
    messageId: `sim_report_${Date.now()}`,
    reportText: fullReportText,
    attachments: [
      ...(includePdf ? [{ type: "PDF", filename: `Bajaj_Canteen_Audit_${date}.pdf`, simulated: true }] : []),
      ...(includeExcel ? [{ type: "EXCEL", filename: `Bajaj_Canteen_Ledger_${date}.xlsx`, simulated: true }] : []),
    ],
  };
}

/**
 * Format daily operational summary values for Meta template body parameters.
 */
export function formatDailyReportParameters(summary = {}, recipientName = "Manager", dateStr = "") {
  return [
    recipientName || "Operations Manager",                                  // {{1}} Recipient Name
    dateStr || getISTDateStr(),                      // {{2}} Date
    `${summary.fillupPercentage || 0}%`,                                    // {{3}} Checksheets SLA
    `${summary.totalDeliveredLiters || 0}L`,                                // {{4}} Tea Delivered
    `${summary.totalConsumedLiters || 0}L`,                                 // {{5}} Tea Consumed
    `${summary.totalWasteLiters || 0}L (${summary.teaWastageRate || 0}%)`,  // {{6}} Tea Wastage
    summary.totalConsumedPlates || 0,                                       // {{7}} Meal Plates Consumed
    summary.totalBalancePlates || 0,                                        // {{8}} Leftover Balance
    `${summary.totalOvertimeCount || 0} Workers`,                           // {{9}} Total Overtime
  ];
}

/**
 * Format critical defect parameters for instant push notification template.
 */
export function formatDefectAlertParameters({
  recipientName = "Supervisor",
  checksheetCode = "",
  checksheetTitle = "",
  parameterName = "",
  defectObservation = "",
  loggedBy = "",
  timeStr = "",
}) {
  return [
    recipientName,                                        // {{1}} Supervisor Name
    checksheetCode ? `${checksheetCode} - ${checksheetTitle}` : checksheetTitle, // {{2}} Checksheet
    parameterName || "General Inspection Point",          // {{3}} Parameter
    defectObservation || "Non-conformance flagged",       // {{4}} Observation
    loggedBy || "Floor Operator",                         // {{5}} Logged By
    timeStr || new Date().toLocaleTimeString("en-IN"),    // {{6}} Timestamp
  ];
}
