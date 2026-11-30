/*
 * Shared form feedback for the intake and booking forms.
 *   FormFeedback.setError(field, message)  inline error under a field or group
 *   FormFeedback.clearAll(form)            remove all inline errors/alerts
 *   FormFeedback.setBusy(button, busy)     spinner + "Sending…", blocks double submits,
 *                                          shows a "server is waking up" hint if slow
 *   FormFeedback.showAlert(form, opts)     error/info banner above the submit button
 *   FormFeedback.showSuccess(host, opts)   confirmation panel in place of the form
 *   FormFeedback.postJSON(url, data)       fetch with a timeout; returns { ok, status, data }
 * Styles live in css/styles.css ("FORM FEEDBACK").
 */
(function () {
  const ICON_ALERT = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>';
  const ICON_CHECK = '<svg viewBox="0 0 52 52" aria-hidden="true"><circle class="form-success__circle" cx="26" cy="26" r="24"/><path class="form-success__tick" d="M15 27l7 7 15-15"/></svg>';

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function errorId(field) {
    if (!field.id) field.id = "field-" + Math.random().toString(36).slice(2, 8);
    return field.id + "-error";
  }

  // Inputs get the message right after them; groups (e.g. radio buttons,
  // marked data-field-group) get it at the end of the group.
  function setError(field, message) {
    const id = errorId(field);
    let el = document.getElementById(id);
    if (!el) {
      el = document.createElement("p");
      el.className = "field-error";
      el.id = id;
      if (field.matches("[data-field-group]")) field.append(el);
      else field.insertAdjacentElement("afterend", el);
    }
    el.innerHTML = ICON_ALERT + "<span>" + esc(message) + "</span>";
    field.setAttribute("aria-invalid", "true");
    const described = (field.getAttribute("aria-describedby") || "").split(" ").filter(Boolean);
    if (!described.includes(id)) field.setAttribute("aria-describedby", [...described, id].join(" "));
  }

  function clearError(field) {
    const id = field.id && field.id + "-error";
    const el = id && document.getElementById(id);
    if (el) el.remove();
    field.removeAttribute("aria-invalid");
    const described = (field.getAttribute("aria-describedby") || "").split(" ").filter((d) => d && d !== id);
    if (described.length) field.setAttribute("aria-describedby", described.join(" "));
    else field.removeAttribute("aria-describedby");
  }

  function clearAll(form) {
    form.querySelectorAll('[aria-invalid="true"]').forEach(clearError);
    clearAlert(form);
  }

  // Runs `validate()` on submit and, after the first attempt, live as the
  // user corrects fields. `validate` returns [{ field, message }].
  function bindValidation(form, validate) {
    let attempted = false;
    const run = () => {
      form.querySelectorAll('[aria-invalid="true"]').forEach(clearError);
      const errors = validate();
      errors.forEach((e) => setError(e.field, e.message));
      return errors;
    };
    const live = () => { if (attempted) run(); };
    form.addEventListener("input", live);
    form.addEventListener("change", live);
    return {
      check() {
        attempted = true;
        const errors = run();
        if (errors.length) {
          const first = errors[0].field;
          const focusable = first.matches("[data-field-group]") ? first.querySelector("input") : first;
          focusable.focus();
          first.scrollIntoView({ block: "center", behavior: "smooth" });
        }
        return errors.length === 0;
      },
      reset() { attempted = false; },
    };
  }

  function setBusy(button, busy, { label = "Sending…" } = {}) {
    const form = button.form || button.closest("form");
    if (busy) {
      button.dataset.idleHtml = button.innerHTML;
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      button.innerHTML = '<span class="btn__spinner" aria-hidden="true"></span><span>' + esc(label) + "</span>";
      // Render's free tier can take up to a minute to wake up.
      button._slowTimer = setTimeout(() => {
        showAlert(form, { type: "info", message: "Our server is waking up. This can take up to a minute, please keep this page open." });
      }, 6000);
    } else {
      clearTimeout(button._slowTimer);
      button.disabled = false;
      button.removeAttribute("aria-busy");
      if (button.dataset.idleHtml) button.innerHTML = button.dataset.idleHtml;
      const alert = form && form.querySelector(".form-alert--info");
      if (alert) alert.remove();
    }
  }

  function clearAlert(form) {
    form.querySelectorAll(".form-alert").forEach((el) => el.remove());
  }

  // Banner placed just above the form's submit button.
  function showAlert(form, { type = "error", title = "", message, actions = [] }) {
    clearAlert(form);
    const el = document.createElement("div");
    el.className = "form-alert form-alert--" + type;
    el.setAttribute("role", type === "error" ? "alert" : "status");
    el.innerHTML = ICON_ALERT + '<div class="form-alert__body">' +
      (title ? '<p class="form-alert__title">' + esc(title) + "</p>" : "") +
      '<p class="form-alert__text">' + esc(message) + "</p></div>";
    if (actions.length) {
      const row = document.createElement("div");
      row.className = "form-alert__actions";
      actions.forEach(({ label, onClick }) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "form-alert__action";
        b.textContent = label;
        b.addEventListener("click", onClick);
        row.append(b);
      });
      el.querySelector(".form-alert__body").append(row);
    }
    const submit = form.querySelector('[type="submit"]');
    const anchor = submit ? submit.closest("div") || submit : null;
    if (anchor && anchor.parentNode === form) form.insertBefore(el, anchor);
    else form.prepend(el);
    return el;
  }

  /*
   * Confirmation panel. Hides the form (kept in the page so it can be shown
   * again) and inserts the panel in its place.
   *   details: [[label, value], …]   action: { label, onClick }
   */
  function showSuccess(form, { title, message, details = [], action }) {
    const panel = document.createElement("div");
    panel.className = "form-success";
    panel.setAttribute("role", "status");
    panel.tabIndex = -1;
    panel.innerHTML =
      '<span class="form-success__icon">' + ICON_CHECK + "</span>" +
      '<h3 class="form-success__title">' + esc(title) + "</h3>" +
      '<p class="form-success__text">' + esc(message) + "</p>" +
      (details.length
        ? '<dl class="form-success__details">' + details.map(([k, v]) => "<div><dt>" + esc(k) + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl>"
        : "");
    if (action) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "btn btn--ghost form-success__action";
      b.textContent = action.label;
      b.addEventListener("click", () => {
        panel.remove();
        form.hidden = false;
        action.onClick && action.onClick();
      });
      panel.append(b);
    }
    form.hidden = true;
    form.insertAdjacentElement("afterend", panel);
    panel.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "center", behavior: "smooth" });
    return panel;
  }

  async function postJSON(url, data, { timeoutMs = 75000 } = {}) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    let body = null;
    try { body = await res.json(); } catch (e) { /* empty or non-JSON body */ }
    return { ok: res.ok, status: res.status, data: body };
  }

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE = /^(\+|0)[0-9]{10,}$/;

  window.FormFeedback = { setError, clearError, clearAll, bindValidation, setBusy, showAlert, clearAlert, showSuccess, postJSON, patterns: { EMAIL, PHONE } };
})();
