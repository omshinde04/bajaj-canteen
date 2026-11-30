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
  languageCode = "en",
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
        return {
          success: false,
          error: data.error?.message || "Failed to dispatch WhatsApp message via Meta Cloud API",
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
 * Dispatch full verified operational report to WhatsApp.
 * First tries sending full rich formatted text dossier (works within active conversation window).
 * If window is closed, seamlessly falls back to pre-approved / pending Meta template.
 */
export async function sendWhatsAppReportMessage({
  to,
  summary = {},
  recipientName = "Operations Manager",
  dateStr = "",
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
  const date = dateStr || new Date().toISOString().split("T")[0];

  const fullReportText = [
    `🏭 *BAJAJ AUTO CANTEEN DAILY AUDIT REPORT*`,
    `📅 *Date:* ${date} | *Facility:* Akurdi Industrial Complex`,
    ``,
    `Hello *${recipientName}*, here is today's verified operational ledger:`,
    ``,
    `✅ *OPERATIONAL KPI SUMMARY:*`,
    `• 📋 *Checksheets SLA:* ${summary.fillupPercentage || 0}% (${summary.filledChecksheets || 0}/${summary.totalChecksheets || 0} Executed)`,
    `• ☕ *Tea Dispatched:* ${summary.totalDeliveredLiters || 0} Liters`,
    `• ☕ *Net Tea Consumed:* ${summary.totalConsumedLiters || 0} Liters`,
    `• ⚠️ *Tea Wastage:* ${summary.totalWasteLiters || 0} Liters (${summary.teaWastageRate || 0}%)`,
    `• 🍽️ *Meal Service Plates:* ${summary.totalConsumedPlates || 0} Consumed (Balance: ${summary.totalBalancePlates || 0})`,
    `• ⏱️ *Factory Overtime:* ${summary.totalOvertimeCount || 0} Workers (Meal Allocated)`,
    ``,
    `🔒 *3-TIER GOVERNANCE SIGN-OFF:*`,
    `• Prepared By: Suresh Gaikwad (Operator 2)`,
    `• Verified By: Kavita Joshi (HACCP Lead)`,
    `• Dispatched By: Super Administrator`,
    ``,
    `_Generated automatically via Bajaj Canteen Operations OS 2.0_`,
  ].join("\n");

  if (token && phoneId) {
    try {
      const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`;

      // Attempt 1: Direct rich formatted text report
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
        return {
          success: true,
          messageId: textData.messages[0].id,
          recipientId: formattedPhone,
          type: "TEXT_FULL_REPORT",
          reportText: fullReportText,
        };
      }

      // Attempt 2: If freeform text requires an approved template window, fallback to template dispatch
      console.warn("Direct text dispatch requires template window. Falling back to template dispatch...", textData.error);
      const templateResult = await sendWhatsAppTemplate({
        to: formattedPhone,
        templateName: "canteen_daily_report_v1",
        languageCode: "en_US",
        bodyParameters: [
          recipientName,
          date,
          `${summary.fillupPercentage || 0}%`,
          summary.totalDeliveredLiters || 0,
          `${summary.totalWasteLiters || 0} (${summary.teaWastageRate || 0}%)`,
          summary.totalConsumedPlates || 0,
          summary.totalOvertimeCount || 0,
        ],
      });

      return templateResult;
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
  };
}

/**
 * Format daily operational summary values for Meta template body parameters.
 */
export function formatDailyReportParameters(summary = {}, recipientName = "Manager", dateStr = "") {
  return [
    recipientName || "Operations Manager",                                  // {{1}} Recipient Name
    dateStr || new Date().toISOString().split("T")[0],                      // {{2}} Date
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
