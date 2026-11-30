// Home page intake form: validation, submission and confirmation.
// Uses the shared helpers in form-feedback.js.
(function () {
  const API_URL = "https://jopad-backend.onrender.com";
  const form = document.querySelector(".intake__form");
  if (!form) return;
  const submitButton = form.querySelector("button[type='submit']");
  const { EMAIL, PHONE } = FormFeedback.patterns;
  const field = (name) => form.elements[name];

  const validation = FormFeedback.bindValidation(form, () => {
    const errors = [];
    const email = field("email").value.trim();
    const number = field("number").value.replace(/\s+/g, "");
    const message = field("message").value.trim();
    if (!email) errors.push({ field: field("email"), message: "Please enter your email address." });
    else if (!EMAIL.test(email)) errors.push({ field: field("email"), message: "Please enter a valid email address, e.g. name@company.com." });
    if (!number) errors.push({ field: field("number"), message: "Please enter your WhatsApp number." });
    else if (!PHONE.test(number)) errors.push({ field: field("number"), message: "Use digits only, starting with 0 or + (at least 11 digits)." });
    if (!message) errors.push({ field: field("message"), message: "Please give a brief description of what you need help with." });
    return errors;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    FormFeedback.clearAlert(form);
    if (!validation.check()) return;

    const value = (name) => (field(name).value || "").trim();
    const data = {
      intakeName: value("name"),
      intakeEmail: value("email"),
      intakeNumber: value("number").replace(/\s+/g, ""),
      intakeCompany: value("company"),
      intakeSubject: value("subject"),
      intakeMessage: value("message"),
    };

    const done = () => {
      const firstName = data.intakeName.split(/\s+/)[0];
      FormFeedback.showSuccess(form, {
        title: firstName ? `Thank you, ${firstName}.` : "Thank you.",
        message: "Your inquiry has been received. We typically respond within 48 hours.",
        details: [["Reply to", data.intakeEmail], ["WhatsApp", data.intakeNumber]].concat(data.intakeSubject ? [["Subject", data.intakeSubject]] : []),
        action: { label: "Send another inquiry", onClick: () => { form.reset(); validation.reset(); } },
      });
    };

    // Honeypot: real visitors never fill this hidden field, so don't send.
    if (value("website")) { done(); return; }

    FormFeedback.setBusy(submitButton, true);
    try {
      const res = await FormFeedback.postJSON(`${API_URL}/api/intake/submit`, data);
      if (!res.ok) throw new Error((res.data && res.data.message) || "HTTP " + res.status);
      if (typeof gtag === "function") gtag("event", "contact_form_submit", { form_name: "jopad_intake_form" });
      FormFeedback.setBusy(submitButton, false);
      done();
    } catch (err) {
      FormFeedback.setBusy(submitButton, false);
      FormFeedback.showAlert(form, {
        title: "Your inquiry wasn't sent",
        message: "Please check your connection and try again. If it keeps happening, email us at info@jopadconsulting.com.",
        actions: [{ label: "Try again", onClick: () => form.requestSubmit() }],
      });
      console.error("Intake submission failed:", err);
    }
  });
})();
