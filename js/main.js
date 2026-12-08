/* PRIMACÍA · First : You
   Small enhancements only; both pages work fine without JavaScript. */
(function () {
  "use strict";

  var root = document.documentElement;
  var body = document.body;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Turn on the animation styles (hidden-until-revealed states live behind .js)
  root.classList.add("js");

  /* ---------- 1. Entrance animation (Coming Soon page) ---------- */
  function start() {
    // Two frames so the browser paints the hidden state before animating in
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        body.classList.add("is-loaded");
      });
    });
  }
  if (document.fonts && document.fonts.ready) {
    // Wait for the brand fonts (max 1.2s) so the wordmark doesn't jump
    Promise.race([
      document.fonts.ready,
      new Promise(function (r) { setTimeout(r, 1200); })
    ]).then(start);
  } else {
    start();
  }

  /* ---------- 2. Soft fade between pages ---------- */
  document.querySelectorAll("a[data-transition]").forEach(function (link) {
    link.addEventListener("click", function (e) {
      // Let ctrl/cmd-click, middle-click etc. open new tabs normally
      if (reduceMotion || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      var href = link.getAttribute("href");
      body.classList.add("is-leaving");
      setTimeout(function () { window.location.href = href; }, 420);
    });
  });

  // Coming back with the browser's Back button: undo the fade
  window.addEventListener("pageshow", function (e) {
    if (e.persisted) body.classList.remove("is-leaving");
  });

  /* ---------- 3. Scroll reveal (Know More page) ---------- */
  var reveals = document.querySelectorAll(".reveal");

  if (reveals.length) {
    // Stagger items that sit in the same parent
    var groups = new Map();
    reveals.forEach(function (el) {
      var parent = el.parentElement;
      var i = groups.get(parent) || 0;
      el.style.setProperty("--rd", Math.min(i * 180, 720) + "ms");
      groups.set(parent, i + 1);
    });

    if ("IntersectionObserver" in window && !reduceMotion) {
      // Watch each group's parent: the hidden (clipped) items themselves
      // never register as intersecting.
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.querySelectorAll(":scope > .reveal").forEach(function (el) {
              el.classList.add("is-visible");
            });
            io.unobserve(entry.target);
          }
        });
      // The huge top margin counts anything above the viewport as "seen",
      // so jumping past the group (anchor, fast fling) still reveals it.
      }, { threshold: 0.35, rootMargin: "100000px 0px 0px 0px" });

      groups.forEach(function (_count, parent) { io.observe(parent); });
    } else {
      reveals.forEach(function (el) { el.classList.add("is-visible"); });
    }
  }

  /* ---------- 4. Nav background once you scroll ---------- */
  var nav = document.getElementById("nav");
  if (nav) {
    var onScroll = function () {
      nav.classList.toggle("is-scrolled", window.scrollY > 24);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 5. Footer year ---------- */
  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
