/**
 * Handles submission of the Pilot Request form on pilot-program.html
 * via the RESTful Table API (table: pilot_requests).
 */
document.addEventListener("DOMContentLoaded", function () {
  const form = document.getElementById("pilotForm");
  if (!form) return;

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting...";

    const payload = {
      full_name: document.getElementById("pilot-name").value,
      company: document.getElementById("pilot-company").value,
      email: document.getElementById("pilot-email").value,
      dataset_type: document.getElementById("pilot-dataset-type").value,
      timeline: document.getElementById("pilot-timeline").value,
      project_description: document.getElementById("pilot-desc").value,
      consent_service: document.getElementById("pilot-consent-service").checked,
      consent_marketing: document.getElementById("pilot-consent-marketing").checked,
      consent_notice: document.getElementById("pilot-consent-notice").checked,
      status: "New"
    };

    window.submitIncozentForm(
      "Pilot Requests",
      payload,
      function (reference) {
        form.style.display = "none";
        const confirmation = document.getElementById("pilot-success");
        confirmation.append("Reference: " + reference);
        confirmation.style.display = "block";
      },
      function () {
        alert("There was a problem submitting your request. Please try again or email us directly at chittatoshamohanta@incozent.in");
        submitBtn.disabled = false;
        submitBtn.textContent = "Submit Pilot Request";
      }
    );
  });
});
