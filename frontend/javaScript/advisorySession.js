/*
 * Advisory session booking (advisorySession.html).
 * Four steps: session -> date -> time -> details, with a live summary,
 * a step tracker and animated transitions. Uses form-feedback.js.
 */
const API_URL = "https://jopad-backend.onrender.com";
const page = document.getElementsByClassName("section");
const form = document.querySelector(".advisory__form");
const submitButton = form.querySelector("button[type='submit']");
const day = document.getElementById("day");
const bodyDuration = document.getElementById("body-duration");
const dateField = document.getElementById("date-field");
const calendarHost = document.querySelector(".calender-container");
const slotsHost = document.getElementById("time-slots");
const stage = document.querySelector(".bk-stage");
const stepButtons = document.querySelectorAll(".bk-steps__btn");
const progressBar = document.querySelector(".bk-progress__bar");
const summary = document.querySelector(".bk-summary");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(0.2, 0.7, 0.2, 1)";

/*
 * Sessions follow the firm's working hours in Lagos, wherever the visitor
 * is: 9:00-17:00 WAT, Monday-Friday. Slots are created in Lagos time and
 * each one is also labelled in the visitor's own time when that differs.
 */
const BUSINESS_TZ = "Africa/Lagos";
const BUSINESS_TZ_LABEL = "WAT";
const BUSINESS_UTC_OFFSET_MIN = 60; // WAT is UTC+1 all year (no daylight saving)
const START_HOUR = 9;               // first slot, Lagos time
const END_HOUR = 17;                // sessions end by this hour, Lagos time
const MIN_NOTICE_MINUTES = 60;      // can't book a slot starting sooner than this
const VISITOR_TZ = (() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone || BUSINESS_TZ; } catch (e) { return BUSINESS_TZ; }
})();

// ---------- state ----------
// Each visit starts fresh (so the summary never shows an old choice); the
// current booking is mirrored to sessionStorage.
const STORAGE_KEY = "formData";
let state = {};
const formData = () => state;
function setFormData(newData) {
    state = { ...state, ...newData };
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
    render();
}

// ---------- steps, tracker and transitions ----------
let currentStep = 0;

function showStep(index) {
    const from = page[currentStep];
    const to = page[index];
    const direction = index >= currentStep ? 1 : -1;
    if (from !== to) {
        const startHeight = stage.offsetHeight;
        from.classList.remove("active");
        to.classList.add("active");
        if (!reduceMotion.matches && stage.animate) {
            // Panel height glides between steps; the new step slides in from
            // the direction of travel.
            const endHeight = stage.offsetHeight;
            stage.style.overflow = "hidden";
            const resize = stage.animate([{ height: startHeight + "px" }, { height: endHeight + "px" }], { duration: 360, easing: EASE });
            resize.onfinish = resize.oncancel = () => { stage.style.overflow = ""; };
            to.animate([
                { opacity: 0, transform: `translateX(${28 * direction}px)` },
                { opacity: 1, transform: "none" },
            ], { duration: 380, easing: EASE });
        }
    }
    currentStep = index;
    updateTracker();
    const title = to.querySelector(".bk-step__title");
    if (title) title.focus({ preventScroll: true });
    // Bring the panel into view if the visitor has scrolled past its top.
    const top = document.querySelector(".bk-panel").getBoundingClientRect().top;
    if (top < 80 || top > window.innerHeight * 0.6) {
        window.scrollTo({ top: window.scrollY + top - 100, behavior: reduceMotion.matches ? "auto" : "smooth" });
    }
}

function updateTracker(allDone = false) {
    stepButtons.forEach((btn, i) => {
        const done = allDone || i < currentStep;
        btn.classList.toggle("is-done", done);
        btn.disabled = !done; // only completed steps can be revisited
        if (!allDone && i === currentStep) btn.setAttribute("aria-current", "step");
        else btn.removeAttribute("aria-current");
    });
    progressBar.style.width = allDone ? "100%" : `${((currentStep + 1) / page.length) * 100}%`;
}

stepButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
        const step = Number(btn.dataset.step);
        if (step < currentStep && !summary.classList.contains("is-confirmed")) showStep(step);
    });
});

// ---------- step 1: duration ----------
document.querySelectorAll(".duration").forEach((btn) => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".duration").forEach((b) => b.classList.toggle("is-selected", b === btn));
        setFormData({ dText: btn.dataset.label, duration: btn.dataset.duration });
        updateDisabledDates();
        showStep(1);
    });
});

// ---------- step 2: date ----------
let bookings = [];
let picker = null;
let selectedDate = null;

function setCalendarMessage(html) {
    let el = calendarHost.querySelector(".calendar-status");
    if (!html) { if (el) el.remove(); return; }
    if (!el) {
        el = document.createElement("div");
        el.className = "calendar-status";
        el.setAttribute("role", "status");
        calendarHost.append(el);
    }
    el.innerHTML = html;
}

async function loadBookings() {
    const res = await fetch(`${API_URL}/api/advisory/booked`, { signal: AbortSignal.timeout ? AbortSignal.timeout(75000) : undefined });
    if (!res.ok) throw new Error("HTTP " + res.status);
    bookings = await res.json();
}

async function initDatePicker() {
    setCalendarMessage('<span class="btn__spinner" aria-hidden="true"></span><span>Loading available dates…</span>');
    const slowHint = setTimeout(() => {
        setCalendarMessage('<span class="btn__spinner" aria-hidden="true"></span><span>Loading available dates… our server is waking up, this can take up to a minute.</span>');
    }, 6000);
    try {
        await loadBookings();
        clearTimeout(slowHint);
        setCalendarMessage("");
        picker = flatpickr("#date-picker", {
            inline: true,
            minDate: lagosToday(),
            maxDate: new Date().fp_incr(365),
            disable: disabledDates(),
            disableMobile: "true",
            onChange(selectedDates) {
                if (!selectedDates[0]) return;
                selectedDate = selectedDates[0];
                setFormData({ dayString: formatDay(selectedDate), dateString: formatFullDate(selectedDate) });
                showTimeSlots();
                showStep(2);
            },
        });
    } catch (err) {
        clearTimeout(slowHint);
        console.error("Error loading bookings:", err);
        setCalendarMessage('<p>We couldn\'t load the available dates.</p><button type="button" class="btn btn--ghost calendar-retry">Try again</button>');
        calendarHost.querySelector(".calendar-retry").addEventListener("click", initDatePicker);
    }
}

function disabledDates() {
    const duration = formData().duration || 30;
    return [
        (date) => date.getDay() === 0 || date.getDay() === 6,
        (date) => availableSlots(date, duration).length === 0, // fully booked or past
    ];
}

function updateDisabledDates() {
    if (picker) picker.set("disable", disabledDates());
}

document.querySelector(".date-btn").addEventListener("click", () => showStep(0));

// ---------- step 3: time ----------
// ---------- Lagos time helpers ----------
// The exact moment of hh:mm on a Lagos calendar date.
function lagosInstant(year, month, day, hour, minute) {
    return new Date(Date.UTC(year, month, day, hour, minute) - BUSINESS_UTC_OFFSET_MIN * 60000);
}

// Today's date in Lagos, as a calendar date for the date picker.
function lagosToday() {
    const parts = Object.fromEntries(new Intl.DateTimeFormat("en-US", {
        timeZone: BUSINESS_TZ, year: "numeric", month: "numeric", day: "numeric",
    }).formatToParts(new Date()).map((p) => [p.type, p.value]));
    return new Date(Number(parts.year), Number(parts.month) - 1, Number(parts.day));
}

// `date` is the calendar day picked in the date picker; it is read as a
// Lagos date (the same weekday and number everywhere).
function generateTimeSlots(duration, date) {
    const slots = [];
    const y = date.getFullYear(), m = date.getMonth(), d = date.getDate();
    const current = lagosInstant(y, m, d, START_HOUR, 0);
    const end = lagosInstant(y, m, d, END_HOUR, 0);
    while (calculateEndTime(current, duration) <= end) {
        slots.push(new Date(current));
        current.setMinutes(current.getMinutes() + Number(duration));
    }
    return slots;
}

function availableSlots(date, duration) {
    const earliest = Date.now() + MIN_NOTICE_MINUTES * 60000;
    return generateTimeSlots(duration, date).filter((slotStart) => {
        if (slotStart.getTime() < earliest) return false;
        const slotEnd = calculateEndTime(slotStart, duration);
        return !bookings.some((booking) => {
            if (!booking.startTime) return false;
            const bookingStart = new Date(booking.startTime);
            const bookingEnd = calculateEndTime(bookingStart, booking.duration);
            return slotStart < bookingEnd && slotEnd > bookingStart;
        });
    });
}

function showTimeSlots() {
    const state = formData();
    day.textContent = state.dayString;
    dateField.textContent = state.dateString;
    renderTimezoneNote();
    const slots = selectedDate ? availableSlots(selectedDate, state.duration) : [];
    slotsHost.innerHTML = "";
    if (!slots.length) {
        slotsHost.innerHTML = '<p class="time-slots__empty">No times are left on this day. Please go back and choose another date.</p>';
        return;
    }
    slots.forEach((slot, index) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.classList.add("btn", "time-slot");
        const local = formatTime(slot, VISITOR_TZ);
        const lagos = formatTime(slot, BUSINESS_TZ);
        if (sameAsLagos(slot)) {
            btn.textContent = lagos;
        } else {
            // Show the visitor's own time first; add the weekday if it falls
            // on a different day for them.
            const otherDay = localDay(slot) !== lagosDay(slot) ? `${localDay(slot)} ` : "";
            btn.classList.add("time-slot--dual");
            btn.innerHTML = `<span class="time-slot__local">${otherDay}${local}</span><span class="time-slot__lagos">${lagos} Lagos</span>`;
            btn.setAttribute("aria-label", `${otherDay}${local} your time, ${lagos} Lagos time`);
        }
        btn.addEventListener("click", () => {
            const duration = formData().duration;
            setFormData({
                time: slot.toISOString(),
                timeString: `${lagos} ${BUSINESS_TZ_LABEL}`,
                timeRange: `${formatTimeRange(slot, duration, BUSINESS_TZ)} ${BUSINESS_TZ_LABEL}`,
                localTimeRange: sameAsLagos(slot) ? "" : `${otherDayLabel(slot)}${formatTimeRange(slot, duration, VISITOR_TZ)} (your time)`,
            });
            slotsHost.querySelectorAll(".time-slot").forEach((b) => b.classList.toggle("is-selected", b === btn));
            FormFeedback.clearAlert(form);
            showStep(3);
        });
        slotsHost.appendChild(btn);
        // Slots fade in one after another.
        if (!reduceMotion.matches && btn.animate) {
            btn.animate([{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
                { duration: 320, delay: 120 + Math.min(index, 15) * 28, easing: EASE, fill: "backwards" });
        }
    });
}

// Explains which time zone the slots are in.
function renderTimezoneNote() {
    let note = document.getElementById("timezone-note");
    if (!note) {
        note = document.createElement("p");
        note.id = "timezone-note";
        note.className = "timezone-note";
        slotsHost.insertAdjacentElement("beforebegin", note);
    }
    const sample = selectedDate ? generateTimeSlots(30, selectedDate)[0] : new Date();
    note.textContent = sameAsLagos(sample)
        ? `All times are Lagos time (${BUSINESS_TZ_LABEL}). Sessions run 9:00 AM – 5:00 PM, Monday to Friday.`
        : `Times are shown in your time zone (${VISITOR_TZ.replace(/_/g, " ")}) with Lagos time (${BUSINESS_TZ_LABEL}) underneath. Sessions run 9:00 AM – 5:00 PM Lagos time, Monday to Friday.`;
}

document.querySelector(".time-btn").addEventListener("click", () => showStep(1));

// ---------- step 4: details ----------
const { EMAIL, PHONE } = FormFeedback.patterns;
const field = (name) => form.elements[name];
const referralGroup = form.querySelector(".radio__field");

const validation = FormFeedback.bindValidation(form, () => {
    const errors = [];
    const v = (name) => (field(name).value || "").trim();
    if (v("first-name").length < 2) errors.push({ field: field("first-name"), message: "Please enter your first name." });
    if (v("last-name").length < 2) errors.push({ field: field("last-name"), message: "Please enter your last name." });
    if (!v("email")) errors.push({ field: field("email"), message: "Please enter your email address." });
    else if (!EMAIL.test(v("email"))) errors.push({ field: field("email"), message: "Please enter a valid email address, e.g. name@company.com." });
    const number = v("number").replace(/\s+/g, "");
    if (!number) errors.push({ field: field("number"), message: "Please enter your WhatsApp number." });
    else if (!PHONE.test(number)) errors.push({ field: field("number"), message: "Use digits only, starting with 0 or + (at least 11 digits)." });
    if (!v("description")) errors.push({ field: field("description"), message: "Please give a brief overview of your matter so we can prepare." });
    if (!form.querySelector('input[name="referral"]:checked')) errors.push({ field: referralGroup, message: "Please tell us how you heard about us." });
    return errors;
});

form.addEventListener("submit", async (e) => {
    e.preventDefault();
    FormFeedback.clearAlert(form);
    if (!validation.check()) return;

    const v = (name) => (field(name).value || "").trim();
    const details = {
        firstName: v("first-name"),
        lastName: v("last-name"),
        email: v("email"),
        number: v("number").replace(/\s+/g, ""),
        description: v("description"),
        referral: (form.querySelector('input[name="referral"]:checked') || {}).value || "",
        referralName: v("referral-name"),
    };
    setFormData(details);
    const bookingData = { ...formData(), ...details };

    const confirm = (meetLink) => {
        const s = formData();
        FormFeedback.showSuccess(form, {
            title: `You're booked, ${details.firstName}.`,
            message: `We've sent a confirmation and calendar invitation to ${details.email}.`,
            details: [
                ["Session", s.dText || ""],
                ["Date", `${s.dayString}, ${s.dateString}`],
                ["Time", s.timeRange || ""],
            ].concat(s.localTimeRange ? [["Your time", s.localTimeRange]] : [])
             .concat(meetLink ? [["Video call", "Google Meet (link in your email)"]] : []),
            action: { label: "Book another session", onClick: startOver },
        });
        summary.classList.add("is-confirmed");
        page[3].classList.add("is-complete");
        updateTracker(true);
    };

    // Honeypot: real visitors never fill this hidden field, so don't send.
    if (v("website")) { confirm(); return; }

    FormFeedback.setBusy(submitButton, true, { label: "Booking…" });
    try {
        const res = await FormFeedback.postJSON(`${API_URL}/api/advisory/book`, bookingData);
        FormFeedback.setBusy(submitButton, false);
        if (res.status === 409) {
            FormFeedback.showAlert(form, {
                title: "That time was just taken",
                message: "Someone booked this slot moments ago. Your details are saved, please pick another time.",
                actions: [{ label: "Choose another time", onClick: refreshAndChooseTime }],
            });
            return;
        }
        if (!res.ok) throw new Error((res.data && res.data.message) || "HTTP " + res.status);
        if (typeof gtag === "function") gtag("event", "advisory_session_booked", { duration: bookingData.duration });
        // Count this booking as taken straight away.
        bookings.push({ startTime: bookingData.time, duration: bookingData.duration });
        confirm(res.data && res.data.booking && res.data.booking.meetLink);
    } catch (err) {
        FormFeedback.setBusy(submitButton, false);
        FormFeedback.showAlert(form, {
            title: "Your session wasn't booked",
            message: "Please check your connection and try again. If it keeps happening, call us on 09088396002.",
            actions: [{ label: "Try again", onClick: () => form.requestSubmit() }],
        });
        console.error("Booking failed:", err);
    }
});

async function refreshAndChooseTime() {
    FormFeedback.clearAlert(form);
    try { await loadBookings(); } catch (e) { /* keep what we have */ }
    updateDisabledDates();
    showTimeSlots();
    showStep(2);
}

function startOver() {
    state = {};
    setFormData({});
    summary.classList.remove("is-confirmed");
    page[3].classList.remove("is-complete");
    document.querySelectorAll(".duration, .time-slot").forEach((b) => b.classList.remove("is-selected"));
    referralNameField.hidden = true;
    form.reset();
    validation.reset();
    selectedDate = null;
    if (picker) picker.clear();
    updateDisabledDates();
    showStep(0);
}

document.querySelector(".form-btn").addEventListener("click", () => showStep(2));

// "Who referred you?" only appears when Referral is chosen.
const referralNameField = form.querySelector(".bk-referral-name");
form.querySelectorAll('input[name="referral"]').forEach((input) => {
    input.addEventListener("change", () => {
        referralNameField.hidden = !(input.checked && input.value === "Referral");
    });
});

// ---------- formatting ----------
function calculateEndTime(startTime, duration) {
    const end = new Date(startTime);
    end.setMinutes(end.getMinutes() + Number(duration));
    return end;
}
function formatTime(date, timeZone = BUSINESS_TZ) {
    return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", timeZone });
}
function formatTimeRange(startTime, duration, timeZone = BUSINESS_TZ) {
    return `${formatTime(startTime, timeZone)} - ${formatTime(calculateEndTime(startTime, duration), timeZone)}`;
}
const weekday = (date, timeZone) => date.toLocaleDateString("en-US", { weekday: "short", timeZone });
const localDay = (date) => weekday(date, VISITOR_TZ);
const lagosDay = (date) => weekday(date, BUSINESS_TZ);
const otherDayLabel = (date) => (localDay(date) !== lagosDay(date) ? `${localDay(date)} ` : "");
// True when the visitor's clock reads the same as Lagos at that moment.
function sameAsLagos(date) {
    return formatTime(date, VISITOR_TZ) === formatTime(date, BUSINESS_TZ) && localDay(date) === lagosDay(date);
}
function formatFullDate(date) {
    return date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
}
function formatDay(date) {
    return date.toLocaleDateString("en-US", { weekday: "long" });
}

// ---------- live summary ----------
function setSummary(key, html) {
    const row = summary.querySelector(`[data-summary="${key}"]`);
    const dd = row.querySelector("dd");
    const value = html || "Not selected";
    row.classList.toggle("is-empty", !html);
    if (dd.innerHTML === value) return;
    dd.innerHTML = value;
    if (html && !reduceMotion.matches && dd.animate) {
        dd.animate([{ opacity: 0, transform: "translateY(6px)" }, { opacity: 1, transform: "none" }], { duration: 360, easing: EASE });
    }
}

const escapeHtml = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function render() {
    const s = formData();
    const long = String(s.duration || "").includes("60");
    bodyDuration.textContent = long ? "60 minutes" : "30 minutes";
    setSummary("session", s.duration ? (long ? "60 min · In-depth consultation" : "30 min · Focused consultation") : "");
    setSummary("date", s.dateString ? escapeHtml(`${s.dayString}, ${s.dateString}`) : "");
    setSummary("time", s.timeRange
        ? escapeHtml(s.timeRange) + (s.localTimeRange ? `<small>${escapeHtml(s.localTimeRange)}</small>` : "")
        : "");
}

render();
updateTracker();
initDatePicker();
