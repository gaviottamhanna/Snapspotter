/* Gaviotta Studios: motion layer (GSAP + ScrollTrigger + Lenis, and the three.js world on the home page).
   app.js draws the pages; this file brings them to life. Everything here is optional:
   with "reduce motion", without the libraries, or if anything fails, the site works as a normal page. */
window.FX = (() => {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
  const ok = !reduce && !!(window.gsap && window.ScrollTrigger);
  const mobile = Math.min(screen.width, innerWidth) < 760;
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const rtl = () => document.documentElement.dir === "rtl";
  let lenis = null, ctx = null, world = null, worldPromise = null, vel = 0, introDone = false, onPick = null;

  if (!ok) {
    document.documentElement.classList.add("noFx");
    return { ok: false, init() {}, kill() {}, leave: () => Promise.resolve(), enter() {}, top() { scrollTo(0, 0); }, lock() {}, intro: () => Promise.resolve(),
      go(el) { if (!el) scrollTo(0, 0); else el.scrollIntoView(); } };
  }
  document.documentElement.classList.add("fx");
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* ---------- smooth scroll ---------- */
  if (window.Lenis) {
    lenis = new Lenis({ lerp: 0.09, smoothWheel: true, wheelMultiplier: 1 });
    lenis.on("scroll", e => { ScrollTrigger.update(); vel = e.velocity * 60; });
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  } else {
    addEventListener("scroll", () => ScrollTrigger.update(), { passive: true });
  }
  // speed of scrolling, smoothed, for skews, the marquee and the 3D photos
  const tracker = { v: 0 };
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: s => { vel = s.getVelocity(); } });
  gsap.ticker.add(() => {
    tracker.v += (vel - tracker.v) * 0.12; vel *= 0.9;
    if (world) world.velocity(tracker.v);
    const sk = gsap.utils.clamp(-6, 6, tracker.v / -260);
    $$(".xSkew").forEach(el => { el.style.transform = `skewY(${sk.toFixed(2)}deg)`; });
  });

  /* ---------- progress bar, cursor, header ---------- */
  const prog = $("#prog");
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: s => { if (prog) prog.style.transform = `scaleX(${s.progress.toFixed(4)})`; } });
  let lastY = 0;
  ScrollTrigger.create({ start: 0, end: "max", onUpdate: s => {
    const y = s.scroll(), hd = $("#top");
    if (!hd) return;
    const hide = y > 160 && y > lastY && !$("#sheet:not([hidden])") && !$("#ddP:not([hidden])");
    hd.classList.toggle("hid", hide); hd.classList.toggle("solid", y > 40);
    lastY = y;
  } });

  const cursor = $("#cursor");
  if (fine && cursor) {
    document.documentElement.classList.add("hasCursor");
    const dot = $(".cDot", cursor), ring = $(".cRing", cursor), lab = $(".cLab", cursor);
    const dx = gsap.quickTo(dot, "x", { duration: 0.08 }), dy = gsap.quickTo(dot, "y", { duration: 0.08 });
    const rx = gsap.quickTo(ring, "x", { duration: 0.45, ease: "power3" }), ry = gsap.quickTo(ring, "y", { duration: 0.45, ease: "power3" });
    addEventListener("pointermove", e => {
      if (cursor.classList.contains("gone")) { gsap.set([dot, ring], { x: e.clientX, y: e.clientY }); cursor.classList.remove("gone"); }
      dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
      const t = e.target, photo = t.closest && t.closest(".shot, .door, .card, .frame, .xCard, .xPick") || (world && world._hover);
      const link = !photo && t.closest && t.closest("a, button, label, select, input, textarea");
      cursor.classList.toggle("onLink", !!link); cursor.classList.toggle("onPhoto", !!photo);
      if (photo) lab.textContent = cursor.dataset.view || "View";
    }, { passive: true });
    document.addEventListener("pointerleave", () => cursor.classList.add("gone"));
    document.addEventListener("pointerenter", () => cursor.classList.remove("gone"));
    addEventListener("pointerdown", () => cursor.classList.add("down"));
    addEventListener("pointerup", () => cursor.classList.remove("down"));
  }

  /* ---------- magnetic buttons (computers) ---------- */
  if (fine) {
    document.addEventListener("pointermove", e => {
      const b = e.target.closest && e.target.closest(".btn, .lang, .menuBtn, .xMag");
      $$(".magOn").forEach(o => { if (o !== b) { o.classList.remove("magOn"); gsap.to(o, { x: 0, y: 0, duration: 0.8, ease: "elastic.out(1,.4)" }); } });
      if (!b) return;
      const r = b.getBoundingClientRect();
      b.classList.add("magOn");
      gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * 0.28, y: (e.clientY - r.top - r.height / 2) * 0.35, duration: 0.4, ease: "power3" });
    }, { passive: true });
  }

  /* ---------- splitting text into letters / words ---------- */
  // English: letters inside unbroken words. Arabic: whole words (Arabic letters join, so they are never split).
  function split(el, mode) {
    if (el._split) return el._split;
    if (el.children.length) return null;
    const words = el.textContent.trim().split(/\s+/);
    const ar = rtl() || /[\u0600-\u06FF]/.test(el.textContent);
    el.textContent = "";
    const out = [];
    words.forEach((wd, i) => {
      const w = document.createElement("span"); w.className = "w";
      const wi = document.createElement("span"); wi.className = "wi";
      if (mode === "chars" && !ar) {
        [...wd].forEach(ch => { const c = document.createElement("span"); c.className = "c"; c.textContent = ch; wi.appendChild(c); out.push(c); });
      } else { wi.textContent = wd; out.push(wi); }
      w.appendChild(wi); el.appendChild(w);
      if (i < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
    el.setAttribute("aria-label", words.join(" "));
    [...el.children].forEach(c => c.setAttribute("aria-hidden", "true"));
    el._split = out;
    return out;
  }
  const charsOf = el => split(el, "chars");

  /* ---------- intro (first visit) ---------- */
  function intro() {
    const L = $("#loader");
    if (!L) return Promise.resolve();
    return new Promise(res => {
      const letters = $$(".lgL span", L), num = $(".lgN", L), o = { n: 0 };
      const tl = gsap.timeline({ onComplete: () => { L.remove(); document.documentElement.classList.remove("intro"); introDone = true; res(); } });
      tl.from(letters, { yPercent: 120, rotate: 8, duration: 1, ease: "expo.out", stagger: 0.05 }, 0.1)
        .from(".lgS", { opacity: 0, letterSpacing: "1.2em", duration: 1.2, ease: "expo.out" }, 0.4)
        .to(o, { n: 100, duration: 1.5, ease: "power2.inOut", onUpdate: () => { num.textContent = String(Math.round(o.n)).padStart(3, "0"); } }, 0.2)
        .to(".lgBar i", { scaleX: 1, duration: 1.5, ease: "power2.inOut" }, 0.2)
        .to(".lgFlash", { opacity: 0.95, duration: 0.06 }, 1.75)
        .to(".lgFlash", { opacity: 0, duration: 0.45 }, 1.81)
        .to(".lgInner", { opacity: 0, scale: 0.96, duration: 0.3 }, 1.78)
        .to(".lgTop", { yPercent: -100, duration: 1.1, ease: "expo.inOut" }, 1.85)
        .to(".lgBot", { yPercent: 100, duration: 1.1, ease: "expo.inOut" }, 1.85)
        .add(() => { try { sessionStorage.setItem("gsIntro", "1"); } catch (e) {} }, 1.9)
        .add(() => document.dispatchEvent(new Event("fx:open")), 2.05);
    });
  }

  /* ---------- page transitions ---------- */
  gsap.set([".cu1", ".cu2"], { yPercent: 100, y: 0 });
  function leave(label) {
    const c = $("#curtain");
    if (!c) return Promise.resolve();
    $(".cuT", c).textContent = label || "";
    if (lenis) lenis.stop();
    return new Promise(res => {
      gsap.timeline({ onComplete: res })
        .set(c, { visibility: "visible" })
        .fromTo([".cu1", ".cu2"], { yPercent: 100 }, { yPercent: 0, duration: 0.6, ease: "power4.inOut", stagger: 0.07 })
        .fromTo(".cuT", { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: "expo.out" }, 0.35);
    });
  }
  function enter() {
    const c = $("#curtain");
    if (lenis) lenis.start();
    if (!c) return;
    gsap.timeline()
      .to(".cuT", { yPercent: -60, opacity: 0, duration: 0.35, ease: "power2.in" }, 0.05)
      .to([".cu2", ".cu1"], { yPercent: -100, duration: 0.75, ease: "power4.inOut", stagger: 0.07 }, 0.15)
      .set(c, { visibility: "hidden" });
  }
  function top() { if (lenis) lenis.scrollTo(0, { immediate: true, force: true }); else scrollTo(0, 0); }
  function go(el) {
    if (lenis) lenis.scrollTo(el || 0, { offset: el ? -64 : 0, duration: 1.6 });
    else if (!el) scrollTo(0, 0); else el.scrollIntoView({ behavior: "smooth" });
  }
  function lock(on) { if (!lenis) return; on ? lenis.stop() : lenis.start(); }

  /* ---------- per page ---------- */
  function kill() {
    if (ctx) { ctx.revert(); ctx = null; }
    if (world) { world.dispose(); world = null; }
    worldPromise = null;
    const cv = $("#world"); if (cv) cv.remove();
    document.body.classList.remove("onHero", "has3d");
  }

  function common(view) {
    // headings: letters rise out of their line
    $$("h1, h2, .xSplit", view).forEach(el => {
      if (el.closest(".xHero") || el.closest("[data-nofx]")) return;
      const parts = charsOf(el);
      if (!parts) return gsap.from(el, { y: 40, opacity: 0, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 90%" } });
      gsap.from(parts, { yPercent: 118, rotate: rtl() ? 0 : 4, duration: 1.15, ease: "expo.out", stagger: parts.length > 30 ? 0.012 : 0.028,
        scrollTrigger: { trigger: el, start: "top 90%" } });
    });
    // text and small blocks fade up
    $$(".kicker, .lead, .soft, .link, .ctas, .steps li, .lists li, .rows > div, .why li, .get li, .tabs, .back, .note, .fnote, form > *, .ico", view).forEach(el => {
      if (el.closest(".xHero") || el.closest(".card") || el.closest(".door") || el.closest(".xCard") || el.closest("[data-nofx]")) return;
      gsap.from(el, { y: 36, opacity: 0, duration: 1, ease: "expo.out", scrollTrigger: { trigger: el, start: "top 92%" } });
    });
    // big photos open like a shutter, their picture drifts slower than the page (parallax)
    $$(".split > .ph, .cHero > .ph, .aboutPics .ph, .door .ph, .make .ph, .card .ph, .xPar", view).forEach(ph => {
      const im = $("img", ph);
      gsap.fromTo(ph, { clipPath: "inset(14% 8% 14% 8% round 10px)" }, { clipPath: "inset(0% 0% 0% 0% round 6px)", duration: 1.5, ease: "expo.out", scrollTrigger: { trigger: ph, start: "top 88%" } });
      if (im) gsap.fromTo(im, { yPercent: -7, scale: 1.2 }, { yPercent: 7, scale: 1.12, ease: "none", scrollTrigger: { trigger: ph, start: "top bottom", end: "bottom top", scrub: true } });
    });
    // gallery photos arrive in small waves
    ScrollTrigger.batch($$(".shot", view), {
      start: "top 94%", once: true,
      onEnter: els => gsap.fromTo(els, { y: 70, opacity: 0, rotate: () => gsap.utils.random(-3, 3) }, { y: 0, opacity: 1, rotate: 0, duration: 1.1, ease: "expo.out", stagger: 0.08, overwrite: true })
    });
    const shots = $$(".shot", view); if (shots.length) gsap.set(shots, { opacity: 0 });
    // anything marked with a speed floats at its own depth
    $$("[data-speed]", view).forEach(el => {
      const s = parseFloat(el.dataset.speed);
      gsap.fromTo(el, { yPercent: 0 }, { yPercent: s * -60, ease: "none", scrollTrigger: { trigger: el.closest("section") || el, start: "top bottom", end: "bottom top", scrub: true } });
    });
    // the red booking band: its title grows in
    $$(".cta", view).forEach(b => gsap.from(b, { "--r": "0%", duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: b, start: "top 85%" } }));
  }

  function home(view, pick) {
    onPick = pick;
    const hero = $(".xHero", view);
    if (!hero) return;
    document.body.classList.add("onHero");
    // hero text: letters in after the intro (or right away)
    const t1 = charsOf($(".xT1", hero)), t2 = charsOf($(".xT2", hero));
    const heroIn = gsap.timeline({ paused: true })
      .from(t1, { yPercent: 120, rotate: rtl() ? 0 : 6, duration: 1.4, ease: "expo.out", stagger: 0.04 }, 0)
      .from(t2, { yPercent: 120, rotate: rtl() ? 0 : 6, duration: 1.4, ease: "expo.out", stagger: 0.035 }, 0.15)
      .from(".xHero .xKick, .xHero .xSub, .xHero .ctas, .xHero .xHint, .xHero .xScroll", { y: 30, opacity: 0, duration: 1.1, ease: "expo.out", stagger: 0.08 }, 0.5);
    if (introDone || !$("#loader")) heroIn.play(); else document.addEventListener("fx:open", () => heroIn.play(), { once: true });

    // hero: pinned while the camera flies through the photos; the title grows and dissolves
    const sts = {};
    sts.hero = gsap.timeline({ scrollTrigger: { trigger: hero, start: "top top", end: "+=130%", pin: true, scrub: true,
        onUpdate: s => { if (world) world.setHero(s.progress); },
        onLeave: () => document.body.classList.remove("onHero"), onEnterBack: () => document.body.classList.add("onHero") } })
      .to(".xHero .xTitle", { scale: 1.35, yPercent: -12, opacity: 0, filter: "blur(6px)", ease: "power2.in" }, 0)
      .to(".xHero .xKick, .xHero .xSub, .xHero .ctas, .xHero .xHint", { y: -60, opacity: 0, ease: "power1.in", stagger: 0.02 }, 0)
      .to(".xHero .xScroll", { opacity: 0, duration: 0.1 }, 0)
      .to(".xHero .xVeil", { opacity: 1, ease: "power2.in" }, 0.75).scrollTrigger;

    // marquee rows: endless, faster and reversed with the scroll
    $$(".xRow", view).forEach((row, i) => {
      const inner = $(".xRowIn", row);
      const tw = gsap.fromTo(inner, { xPercent: i % 2 ? -50 : 0 }, { xPercent: i % 2 ? 0 : -50, duration: mobile ? 22 : 34, ease: "none", repeat: -1 });
      ScrollTrigger.create({ trigger: row, start: "top bottom", end: "bottom top", onUpdate: s => {
        gsap.to(tw, { timeScale: s.direction * (1 + Math.min(Math.abs(s.getVelocity()) / 400, 5)), duration: 0.2, overwrite: true });
        gsap.to(tw, { timeScale: s.direction, duration: 1.2, delay: 0.2, overwrite: false });
      } });
    });

    // the sessions strip: scrolls sideways while the page scrolls down
    const track = $(".xTrack", view), strip = $(".xStrip", view);
    if (track && strip) {
      const dist = () => Math.max(0, strip.scrollWidth - innerWidth + (mobile ? 32 : 80));
      const tween = gsap.to(strip, { x: () => (rtl() ? 1 : -1) * dist(), ease: "none",
        scrollTrigger: { trigger: track, start: "top top", end: () => "+=" + dist(), pin: true, scrub: 0.8, invalidateOnRefresh: true } });
      $$(".xCard", strip).forEach(card => {
        const im = $("img", card);
        if (im) gsap.fromTo(im, { xPercent: rtl() ? 8 : -8 }, { xPercent: rtl() ? -8 : 8, ease: "none", scrollTrigger: { trigger: card, containerAnimation: tween, start: "left right", end: "right left", scrub: true } });
        gsap.from(card, { rotateY: rtl() ? -18 : 18, opacity: 0.2, scale: 0.92, ease: "none", scrollTrigger: { trigger: card, containerAnimation: tween, start: rtl() ? "right 0%" : "left 100%", end: rtl() ? "right 40%" : "left 60%", scrub: true } });
      });
      const bar = $(".xTrackBar i", view);
      if (bar) gsap.to(bar, { scaleX: 1, ease: "none", scrollTrigger: { trigger: track, start: "top top", end: () => "+=" + dist(), scrub: true } });
    }

    // statement: each word lights up as you read down
    $$(".xWords", view).forEach(el => {
      const words = split(el, "words");
      if (words) gsap.fromTo(words, { opacity: 0.12 }, { opacity: 1, ease: "none", stagger: 0.1, scrollTrigger: { trigger: el, start: "top 80%", end: "bottom 50%", scrub: true } });
    });

    // lens: pinned while the 3D camera turns, flashes and we dive into the lens
    const lensSec = $(".xLens", view);
    if (lensSec) {
      sts.lens = gsap.timeline({ scrollTrigger: { trigger: lensSec, start: "top top", end: "+=160%", pin: true, scrub: true, onUpdate: s => { if (world) world.setLens(s.progress); } } })
        .from(".xLens .xLensTxt > *", { y: 60, opacity: 0, stagger: 0.05, duration: 0.2 }, 0)
        .to(".xLens .xLensTxt", { opacity: 0, y: -40, duration: 0.15 }, 0.42)
        .to(".xLens .xFlash", { opacity: 0.85, duration: 0.02 }, 0.5)
        .to(".xLens .xFlash", { opacity: 0, duration: 0.035 }, 0.52)
        .to(".xLens .xIris", { opacity: 1, duration: 0.2 }, 0.8).scrollTrigger;
      sts.appr = ScrollTrigger.create({ trigger: lensSec, start: "top bottom", end: "top top", onUpdate: s => { if (world) world.setApproach(s.progress); } });
    }

    // selected work: photos float at different depths and lean toward the mouse
    const picks = $$(".xPick", view);
    picks.forEach((p, i) => {
      const d = parseFloat(p.dataset.depth || 1);
      const amp = mobile ? 40 : 140;
      gsap.fromTo(p, { y: amp * d }, { y: -amp * d, ease: "none", scrollTrigger: { trigger: p.closest("section"), start: "top bottom", end: "bottom top", scrub: true } });
      gsap.from($(".ph", p), { opacity: 0, scale: 0.86, duration: 1.4, ease: "expo.out", scrollTrigger: { trigger: p, start: "top 95%" } });
    });
    if (fine && picks.length) {
      const sec = picks[0].closest("section");
      const qs = picks.map(p => ({ d: parseFloat(p.dataset.depth || 1), x: gsap.quickTo($(".ph", p), "x", { duration: 1, ease: "power3" }), y: gsap.quickTo($(".ph", p), "y", { duration: 1, ease: "power3" }) }));
      sec.addEventListener("pointermove", e => { const nx = e.clientX / innerWidth - 0.5, ny = e.clientY / innerHeight - 0.5; qs.forEach(q => { q.x(nx * -40 * q.d); q.y(ny * -30 * q.d); }); });
    }

    // 3D world (lazy: loads after the page is on screen)
    const visible = { hero: true, lens: false };
    function activeCheck() {
      if (!world) return;
      const r1 = hero.getBoundingClientRect(), r2 = lensSec ? lensSec.getBoundingClientRect() : { top: 1e9, bottom: -1e9 };
      visible.hero = r1.bottom > 0 && r1.top < innerHeight; visible.lens = r2.bottom > 0 && r2.top < innerHeight;
      world.setActive(visible.hero || visible.lens);
    }
    ScrollTrigger.create({ trigger: hero, start: "top bottom", end: "bottom top", onToggle: () => activeCheck() });
    ScrollTrigger.create({ start: 0, end: "max", onUpdate: () => activeCheck() });
    if (window.WebGLRenderingContext && location.protocol !== "file:") {
      const cv = document.createElement("canvas"); cv.id = "world"; cv.setAttribute("aria-hidden", "true");
      document.body.prepend(cv);
      worldPromise = import(new URL("assets/world3d.js", document.baseURI).href).then(m => {
        if (!document.body.contains(cv)) return;
        world = m.create(cv, { files: window.FX_FILES || [], sizes: window.SIZES || {}, mobile });
        document.body.classList.add("has3d");
        world.setHero(sts.hero ? sts.hero.progress : 0);
        if (sts.lens) world.setLens(sts.lens.progress);
        if (sts.appr) world.setApproach(sts.appr.progress);
        if (!introDone && $("#loader")) {
          world.intro(0);
          document.addEventListener("fx:open", () => gsap.to({ p: 0 }, { p: 1, duration: 2.4, ease: "expo.out", onUpdate() { world && world.intro(this.targets()[0].p); } }), { once: true });
        } else gsap.to({ p: 0 }, { p: 1, duration: 2, ease: "expo.out", onUpdate() { world && world.intro(this.targets()[0].p); } });
        activeCheck();
      }).catch(err => { cv.remove(); console.warn("3D off:", err && err.message); });
    }
    // mouse and touch move the 3D world; hovering/tapping a floating photo opens it
    const move = (x, y) => { if (world) world.pointer(x / innerWidth * 2 - 1, y / innerHeight * 2 - 1); };
    const onMove = e => {
      move(e.clientX, e.clientY);
      if (world && fine) { const f = world.pick(e.clientX, e.clientY); world._hover = !!f; hero.style.cursor = f ? "pointer" : ""; }
    };
    const onTouch = e => { const t0 = e.touches[0]; if (t0) move(t0.clientX, t0.clientY); };
    addEventListener("pointermove", onMove, { passive: true });
    addEventListener("touchmove", onTouch, { passive: true });
    const onClick = e => {
      if (!world || e.target.closest("a, button")) return;
      const f = world.pick(e.clientX, e.clientY);
      if (f && onPick) onPick(f);
    };
    hero.addEventListener("click", onClick);
    return () => { removeEventListener("pointermove", onMove); removeEventListener("touchmove", onTouch); };
  }

  let unbind = null;
  function init(view, page, opts = {}) {
    ctx = gsap.context(() => {
      common(view);
      if (page === "home") unbind = home(view, opts.pick);
    }, view);
    const oldRevert = ctx.revert.bind(ctx);
    ctx.revert = () => { if (unbind) { unbind(); unbind = null; } oldRevert(); };
    // images that load later change heights: re-measure
    let rt = 0;
    const later = () => { clearTimeout(rt); rt = setTimeout(() => ScrollTrigger.refresh(), 250); };
    $$("img", view).forEach(im => { if (!im.complete) im.addEventListener("load", later, { once: true }); });
    requestAnimationFrame(() => ScrollTrigger.refresh());
  }

  return { ok: true, init, kill, leave, enter, top, lock, intro, go };
})();
