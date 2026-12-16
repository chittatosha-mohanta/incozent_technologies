/**
 * Incozent Technologies — Unified Form Submission Handler
 * Sends form submissions to Google Sheets (Google Apps Script Webhook)
 * with graceful fallback to local preview tables.
 */
window.submitIncozentForm = async function (formType, payload, successCallback, errorCallback) {
  payload.form_type = formType;
  
  // Retrieve current DPDP cookie/consent state sitewide
  if (window.getDPDPConsentState && typeof window.getDPDPConsentState === "function") {
    payload.dpdp_banner_consent = window.getDPDPConsentState();
  }

  // Route to Sheet 1, Sheet 2, Sheet 3, or Sheet 4 as requested
  if (formType === "Participant Applications") {
    payload.sheet_name = "Sheet 2 - Participant Form";
  } else if (formType === "Pilot Requests") {
    payload.sheet_name = "Sheet 3 - Pilot Requests";
  } else if (formType === "Data Rights Requests") {
    payload.sheet_name = "Sheet 4 - Data Rights Requests";
  } else {
    payload.sheet_name = "Sheet 1 - Client Requirements";
  }
  payload.submitted_at = new Date().toLocaleString();
  payload.consent_timestamp = new Date().toISOString();

  const localPreview = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  const endpoint = localPreview ? "/api/submissions" : window.companyConfig.googleSheetWebhookUrl;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error("Submission failed");
    const receipt = await response.json();
    if (receipt?.status !== "success" || typeof receipt.reference !== "string" || !receipt.reference.trim()) {
      throw new Error("Missing save confirmation");
    }
    if (typeof successCallback === "function") successCallback(receipt.reference);
  } catch (err) {
    console.error("Form submission error:", err);
    if (typeof errorCallback === "function") {
      errorCallback(err);
    } else {
      alert("There was an issue submitting your request. Please try again or email chittatoshamohanta@incozent.in directly.");
    }
  }
};

