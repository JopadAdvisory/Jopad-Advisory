/*
 * JOPAD carousel: one reusable component for every carousel on the site.
 *
 * Markup (controls are generated, pages only provide the slides):
 *
 *   <div class="carousel" data-carousel data-carousel-label="Client testimonials"
 *        data-carousel-autoplay="6000">
 *     <div class="carousel__viewport">
 *       <div class="carousel__track">
 *         <article class="carousel__slide">…</article>
 *         …
 *       </div>
 *     </div>
 *   </div>
 *
 * Static carousels start automatically. For slides added later (e.g. after a
 * fetch), call JCarousel.create(rootElement) once the slides are in the DOM,
 * or carousel.refresh() if it already exists.
 *
 * Behaviour: native swipe/scroll with snap points, prev/next buttons that wrap
 * around, indicator pills, "01 / 05" counter, keyboard arrows, and optional
 * autoplay that pauses on hover, focus, touch, when off-screen or in a
 * background tab, has a pause button, and is off for prefers-reduced-motion.
 */
(function () {
  const instances = new WeakMap();
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  const ICONS = {
    prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>',
    next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6"/></svg>',
    pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6v12M15 6v12"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z"/></svg>',
  };

  const pad = (n) => String(n).padStart(2, "0");

  function button(className, label, icon) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "carousel__btn " + className;
    btn.setAttribute("aria-label", label);
    btn.innerHTML = icon;
    return btn;
  }

  function create(root) {
    if (instances.has(root)) {
      const existing = instances.get(root);
      existing.refresh();
      return existing;
    }

    const viewport = root.querySelector(".carousel__viewport");
    const track = root.querySelector(".carousel__track");
    const label = root.dataset.carouselLabel || "Carousel";
    const autoplayDelay = Number(root.dataset.carouselAutoplay) || 0;

    root.setAttribute("role", "region");
    root.setAttribute("aria-roledescription", "carousel");
    root.setAttribute("aria-label", label);
    viewport.setAttribute("tabindex", "0");
    viewport.setAttribute("aria-label", label + " (use arrow keys to browse)");

    // ---- Controls (built once) ----
    const controls = document.createElement("div");
    controls.className = "carousel__controls";

    const prevBtn = button("carousel__btn--prev", "Previous", ICONS.prev);
    const nextBtn = button("carousel__btn--next", "Next", ICONS.next);
    const dots = document.createElement("div");
    dots.className = "carousel__dots";
    const counter = document.createElement("p");
    counter.className = "carousel__count";
    counter.setAttribute("aria-hidden", "true");

    const pauseBtn = autoplayDelay ? button("carousel__btn--pause", "Pause automatic scrolling", ICONS.pause) : null;

    const nav = document.createElement("div");
    nav.className = "carousel__nav";
    if (pauseBtn) nav.append(pauseBtn);
    nav.append(prevBtn, nextBtn);

    controls.append(dots, counter, nav);
    root.append(controls);

    root.style.setProperty("--carousel-autoplay", autoplayDelay + "ms");

    // ---- State ----
    let slides = [];
    let positions = []; // scrollLeft value of every snap stop
    let current = 0;
    let timer = null;
    let programmatic = false; // true while a button/autoplay scroll is animating
    let target = 0;           // where that scroll is heading
    let retries = 0;
    let settleTimer = null;
    let pressed = false;      // finger/mouse currently down on the carousel
    let userPaused = false; // pause button
    const holds = new Set(); // temporary pauses: hover, focus, touch, hidden, offscreen

    function measure() {
      slides = Array.from(track.children);
      const max = viewport.scrollWidth - viewport.clientWidth;
      const base = slides.length ? slides[0].offsetLeft : 0;
      const stops = [];
      slides.forEach((slide, i) => {
        const stop = Math.min(Math.max(slide.offsetLeft - base, 0), max);
        if (!stops.length || stop - stops[stops.length - 1] > 2) stops.push(stop);
        // Slide semantics, but never on links/buttons (an aria-label would
        // replace the link text for screen readers) and no role override
        // on elements that already have one (e.g. <article>).
        if (!slide.matches("a, button")) {
          if (!slide.matches("article, section, li")) slide.setAttribute("role", "group");
          slide.setAttribute("aria-roledescription", "slide");
          slide.setAttribute("aria-label", `${i + 1} of ${slides.length}`);
        }
      });
      positions = stops.length ? stops : [0];
    }

    function renderDots() {
      dots.innerHTML = "";
      positions.forEach((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "carousel__dot";
        dot.setAttribute("aria-label", `Go to position ${i + 1} of ${positions.length}`);
        dot.innerHTML = '<span class="carousel__dot-pill"><span class="carousel__dot-fill"></span></span>';
        dot.addEventListener("click", () => goTo(i));
        dots.append(dot);
      });
    }

    function nearestIndex() {
      const x = viewport.scrollLeft;
      let best = 0;
      positions.forEach((p, i) => {
        if (Math.abs(p - x) < Math.abs(positions[best] - x)) best = i;
      });
      return best;
    }

    // Draw indicators/counter/edge state for `current`.
    function render() {
      const single = positions.length < 2;
      root.classList.toggle("carousel--static", single);
      root.classList.toggle("carousel--at-start", current === 0);
      root.classList.toggle("carousel--at-end", current === positions.length - 1);
      Array.from(dots.children).forEach((dot, i) => {
        const active = i === current;
        dot.classList.toggle("is-active", active);
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      counter.innerHTML = `<span class="carousel__count-current">${pad(current + 1)}</span> / ${pad(positions.length)}`;
    }

    // Take `current` from where the user has scrolled to, then redraw.
    function sync() {
      current = nearestIndex();
      render();
    }

    function goTo(index, { instant = false } = {}) {
      const count = positions.length;
      current = ((index % count) + count) % count; // wrap around both ways
      target = positions[current];
      retries = 0;
      if (Math.abs(viewport.scrollLeft - target) > 2) {
        programmatic = true;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settled, 1500); // safety net if no scroll events arrive
      }
      viewport.scrollTo({
        left: target,
        behavior: instant || reduceMotion.matches ? "instant" : "smooth",
      });
      render();
      restart();
    }

    // Called once scrolling has stopped (button, autoplay or swipe).
    function settled() {
      // A smooth scroll can occasionally be cut short by the browser; if a
      // button/autoplay move stopped before its target, finish it.
      if (programmatic && Math.abs(viewport.scrollLeft - target) > 2 && retries < 2) {
        retries += 1;
        viewport.scrollTo({ left: target, behavior: "smooth" });
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settled, 1500);
        return;
      }
      programmatic = false;
      sync();
      // Never rest between cards: if something left the carousel off a snap
      // point (and the user isn't holding it), glide to the nearest card.
      if (!pressed && Math.abs(viewport.scrollLeft - positions[current]) > 2 && retries < 2) {
        retries += 1;
        viewport.scrollTo({ left: positions[current], behavior: reduceMotion.matches ? "instant" : "smooth" });
        return;
      }
      retries = 0;
      restart();
    }

    // ---- Autoplay ----
    function canPlay() {
      return autoplayDelay && !userPaused && !holds.size && !reduceMotion.matches && positions.length > 1;
    }

    function restart() {
      clearTimeout(timer);
      timer = null;
      const playing = canPlay();
      root.classList.toggle("carousel--playing", Boolean(playing));
      // Restart the indicator fill animation from zero.
      dots.querySelectorAll(".carousel__dot-fill").forEach((fill) => {
        fill.style.animation = "none";
        void fill.offsetWidth;
        fill.style.animation = "";
      });
      if (playing) timer = setTimeout(() => goTo(current + 1), autoplayDelay);
    }

    function hold(reason, on) {
      if (on) holds.add(reason);
      else holds.delete(reason);
      restart();
    }

    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        userPaused = !userPaused;
        pauseBtn.innerHTML = userPaused ? ICONS.play : ICONS.pause;
        pauseBtn.setAttribute("aria-label", userPaused ? "Start automatic scrolling" : "Pause automatic scrolling");
        root.classList.toggle("carousel--paused", userPaused);
        restart();
      });
      root.addEventListener("mouseenter", () => hold("hover", true));
      root.addEventListener("mouseleave", () => hold("hover", false));
      // Keyboard focus inside the carousel pauses it; mouse clicks on the
      // controls do not (otherwise pressing play would not resume).
      root.addEventListener("focusin", (e) => {
        if (e.target.matches(":focus-visible")) hold("focus", true);
      });
      root.addEventListener("focusout", (e) => {
        if (!root.contains(e.relatedTarget)) hold("focus", false);
      });
      viewport.addEventListener("touchstart", () => hold("touch", true), { passive: true });
      viewport.addEventListener("touchend", () => setTimeout(() => hold("touch", false), 3000), { passive: true });
      document.addEventListener("visibilitychange", () => hold("hidden", document.hidden));
      if ("IntersectionObserver" in window) {
        new IntersectionObserver(([entry]) => hold("offscreen", !entry.isIntersecting), { threshold: 0.25 }).observe(root);
      }
      reduceMotion.addEventListener("change", restart);
    }

    // ---- Interaction ----
    prevBtn.addEventListener("click", () => goTo(current - 1));
    nextBtn.addEventListener("click", () => goTo(current + 1));

    viewport.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") { e.preventDefault(); goTo(current + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); goTo(current - 1); }
    });

    // If the user grabs the carousel mid-animation, they take over.
    ["wheel", "touchstart", "pointerdown"].forEach((type) =>
      viewport.addEventListener(type, () => { programmatic = false; }, { passive: true })
    );
    viewport.addEventListener("touchstart", () => { pressed = true; }, { passive: true });
    viewport.addEventListener("pointerdown", () => { pressed = true; });
    ["touchend", "touchcancel", "pointerup", "pointercancel"].forEach((type) =>
      window.addEventListener(type, () => { pressed = false; }, { passive: true })
    );

    // While the user swipes, keep indicators in step (at most once per frame).
    // Programmatic scrolls already set the target indicator, so skip those.
    // "Settled" is detected with a short debounce, which works in every
    // browser (Safari has no scrollend event).
    let ticking = false;
    viewport.addEventListener("scroll", () => {
      if (!programmatic && !ticking) {
        ticking = true;
        requestAnimationFrame(() => { ticking = false; sync(); });
      }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settled, 120);
    }, { passive: true });

    let resizeTimer;
    new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(refresh, 150);
    }).observe(viewport);

    function refresh() {
      const before = positions.length;
      measure();
      if (positions.length !== before || dots.children.length !== positions.length) renderDots();
      current = Math.min(current, positions.length - 1);
      render();
      restart();
    }

    refresh();
    const api = { refresh, goTo, next: () => goTo(current + 1), prev: () => goTo(current - 1) };
    instances.set(root, api);
    return api;
  }

  function initAll() {
    document.querySelectorAll("[data-carousel]").forEach((root) => {
      if (root.querySelector(".carousel__track").children.length) create(root);
    });
  }

  window.JCarousel = { create };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initAll);
  else initAll();
})();
