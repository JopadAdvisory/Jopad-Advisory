/*
 * Renders the Solutions page sections from frontend/data/solutions.js.
 * solutions.html contains markers that the build replaces:
 *   <!-- @render solutions-directory -->   <!-- @render solutions-categories -->
 *   <!-- @render solutions-timeline -->    <!-- @render solutions-why -->
 *   <!-- @render solutions-faq -->         <!-- @render solutions-count -->
 *   <!-- @render solutions-developed -->
 */
const path = require("path");

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const pad = (n) => String(n).padStart(2, "0");

const ICONS = {
  landmark: '<line x1="3" y1="22" x2="21" y2="22"/><line x1="6" y1="18" x2="6" y2="11"/><line x1="10" y1="18" x2="10" y2="11"/><line x1="14" y1="18" x2="14" y2="11"/><line x1="18" y1="18" x2="18" y2="11"/><polygon points="12 2 20 7 4 7"/>',
  scale: '<path d="m16 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="m2 16 3-8 3 8c-.87.65-1.92 1-3 1s-2.13-.35-3-1Z"/><path d="M7 21h10"/><path d="M12 3v18"/><path d="M3 7h2c2 0 5-1 7-2 2 1 5 2 7 2h2"/>',
  building: '<rect width="16" height="20" x="4" y="2" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01"/><path d="M16 6h.01"/><path d="M12 6h.01"/><path d="M12 10h.01"/><path d="M12 14h.01"/><path d="M16 10h.01"/><path d="M16 14h.01"/><path d="M8 10h.01"/><path d="M8 14h.01"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  gavel: '<path d="m14.5 12.5-8 8a2.119 2.119 0 1 1-3-3l8-8"/><path d="m16 16 6-6"/><path d="m8 8 6-6"/><path d="m9 7 8 8"/><path d="m21 11-8-8"/>',
  fileSearch: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><circle cx="11.5" cy="14.5" r="2.5"/><line x1="13.3" y1="16.3" x2="15" y2="18"/>',
};

function icon(name) {
  if (!ICONS[name]) throw new Error(`Unknown industry icon "${name}" in data/solutions.js (use: ${Object.keys(ICONS).join(", ")})`);
  return '<svg class="solutions-page__inv-industry-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + "</svg>";
}

const isDeveloped = (s) => s.status === "available" && s.detail;

function directory(data) {
  return data.solutions.map((s, i) =>
    '<li class="solutions-page__directory-item ">' +
      '<a class="solutions-page__directory-link" href="#' + esc(s.slug) + '">' +
        '<span class="solutions-page__directory-index">' + pad(i + 1) + "</span>" +
        "<span>" +
          '<span class="solutions-page__directory-titleline">' +
            '<span class="solutions-page__directory-title">' + esc(s.title) + "</span>" +
            (isDeveloped(s) ? "" : '<span class="solutions-page__badge">Expanding</span>') +
          "</span>" +
          '<span class="solutions-page__directory-summary">' + esc(s.summary) + "</span>" +
        "</span>" +
        '<span class="solutions-page__directory-arrow" aria-hidden="true">↗</span>' +
      "</a>" +
    "</li>").join("\n");
}

function placeholderCategory(s, i) {
  return '<section id="' + esc(s.slug) + '" class="solutions-page__category ">' +
    '<div class="solutions-page__container solutions-page__section-inner container">' +
      '<div class="solutions-page__cat-grid">' +
        '<div class="solutions-page__cat-head">' +
          '<div class="solutions-page__eyebrow"><span class="solutions-page__eyebrow-index">' + pad(i + 1) + '</span><span class="solutions-page__eyebrow-rule"></span><span>Practice Area</span></div>' +
          '<h2 class="solutions-page__cat-title">' + esc(s.title) + "</h2>" +
        "</div>" +
        '<div class="solutions-page__cat-body">' +
          '<p class="solutions-page__cat-summary">' + esc(s.summary) + "</p>" +
          '<div class="solutions-page__placeholder">' +
            '<div class="solutions-page__placeholder-label">In Development</div>' +
            '<p class="solutions-page__placeholder-title">Detailed service offerings for this practice area are currently being expanded.</p>' +
            '<p class="solutions-page__placeholder-text">Engagements are already available on request. For scoping conversations, structured proposals, or bespoke advisory, contact the firm directly.</p>' +
            '<a href="/#contact" class="solutions-page__placeholder-link">Request a scoping discussion <span aria-hidden="true">→</span></a>' +
          "</div>" +
        "</div>" +
      "</div>" +
    "</div>" +
  "</section>";
}

const listItems = (items, cls) => items.map((t) =>
  '<li class="solutions-page__service-list-item' + (cls || "") + '"><span class="solutions-page__service-list-item-rule"></span><span>' + esc(t) + "</span></li>").join("");

function serviceCard(svc, i, total) {
  return '<article class="solutions-page__service">' +
    '<div class="solutions-page__service-head">' +
      "<div>" +
        '<div class="solutions-page__service-number">Service ' + pad(i + 1) + "</div>" +
        '<h3 class="solutions-page__service-title">' + esc(svc.title) + "</h3>" +
      "</div>" +
      '<span class="solutions-page__service-index">' + pad(i + 1) + " / " + pad(total) + "</span>" +
    "</div>" +
    '<div class="solutions-page__service-body">' +
      "<div>" +
        '<div class="solutions-page__service-label">Purpose</div>' +
        '<p class="solutions-page__service-para">' + esc(svc.purpose) + "</p>" +
        '<div class="solutions-page__service-label">Overview</div>' +
        '<p class="solutions-page__service-para solutions-page__service-para--muted">' + esc(svc.overview) + "</p>" +
        '<div class="solutions-page__service-label">Who needs this service</div>' +
        '<ul class="solutions-page__service-list">' + listItems(svc.who) + "</ul>" +
      "</div>" +
      "<div>" +
        '<div class="solutions-page__service-label">Our process</div>' +
        '<ol class="solutions-page__service-process">' + svc.process.map((step, k) =>
          '<li class="solutions-page__service-process-item"><span class="solutions-page__service-process-num">' + pad(k + 1) + '</span><span class="solutions-page__service-process-text">' + esc(step) + "</span></li>").join("") + "</ol>" +
        '<div class="solutions-page__service-label deliverables">Deliverables</div>' +
        '<ul class="solutions-page__service-list solutions-page__service-list--ink">' + listItems(svc.deliverables) + "</ul>" +
        '<a href="/#contact" class="solutions-page__service-cta">Request this service <span aria-hidden="true">→</span></a>' +
      "</div>" +
    "</div>" +
  "</article>";
}

function developedCategory(s, i) {
  const d = s.detail;
  const invItems = (items, ink) => items.map((t) =>
    '<li class="solutions-page__inv-item' + (ink ? " solutions-page__inv-item--ink" : "") + '"><span class="solutions-page__inv-item-rule"></span><span class="solutions-page__inv-item-text">' + esc(t) + "</span></li>").join("");
  return '<section id="' + esc(s.slug) + '" class="solutions-page__category">' +
    '<div class="solutions-page__container solutions-page__section-inner container">' +
      '<div class="solutions-page__inv-header">' +
        '<div class="solutions-page__inv-header-left">' +
          '<div class="solutions-page__eyebrow"><span class="solutions-page__eyebrow-index">' + pad(i + 1) + '</span><span class="solutions-page__eyebrow-rule"></span><span>Practice Area — Fully Developed</span></div>' +
          '<h2 class="solutions-page__heading">' + esc(s.title) + "</h2>" +
        "</div>" +
        '<div class="solutions-page__inv-header-right">' +
          '<p class="solutions-page__inv-lead">' + esc(d.lead) + "</p>" +
          '<p class="solutions-page__inv-sub">' + esc(d.sub) + "</p>" +
        "</div>" +
      "</div>" +
      '<div class="solutions-page__inv-split">' +
        "<div>" +
          '<div class="solutions-page__eyebrow"><span class="solutions-page__eyebrow-accent">Problems this solution solves</span></div>' +
          '<ul class="solutions-page__inv-list">' + invItems(d.problems) + "</ul>" +
        "</div>" +
        "<div>" +
          '<div class="solutions-page__eyebrow"><span class="solutions-page__eyebrow-accent">Designed for</span></div>' +
          '<ul class="solutions-page__inv-list">' + invItems(d.audiences, true) + "</ul>" +
        "</div>" +
      "</div>" +
      '<div class="solutions-page__inv-industries">' +
        '<div class="solutions-page__eyebrow"><span>Industries served</span></div>' +
        '<div class="solutions-page__inv-industries-grid">' + d.industries.map((ind) =>
          '<div class="solutions-page__inv-industry">' + icon(ind.icon) + '<div class="solutions-page__inv-industry-name">' + esc(ind.name) + "</div></div>").join("") + "</div>" +
      "</div>" +
      '<div class="solutions-page__inv-services">' +
        '<div class="solutions-page__inv-services-head"><div>' +
          '<div class="solutions-page__eyebrow"><span class="solutions-page__eyebrow-accent">Services</span></div>' +
          '<h3 class="solutions-page__inv-services-title">' + esc(d.servicesTitle || "Services") + "</h3>" +
        "</div></div>" +
        '<div class="solutions-page__inv-services-grid">' + d.services.map((svc, k) => serviceCard(svc, k, d.services.length)).join("") + "</div>" +
      "</div>" +
    "</div>" +
  "</section>";
}

function categories(data) {
  return data.solutions.map((s, i) => (isDeveloped(s) ? developedCategory(s, i) : placeholderCategory(s, i))).join("\n");
}

function timeline(data) {
  return data.timeline.map((step, i) =>
    '<li class="solutions-page__timeline-step">' +
      '<div class="solutions-page__timeline-step-top">' +
        '<span class="solutions-page__timeline-step-num">' + pad(i + 1) + "</span>" +
        '<span class="solutions-page__timeline-step-rule"></span>' +
      "</div>" +
      '<div class="solutions-page__timeline-step-title">' + esc(step.label) + "</div>" +
      '<p class="solutions-page__timeline-step-text">' + esc(step.detail) + "</p>" +
    "</li>").join("\n");
}

function why(data) {
  return data.why.map((v, i) =>
    '<div class="solutions-page__why-item">' +
      '<dt class="solutions-page__why-head">' +
        '<span class="solutions-page__why-num">' + pad(i + 1) + "</span>" +
        '<span class="solutions-page__why-title">' + esc(v.title) + "</span>" +
      "</dt>" +
      '<dd class="solutions-page__why-text">' + esc(v.body) + "</dd>" +
    "</div>").join("\n");
}

function faq(data) {
  return data.faqs.map((f, i) => {
    const open = i === 0;
    return '<li class="solutions-page__faq-item' + (open ? " solutions-page__faq-item--open" : "") + '">' +
      '<button type="button" class="solutions-page__faq-trigger" aria-expanded="' + open + '" aria-controls="faq-panel-' + (i + 1) + '">' +
        '<span class="solutions-page__faq-q">' + esc(f.q) + "</span>" +
        '<span class="solutions-page__faq-icon" aria-hidden="true">' + (open ? "−" : "+") + "</span>" +
      "</button>" +
      '<div class="solutions-page__faq-panel" id="faq-panel-' + (i + 1) + '"><div class="solutions-page__faq-panel-inner">' +
        '<p class="solutions-page__faq-a">' + esc(f.a) + "</p>" +
      "</div></div>" +
    "</li>";
  }).join("\n");
}

function load(srcDir) {
  const file = path.join(srcDir, "data", "solutions.js");
  delete require.cache[require.resolve(file)];
  const data = require(file);
  const renderers = {
    "solutions-directory": () => directory(data),
    "solutions-categories": () => categories(data),
    "solutions-timeline": () => timeline(data),
    "solutions-why": () => why(data),
    "solutions-faq": () => faq(data),
    "solutions-count": () => pad(data.solutions.length),
    "solutions-developed": () => data.solutions.filter(isDeveloped).map((s) => esc(s.title)).join("<br />") || "Coming soon",
  };
  return renderers;
}

module.exports = { load };
