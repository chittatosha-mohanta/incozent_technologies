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

  delete payload.status;
  const endpoint = "/api/submissions";
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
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

