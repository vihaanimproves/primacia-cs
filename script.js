/* ==========================================================================
   Primacía · Coming Soon
   - Validates the waitlist form
   - Sends each signup to Web3Forms, which emails it to you
   - Shows a loading state while the signup is being sent
   - Swaps the form for the "Ticked off." message, and turns the button into
     "Follow @primaciabeauty on Instagram" (a second click opens Instagram)
   - Ticks the third checklist item (only after a successful signup) with a sparkle burst
   - Repeats the phrases across the top bar so they scroll as one endless strip
   ========================================================================== */

(() => {
  "use strict";

  /* ------------------------------------------------------------------------
     WEB3FORMS: where signups go.
     Every signup is emailed to the address this access key was created with.
     The key is meant to sit in your website's code like this: it can only send
     form emails to you, so it's safe for it to be public.
     ------------------------------------------------------------------------ */
  const WEB3FORMS_ENDPOINT = "https://api.web3forms.com/submit";
  const WEB3FORMS_ACCESS_KEY = "7054a5ae-4385-4c0f-9fd8-24cb41ee030c";

  /** Subject line and sender name of the signup emails you'll receive. */
  const EMAIL_SUBJECT = "New waitlist signup · Primacía";
  const EMAIL_FROM_NAME = "Primacía website";

  /** The loading state always lasts at least this long, so it feels deliberate. */
  const MIN_LOADING_MS = 1900;

  const SPARKLE_COLORS = ["#A24E51", "#C9606D", "#E58F9C", "#D4A05A"];

  /* ---------- Elements ---------- */
  const form       = document.getElementById("waitlist-form");
  const success    = document.getElementById("waitlist-success");
  const offer      = document.getElementById("waitlist");
  const item       = document.getElementById("waitlist-item");
  const tickBox    = item.querySelector(".tick");
  const itemStatus = item.querySelector("[data-status]");
  const formError  = document.getElementById("wl-form-error");
  const liveStatus = document.getElementById("wl-status");
  const joinBtn    = form.querySelector(".btn");
  const followBtn  = document.getElementById("follow-btn");

  const fields = {
    name:  document.getElementById("wl-name"),
    email: document.getElementById("wl-email"),
    phone: document.getElementById("wl-phone"),
  };
  const trap = document.getElementById("wl-company");

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let busy = false;

  /* iOS zooms in when you tap a form field whose text is under 16px. Because the
     page scales its text to fit the screen, that can happen here, so on iOS only
     we switch that auto-zoom off. (iOS still lets people pinch-zoom as normal.) */
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) {
    const viewport = document.querySelector('meta[name="viewport"]');
    if (viewport && !/maximum-scale/.test(viewport.content)) viewport.content += ", maximum-scale=1";
  }

  /* ---------- Sending to Web3Forms ---------- */

  async function sendToWaitlist(data) {
    const res = await fetch(WEB3FORMS_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        access_key: WEB3FORMS_ACCESS_KEY,
        subject: EMAIL_SUBJECT,
        from_name: EMAIL_FROM_NAME,
        ...data,
      }),
    });

    // Web3Forms answers with JSON like { success: true, message: "..." }
    let result = null;
    try { result = await res.json(); } catch (_) { /* not JSON */ }

    if (!res.ok || !result || result.success !== true) {
      const reason = (result && (result.message || (result.body && result.body.message))) || `HTTP ${res.status}`;
      throw new Error(`Web3Forms signup failed: ${reason}`);
    }
  }

  /* ---------- Validation ---------- */

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_CHARS_RE = /^[+\d\s().-]+$/;

  function setError(input, message) {
    const el = document.getElementById(`${input.id}-error`);
    el.textContent = message;
    if (message) input.setAttribute("aria-invalid", "true");
    else input.removeAttribute("aria-invalid");
  }

  function validate() {
    const name  = fields.name.value.trim();
    const email = fields.email.value.trim();
    const phone = fields.phone.value.trim();
    const problems = [];

    if (!name) problems.push([fields.name, "Please add your name."]);
    else setError(fields.name, "");

    if (!email) problems.push([fields.email, "Please add your email address."]);
    else if (!EMAIL_RE.test(email)) problems.push([fields.email, "That email doesn’t look quite right."]);
    else setError(fields.email, "");

    const digits = phone.replace(/\D/g, "").length;
    if (phone && (!PHONE_CHARS_RE.test(phone) || digits < 7 || digits > 15)) {
      problems.push([fields.phone, "Please check your phone number, or leave it blank."]);
    } else {
      setError(fields.phone, "");
    }

    problems.forEach(([input, msg]) => setError(input, msg));
    return problems.length ? problems[0][0] : null; // first invalid field, or null
  }

  // Clear a field's error as soon as the person starts fixing it
  Object.values(fields).forEach((input) => {
    input.addEventListener("input", () => {
      if (input.getAttribute("aria-invalid") === "true") setError(input, "");
    });
  });

  /* ---------- Helpers ---------- */

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function setLoading(on) {
    form.classList.toggle("is-loading", on);
    form.setAttribute("aria-busy", String(on));
    Object.values(fields).forEach((input) => { input.readOnly = on; });
    liveStatus.textContent = on ? "Saving your spot…" : "";
  }

  function isComfortablyInView(el) {
    const r = el.getBoundingClientRect();
    return r.top >= 12 && r.bottom <= window.innerHeight - 12;
  }

  function waitForScrollToSettle(maxMs = 1200) {
    return new Promise((resolve) => {
      let quietTimer;
      const finish = () => {
        clearTimeout(quietTimer);
        clearTimeout(capTimer);
        window.removeEventListener("scroll", onScroll);
        resolve();
      };
      const onScroll = () => {
        clearTimeout(quietTimer);
        quietTimer = setTimeout(finish, 120);
      };
      const capTimer = setTimeout(finish, maxMs);
      quietTimer = setTimeout(finish, 450); // in case no scroll happens at all
      window.addEventListener("scroll", onScroll, { passive: true });
    });
  }

  /* ---------- Form → "Ticked off." ---------- */

  /* The form fades out around the button, and the Instagram button takes over from
     exactly where "Join the waitlist" was, so it looks like one button changing. */
  async function showSuccess() {
    const animate = !reduceMotion.matches;
    const topInCard = (el) => el.getBoundingClientRect().top - offer.getBoundingClientRect().top;
    const startHeight = offer.offsetHeight;
    const startTop = topInCard(joinBtn);

    if (animate) {
      const aroundButton = [...form.children].filter((el) => el !== joinBtn);
      await Promise.all(aroundButton.map((el) => el.animate(
        [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateY(-6px)" }],
        { duration: 220, easing: "ease-in", fill: "forwards" }
      ).finished));
    }

    form.hidden = true;
    success.hidden = false;

    if (animate) {
      const endHeight = offer.offsetHeight;
      const endTop = topInCard(followBtn);
      const move = { duration: 450, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)" };

      const grow = offer.animate(
        [{ height: `${startHeight}px` }, { height: `${endHeight}px` }], move
      );
      followBtn.animate(
        [{ transform: `translateY(${startTop - endTop}px)` }, { transform: "none" }], move
      );
      followBtn.querySelector(".btn__label").animate(
        [{ opacity: 0, transform: "translateY(70%)" }, { opacity: 1, transform: "none" }], move
      );
      [...success.children].filter((el) => el !== followBtn).forEach((el) => el.animate(
        [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
        { duration: 420, delay: 160, easing: "ease-out", fill: "backwards" }
      ));
      await grow.finished;
    }

    success.focus({ preventScroll: true });
  }

  /* ---------- The tick + sparkle ---------- */

  function sparkleBurst() {
    if (reduceMotion.matches) return;

    // The burst lives on the row (not inside the box) so the box's "pop" doesn't distort it
    const layer = document.createElement("span");
    layer.className = "sparkles";
    layer.style.left = `${tickBox.offsetLeft + tickBox.offsetWidth / 2}px`;
    layer.style.top = `${tickBox.offsetTop + tickBox.offsetHeight / 2}px`;
    item.appendChild(layer);

    const boxSize = tickBox.offsetWidth;
    const rand = (min, max) => min + Math.random() * (max - min);
    const animations = [];

    // Expanding ring
    const ring = document.createElement("span");
    ring.className = "sparkle-ring";
    layer.appendChild(ring);
    animations.push(ring.animate(
      [
        { transform: "translate(-50%, -50%) scale(1)",   opacity: 0.8 },
        { transform: "translate(-50%, -50%) scale(2.6)", opacity: 0 },
      ],
      { duration: 700, easing: "cubic-bezier(0.1, 0.7, 0.3, 1)", fill: "forwards" }
    ));

    // Burst of stars and dots
    const count = 16;
    for (let i = 0; i < count; i++) {
      const isStar = i % 2 === 0;
      const p = isStar ? makeStar() : document.createElement("span");
      p.classList.add("sparkle");
      if (!isStar) p.classList.add("sparkle--dot");

      // Sizes are relative to the checkbox, so the burst scales with the page
      const size = boxSize * (isStar ? rand(0.5, 0.75) : rand(0.22, 0.31));
      const color = SPARKLE_COLORS[i % SPARKLE_COLORS.length];
      p.style.width = `${size}px`;
      p.style.height = `${size}px`;
      if (isStar) p.style.color = color;
      else p.style.background = color;
      layer.appendChild(p);

      const angle = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
      const dist = boxSize * (0.7 + rand(0.75, 1.6));
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const spin = rand(-160, 160);

      animations.push(p.animate(
        [
          // fast burst out → drift and hang → shrink away
          { transform: "translate(-50%, -50%) translate(0, 0) scale(0) rotate(0deg)", opacity: 1, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" },
          { transform: `translate(-50%, -50%) translate(${dx * 0.72}px, ${dy * 0.72}px) scale(1) rotate(${spin * 0.5}deg)`, opacity: 1, offset: 0.3, easing: "linear" },
          { transform: `translate(-50%, -50%) translate(${dx * 0.9}px, ${dy * 0.9}px) scale(0.9) rotate(${spin * 0.8}deg)`, opacity: 1, offset: 0.65, easing: "ease-in" },
          { transform: `translate(-50%, -50%) translate(${dx}px, ${dy}px) scale(0) rotate(${spin}deg)`, opacity: 0 },
        ],
        { duration: rand(1000, 1250), delay: rand(0, 60), fill: "both" }
      ));
    }

    // A few lingering twinkles around the box
    const twinkles = [[-1.2, -1], [1.4, -0.7], [1.05, 1.15], [-1.35, 0.9]];
    twinkles.forEach(([fx, fy], i) => {
      const t = makeStar();
      t.classList.add("sparkle");
      const size = boxSize * (i % 2 ? 0.7 : 0.55);
      t.style.width = `${size}px`;
      t.style.height = `${size}px`;
      t.style.color = i % 2 ? "#D4A05A" : "#C9606D";
      layer.appendChild(t);
      const x = fx * boxSize;
      const y = fy * boxSize;
      animations.push(t.animate(
        [
          { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(0) rotate(0deg)`, opacity: 0 },
          { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(1) rotate(45deg)`, opacity: 1, offset: 0.5 },
          { transform: `translate(-50%, -50%) translate(${x}px, ${y}px) scale(0) rotate(90deg)`, opacity: 0 },
        ],
        { duration: 750, delay: 450 + i * 130, easing: "ease-in-out", fill: "both" }
      ));
    });

    Promise.all(animations.map((a) => a.finished)).finally(() => layer.remove());
  }

  function makeStar() {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(svgNS, "path");
    // Four-point sparkle
    path.setAttribute("d", "M12 0 C12.9 7.2 16.8 11.1 24 12 C16.8 12.9 12.9 16.8 12 24 C11.1 16.8 7.2 12.9 0 12 C7.2 11.1 11.1 7.2 12 0 Z");
    path.setAttribute("fill", "currentColor");
    svg.appendChild(path);
    return svg;
  }

  async function tickWaitlistItem() {
    if (!isComfortablyInView(item)) {
      item.scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "center" });
      await waitForScrollToSettle();
      await wait(120);
    }

    item.classList.add("is-ticking");
    // Next frame so the check-mark draw transition runs
    requestAnimationFrame(() => {
      item.classList.add("is-done");
      sparkleBurst();
    });
    itemStatus.textContent = "Done: ";
  }

  /* ---------- Submit ---------- */

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (busy) return;

    formError.textContent = "";
    const firstInvalid = validate();
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    busy = true;
    setLoading(true);

    // These are the fields you'll see in each signup email
    const data = {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      phone: fields.phone.value.trim() || "Not given",
    };

    // Bots that fill the hidden field get the same experience, but nothing is sent.
    const send = trap.value ? Promise.resolve() : sendToWaitlist(data);
    // Wait for the request AND the minimum loading time, even if the request fails fast.
    const [result] = await Promise.allSettled([send, wait(MIN_LOADING_MS)]);

    if (result.status === "rejected") {
      console.error(result.reason);
      setLoading(false);
      busy = false;
      formError.textContent = "Something went wrong saving your spot. Please try again.";
      return;
    }

    liveStatus.textContent = "You’re on the waitlist.";
    await showSuccess();
    await tickWaitlistItem();
  });

  /* ---------- Fade-in on load ---------- */

  // Start the fade-in once the font has loaded (so text doesn't change shape
  // mid-fade), or after 0.7s at most so a slow connection never holds it up.
  const fontsReady = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, wait(700)]).then(() => {
    document.documentElement.classList.add("is-loaded");
  });

  /* ---------- Moving strip in the top bar ---------- */

  const strip = document.getElementById("announce-strip");

  // Repeat the set of phrases until it covers the bar, plus one spare so there's
  // never a gap at the right-hand edge while the strip slides left by one set.
  function fillStrip() {
    const firstSet = strip.firstElementChild;
    strip.classList.add("is-rolling");
    const setWidth = firstSet.getBoundingClientRect().width;
    if (!setWidth) return;

    const needed = Math.ceil(window.innerWidth / setWidth) + 1;
    while (strip.children.length < needed) {
      const copy = firstSet.cloneNode(true);
      copy.setAttribute("aria-hidden", "true"); // screen readers only hear it once
      strip.appendChild(copy);
    }
    strip.style.setProperty("--copies", strip.children.length);
  }

  fillStrip();
  fontsReady.then(fillStrip); // the text can change width once the font arrives
  window.addEventListener("resize", fillStrip);
})();
