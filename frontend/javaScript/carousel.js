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
 * Carousels start automatically. For slides added later, call
 * JCarousel.create(rootElement), or carousel.refresh() if it already exists.
 *
 * Behaviour
 *  - Native swipe/scroll with snap points; prev/next buttons, indicator pills,
 *    "01 / 05" counter, keyboard arrows.
 *  - Infinite loop: copies of the first few slides are appended after the
 *    last one (hidden from screen readers, not focusable). Moving past the
 *    last slide glides onto those copies, then swaps invisibly to the real
 *    first slide, so it keeps going forward instead of rewinding.
 *  - Optional autoplay that pauses on hover, keyboard focus, touch, when
 *    off-screen or in a background tab; has a pause button and is off for
 *    prefers-reduced-motion.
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
  const smooth = () => (reduceMotion.matches ? "instant" : "smooth");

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
    const realSlides = Array.from(track.children);
    const count = realSlides.length;
    let step = 0;             // distance between neighbouring slides (px)
    let looping = false;      // false when every slide already fits
    let current = 0;          // real slide index shown in the indicators
    let timer = null;
    let programmatic = false; // a button/autoplay scroll is animating
    let target = 0;           // scrollLeft that scroll is heading to
    let retries = 0;
    let settleTimer = null;
    let pressed = false;      // finger/mouse down on the carousel
    let userPaused = false;   // pause button
    const holds = new Set();  // hover, focus, touch, hidden, offscreen

    realSlides.forEach((slide, i) => {
      // Slide semantics, but never on links/buttons (an aria-label would
      // replace the link text) and no role override on <article> etc.
      if (!slide.matches("a, button")) {
        if (!slide.matches("article, section, li")) slide.setAttribute("role", "group");
        slide.setAttribute("aria-roledescription", "slide");
        slide.setAttribute("aria-label", `${i + 1} of ${count}`);
      }
    });

    const posOf = (index) => index * step; // scrollLeft that shows slide `index` first

    function removeClones() {
      track.querySelectorAll(".carousel__slide--clone").forEach((c) => c.remove());
    }

    function addClones(n) {
      for (let i = 0; i < n; i++) {
        const clone = realSlides[i % count].cloneNode(true);
        clone.classList.add("carousel__slide--clone");
        clone.setAttribute("aria-hidden", "true");
        clone.inert = true;
        clone.removeAttribute("aria-label");
        clone.removeAttribute("aria-roledescription");
        clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
        track.append(clone);
      }
    }

    function measure() {
      removeClones();
      step = count > 1 ? realSlides[1].offsetLeft - realSlides[0].offsetLeft : 0;
      const visibleWidth = viewport.clientWidth - 8; // minus viewport side padding
      const contentWidth = count ? realSlides[count - 1].offsetLeft + realSlides[count - 1].offsetWidth - realSlides[0].offsetLeft : 0;
      looping = count > 1 && step > 0 && contentWidth > visibleWidth + 2;
      if (looping) addClones(Math.min(count, Math.ceil(visibleWidth / step) + 1));
    }

    function renderDots() {
      dots.innerHTML = "";
      if (!looping) return;
      realSlides.forEach((_, i) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = "carousel__dot";
        dot.setAttribute("aria-label", `Go to slide ${i + 1} of ${count}`);
        dot.innerHTML = '<span class="carousel__dot-pill"><span class="carousel__dot-fill"></span></span>';
        dot.addEventListener("click", () => goTo(i));
        dots.append(dot);
      });
    }

    function render() {
      root.classList.toggle("carousel--static", !looping);
      Array.from(dots.children).forEach((dot, i) => {
        const active = i === current;
        dot.classList.toggle("is-active", active);
        if (active) dot.setAttribute("aria-current", "true");
        else dot.removeAttribute("aria-current");
      });
      counter.innerHTML = `<span class="carousel__count-current">${pad(current + 1)}</span> / ${pad(count)}`;
    }

    // Index (may point at a clone, i.e. >= count) of the slide nearest the left edge.
    const nearestIndex = () => (step ? Math.round(viewport.scrollLeft / step) : 0);

    function jumpTo(left) {
      viewport.scrollTo({ left, behavior: "instant" });
    }

    // Move to slide `index`. `index` may be -1 or `count` (one past either end)
    // when stepping with the buttons/autoplay; the loop handles the wrap.
    function goTo(index) {
      if (!looping) return;
      let to = index;
      if (to < 0) {
        // Before the first slide: swap invisibly onto the copy of slide 1
        // (same picture), then glide back to the last real slide.
        jumpTo(posOf(count));
        to = count - 1;
      } else if (to > count) {
        to = to % count;
      }
      current = to % count;
      target = posOf(to);
      retries = 0;
      if (Math.abs(viewport.scrollLeft - target) > 2) {
        programmatic = true;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settled, 1500); // safety net if no scroll events arrive
      }
      viewport.scrollTo({ left: target, behavior: smooth() });
      render();
      restart();
    }

    // Called once scrolling has stopped (button, autoplay or swipe).
    function settled() {
      if (!looping) return;
      if (pressed) return; // finger still down: wait for release (see below)
      // A smooth scroll can occasionally be cut short; finish it.
      if (programmatic && Math.abs(viewport.scrollLeft - target) > 2 && retries < 2) {
        retries += 1;
        viewport.scrollTo({ left: target, behavior: smooth() });
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settled, 1500);
        return;
      }
      programmatic = false;
      let index = nearestIndex();
      // Resting on a copy past the end: swap to the identical real slide.
      if (index >= count) {
        index -= count;
        jumpTo(posOf(index) + (viewport.scrollLeft - posOf(index + count)));
      }
      current = index;
      render();
      // Never rest between cards: glide to the nearest one.
      if (Math.abs(viewport.scrollLeft - posOf(index)) > 2 && retries < 2) {
        retries += 1;
        viewport.scrollTo({ left: posOf(index), behavior: smooth() });
        return;
      }
      retries = 0;
      restart();
    }

    // ---- Autoplay ----
    function canPlay() {
      return autoplayDelay && looping && !userPaused && !holds.size && !reduceMotion.matches;
    }

    function restart() {
      clearTimeout(timer);
      timer = null;
      const playing = canPlay();
      root.classList.toggle("carousel--playing", Boolean(playing));
      dots.querySelectorAll(".carousel__dot-fill").forEach((fill) => {
        fill.style.animation = "none"; // restart the fill animation from zero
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
      // Keyboard focus pauses; mouse clicks on the controls don't (so play resumes).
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

    // The user grabbing the carousel mid-animation takes over from it.
    ["wheel", "touchstart", "pointerdown"].forEach((type) =>
      viewport.addEventListener(type, () => { programmatic = false; }, { passive: true })
    );
    viewport.addEventListener("touchstart", () => { pressed = true; }, { passive: true });
    viewport.addEventListener("pointerdown", () => { pressed = true; });
    ["touchend", "touchcancel", "pointerup", "pointercancel"].forEach((type) =>
      window.addEventListener(type, () => {
        if (!pressed) return;
        pressed = false;
        clearTimeout(settleTimer);
        settleTimer = setTimeout(settled, 160);
      }, { passive: true })
    );

    // Keep indicators in step while swiping (once per frame). "Settled" uses a
    // short debounce, which works in every browser (Safari has no scrollend).
    let ticking = false;
    viewport.addEventListener("scroll", () => {
      if (!programmatic && !ticking) {
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          current = nearestIndex() % count;
          render();
        });
      }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(settled, 120);
    }, { passive: true });

    let resizeTimer;
    let lastWidth = 0;
    new ResizeObserver(() => {
      if (viewport.clientWidth === lastWidth) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(refresh, 150);
    }).observe(viewport);

    function refresh() {
      lastWidth = viewport.clientWidth;
      const keep = current;
      measure();
      renderDots();
      current = looping ? keep : 0;
      jumpTo(looping ? posOf(current) : 0);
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
