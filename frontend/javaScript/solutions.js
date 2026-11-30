/*
 * Solutions page: FAQ accordion (one answer open at a time).
 * The page content itself is built from frontend/data/solutions.js.
 */
document.addEventListener("DOMContentLoaded", function () {
  const list = document.getElementById("faqList");
  if (!list) return;

  function setOpen(item, open) {
    item.classList.toggle("solutions-page__faq-item--open", open);
    const trigger = item.querySelector(".solutions-page__faq-trigger");
    trigger.setAttribute("aria-expanded", String(open));
    item.querySelector(".solutions-page__faq-icon").textContent = open ? "−" : "+";
  }

  list.addEventListener("click", function (e) {
    const trigger = e.target.closest(".solutions-page__faq-trigger");
    if (!trigger) return;
    const item = trigger.closest(".solutions-page__faq-item");
    const wasOpen = item.classList.contains("solutions-page__faq-item--open");
    list.querySelectorAll(".solutions-page__faq-item").forEach((el) => setOpen(el, false));
    if (!wasOpen) setOpen(item, true);
  });
});
