/* Gaviotta Agency: the food & brand photography site. One long page, drawn from data.js; fx.js brings it to life. */
{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
let lang = "en";
try { if (localStorage.getItem("gs-lang") === "ar") lang = "ar"; } catch (e) {}
const ar = () => lang === "ar";
const t = k => (UI[k] ? UI[k][ar() ? 1 : 0] : k);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const CAP = {};
["food", "ads"].forEach(k => GALLERY[k].forEach(([f, en, a]) => { CAP[f] = [en, a]; }));
const cap = f => (CAP[f] ? CAP[f][ar() ? 1 : 0] : "");
const FOOD = GALLERY.food.map(g => g[0]), ADS = GALLERY.ads.map(g => g[0]);
const wa = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
const arr = `<span class="arr" aria-hidden="true">→</span>`;
const waIco = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>`;
const img = (f, { thumb = true, cls = "", alt, eager = false } = {}) => {
  const [w, h] = SIZES[f] || [427, 640];
  return `<img src="photos/${thumb ? "thumbs/" : ""}${f}.webp" width="${w}" height="${h}" alt="${esc(alt === undefined ? cap(f) : alt)}" class="${cls}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};
const ph = (f, o = {}) => `<div class="ph">${img(f, { ...o, cls: "cover " + (o.cls || "") })}</div>`;
const grid = files => `<div class="grid" data-files="${files.join(",")}">${files.map((f, i) => `<button class="shot" type="button" data-i="${i}"><span class="ph">${img(f)}</span><span class="cap">${esc(cap(f))}</span></button>`).join("")}</div>`;
window.FX_FILES = (() => { const out = [], max = Math.min(innerWidth, screen.width) < 760 ? 16 : 26; for (let i = 0; out.length < max && i < 30; i++) [FOOD[i], ADS[i], ADS[i + 15]].forEach(f => { if (f && !out.includes(f) && out.length < max) out.push(f); }); return out; })();

/* ---------- header and footer ---------- */
const NAV = [["services", "nServices"], ["work", "nWork"], ["process", "nProcess"], ["quote", "nContact"]];
function drawHeader() {
  $("#top").innerHTML = `<div class="bar">
    <a class="logo fLogo" href="#top-of-page" data-go="top" aria-label="${esc(t("brand"))}"><img src="logo-light.png" alt=""><span>AGENCY</span></a>
    <nav class="nav" aria-label="Main">${NAV.map(([id, k]) => `<a href="#${id}" data-go="${id}">${t(k)}</a>`).join("")}</nav>
    <a class="btn solid hBook" href="#quote" data-go="quote">${t("quote")}</a>
    <button class="lang" type="button" lang="${ar() ? "en" : "ar"}">${t("lang")}</button>
    <button class="menuBtn" type="button" aria-expanded="false" aria-controls="sheet" aria-label="${t("menu")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" stroke-width="1.8" fill="none"/></svg></button>
  </div>
  <div class="sheet" id="sheet" hidden>
    <h3>${t("brand")}</h3>${NAV.map(([id, k]) => `<a href="#${id}" data-go="${id}">${t(k)}</a>`).join("")}
    <div class="ctas"><a class="btn solid" href="#quote" data-go="quote">${t("quote")}</a></div>
  </div>`;
  const mb = $(".menuBtn"), sheet = $("#sheet");
  mb.onclick = () => { const o = sheet.hidden; sheet.hidden = !o; mb.setAttribute("aria-expanded", o); mb.setAttribute("aria-label", o ? t("close") : t("menu")); document.body.style.overflow = o ? "hidden" : ""; };
  $(".lang").onclick = () => { lang = ar() ? "en" : "ar"; try { localStorage.setItem("gs-lang", lang); } catch (e) {} switchLang(); };
}
function closeMenu() { const s = $("#sheet"); if (s && !s.hidden) { s.hidden = true; document.body.style.overflow = ""; $(".menuBtn").setAttribute("aria-expanded", "false"); } }
function drawFooter() {
  $("#foot").innerHTML = `<div class="band"><div class="wrap"><div class="fgrid">
    <div><img src="logo-light.png" alt="${esc(t("brand"))}"><p>${t("fLine")}</p><p style="margin-top:8px">${t("fBy")}</p></div>
    <div><h3>${t("brand")}</h3>${NAV.map(([id, k]) => `<a href="#${id}" data-go="${id}">${t(k)}</a>`).join("")}</div>
    <div><h3>${t("fStudio")}</h3><a href="${STUDIO_SITE}" rel="noopener" target="_blank">${t("fStudioGo")} ↗</a></div>
    <div><h3>${t("contact")}</h3><a href="${wa(t("helloBiz"))}" rel="noopener" target="_blank">${t("kWa")}: <span class="ltr">${PHONE_SHOWN}</span></a><a href="tel:+${WHATSAPP}">${t("kCall")}: <span class="ltr">${PHONE_SHOWN}</span></a><p>${t("where")}</p></div>
  </div><p class="fbase">© ${new Date().getFullYear()} ${t("brand")} · Gaviotta Studios</p></div></div>`;
}

/* ---------- the page ---------- */
function page() {
  const words = t("fMarq").split("|");
  const row = cls => `<div class="xRow xSkew ${cls}" aria-hidden="true"><div class="xRowIn">${[0, 1].map(() => `<span>${words.map(w => `<b>${esc(w)}</b><i>✦</i>`).join("")}</span>`).join("")}</div></div>`;
  const floats = ["hummus-table", "tinn-pour", "stacked", "kibbeh-overhead", "tinn-mango", "crispy-chicken"];
  const tiles = [["m1", "hummus-table"], ["m2", "mezze-served"], ["m3", "stacked"], ["m4", "tinn-croissant"]];
  const strip = ADS.slice(0, 12);
  const picks = ["alkiram-table", "tinn-cups", "fattoush-pickles", "rich-in-flavor", "rolls-overhead", "tinn-iced", "grilled-right"], depth = [1.1, 0.5, 1.6, 0.8, 1.3, 0.6, 1.0];
  return `<section class="xHero">
    <div class="xFloats" aria-hidden="true">${floats.map((f, i) => `<div class="xFl xFl${i}" data-speed="${[0.6, 1.2, 0.4, 0.9, 1.4, 0.7][i]}">${ph(f, { alt: "", eager: i < 3 })}</div>`).join("")}</div>
    <div class="xHeroIn">
      <p class="xKick">${t("fKick")}</p>
      <h1 class="xTitle"><span class="xT1">${t("fT1")}</span> <em class="xT2">${t("fT2")}</em></h1>
      <p class="xSub">${t("cP")}</p>
      <div class="ctas"><a class="btn solid" href="#quote" data-go="quote">${t("quote")}</a><a class="btn line" href="#work" data-go="work">${t("seeWork")}</a></div>
    </div>
    <p class="xHint">${t("hint")}</p>
    <div class="xScroll" aria-hidden="true"><span>${t("scroll")}</span><i></i></div>
    <div class="xVeil"></div>
  </section>
  <section class="xMarq">${row("")}${row("xAlt")}</section>
  <section class="band fDark" id="services"><div class="wrap"><div class="head"><div><span class="kicker">${t("cK")}</span><h2>${t("makeT")}</h2></div></div>
    <div class="fServ">${tiles.map(([k, f], i) => `<article class="fSv"><span class="fNo">${String(i + 1).padStart(2, "0")}</span>${ph(f)}<h3>${t(k + "t")}</h3><p>${t(k + "p")}</p></article>`).join("")}</div></div></section>
  <section class="xTrack" id="work"><div class="xTrackHead wrap"><span class="kicker">${t("tAds")}</span><h2>${t("workT")}</h2></div>
    <div class="xStrip" data-files="${strip.join(",")}">${strip.map((f, i) => `<button class="xCard" type="button" data-i="${i}">${ph(f, { alt: "" })}<span class="xNo">${String(i + 1).padStart(2, "0")}</span><span class="xCardT"><b>${esc(cap(f).replace(/^[^:]*:\s*/, ""))}</b><small>${esc(t("tAds"))}</small></span></button>`).join("")}</div>
    <div class="xTrackBar wrap" aria-hidden="true"><i></i></div>
  </section>
  <section class="band fDark xState"><div class="wrap"><span class="kicker">${t("whyT")}</span><p class="xWords">${t("fState")}</p></div></section>
  <section class="xLens"><div class="xLensTxt wrap"><span class="kicker">${t("lensK")}</span><h2 data-nofx>${t("fLensT")}</h2></div><div class="xFlash"></div><div class="xIris"></div></section>
  <section class="band xWork"><div class="wrap"><div class="xWorkHead"><span class="kicker">${t("tFood")}</span><h2>${t("selT")}</h2></div>
    <div class="xPicks" data-files="${picks.join(",")}">${picks.map((f, i) => `<button class="xPick xP${i}" type="button" data-i="${i}" data-depth="${depth[i]}"><span class="ph">${img(f)}</span><span class="cap">${esc(cap(f))}</span></button>`).join("")}</div>
  </div></section>
  <section class="band fDark" id="process"><div class="wrap">
    <div class="head"><div><span class="kicker">${t("whyT")}</span><h2>${t("stepsT")}</h2></div></div>
    <ol class="steps" style="--n:4">${["st1", "st2", "st3", "st4"].map(k => `<li><h3>${t(k + "t")}</h3><p>${t(k + "p")}</p></li>`).join("")}</ol>
    <div class="split fWhy"><ul class="why"><li>${t("w1")}</li><li>${t("w2")}</li><li>${t("w3")}</li></ul><div><h3>${t("getT")}</h3><ul class="get"><li>${t("g1")}</li><li>${t("g2")}</li><li>${t("g3")}</li></ul></div></div>
  </div></section>
  <section class="band fDark" id="gallery"><div class="wrap"><div class="head"><div><span class="kicker">${t("nWork")}</span><h2>${t("workT")}</h2></div></div>
    <div class="tabs" role="group"><button class="tab" type="button" data-c="food" aria-pressed="true">${t("tFood")}</button><button class="tab" type="button" data-c="ads" aria-pressed="false">${t("tAds")}</button></div>
    <div id="cw">${grid(FOOD)}</div><p class="note" id="cwNote" hidden>${t("foodNote")}</p></div></section>
  <section class="band fQuote" id="quote"><div class="wrap contactGrid">
    <div><span class="kicker">${t("quote")}</span><h2>${t("bizT")}</h2><p class="lead" style="margin-top:18px">${t("bizP")}</p>
      <div class="rows">
        <div><span>${t("kWa")}</span><a class="ltr" href="${wa(t("helloBiz"))}" rel="noopener" target="_blank">${PHONE_SHOWN}</a></div>
        <div><span>${t("kCall")}</span><a class="ltr" href="tel:+${WHATSAPP}">${PHONE_SHOWN}</a></div>
        <div><span>${t("kWhere")}</span><span style="color:inherit">${t("where")}</span></div>
      </div></div>
    <form id="bk" novalidate>
      ${fld("fName", t("fName"), `<input type="text" id="fName" autocomplete="name" required>`)}
      ${fld("fBiz", t("fBiz"), `<input type="text" id="fBiz" autocomplete="organization">`)}
      <fieldset><legend>${t("fNeed")}</legend><div class="checks">${["nMenu", "nSocial", "nAds", "nProducts"].map(k => `<label><input type="checkbox" value="${k}">${t(k)}</label>`).join("")}</div></fieldset>
      <div class="f2">${fld("fCnt", t("fCount"), `<input type="text" id="fCnt">`, true)}${fld("fWhen", t("fWhen"), `<input type="text" id="fWhen">`, true)}</div>
      ${fld("fMsg", t("fMsg"), `<textarea id="fMsg"></textarea>`, true)}
      <p class="err" id="fErr" role="alert"></p>
      <button class="btn solid" type="submit">${waIco}<span>${t("send")}</span></button>
      <p class="fnote">${t("formNote")}</p>
    </form></div></section>
  <section class="band cta"><div class="wrap ctaGrid"><div><h2>${t("fStudio")}</h2><p>${t("fBy")}</p></div>
    <div class="ctaBiz"><a class="btn line" href="${STUDIO_SITE}" rel="noopener" target="_blank">${t("fStudioGo")} ${arr}</a></div></div></section>`;
}
function fld(id, label, input, opt) { return `<div class="fld"><label for="${id}">${label}${opt ? ` <small>(${t("optional")})</small>` : ""}</label>${input}</div>`; }

function wire(el) {
  $$(".tab", el).forEach(b => b.onclick = () => {
    $$(".tab", el).forEach(o => o.setAttribute("aria-pressed", o === b));
    const box = $("#cw", el); box.innerHTML = grid(b.dataset.c === "ads" ? ADS : FOOD); fadeIn(box);
    $("#cwNote", el).hidden = b.dataset.c !== "ads";
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });
  const f = $("#bk", el);
  f.onsubmit = e => {
    e.preventDefault();
    const v = id => $("#" + id, f).value.trim(), name = v("fName");
    if (!name) { $("#fErr", f).textContent = t("needName"); $("#fName", f).focus(); return; }
    $("#fErr", f).textContent = "";
    const L = [t("helloBiz"), `${t("fName")}: ${name}`];
    if (v("fBiz")) L.push(`${t("fBiz")}: ${v("fBiz")}`);
    const need = $$(".checks input:checked", f).map(c => t(c.value));
    if (need.length) L.push(`${t("fNeed")} ${need.join(ar() ? "، " : ", ")}`);
    if (v("fCnt")) L.push(`${t("fCount")}: ${v("fCnt")}`);
    if (v("fWhen")) L.push(`${t("fWhen")} ${v("fWhen")}`);
    if (v("fMsg")) L.push(v("fMsg"));
    const url = wa(L.join("\n"));
    const w = window.open(url, "_blank"); if (w) w.opener = null; else location.href = url;
  };
}

/* in-page links glide to their section */
document.addEventListener("click", e => {
  const a = e.target.closest("[data-go]"); if (!a) return;
  e.preventDefault(); closeMenu();
  const id = a.dataset.go, el = id === "top" ? 0 : document.getElementById(id);
  FX.go(el);
});

/* ---------- photos fade in when loaded ---------- */
document.addEventListener("load", e => { if (e.target.tagName === "IMG" && e.target.closest(".ph")) e.target.classList.add("on"); }, true);
function fadeIn(root) { $$(".ph img", root).forEach(i => { if (i.complete && i.naturalWidth) i.classList.add("on"); }); }

/* ---------- lightbox ---------- */
const lb = $("#lb"), lbImg = $("#lbImg"), lbCap = $("#lbCap");
let lbList = [], lbI = 0;
function lbShow(i, fade) {
  lbI = (i + lbList.length) % lbList.length;
  const f = lbList[lbI], set = () => { lbImg.src = "photos/" + f + ".webp"; lbImg.alt = cap(f); lbCap.textContent = `${cap(f)} · ${lbI + 1} / ${lbList.length}`; };
  if (fade && !reduce) { lbImg.classList.add("dim"); setTimeout(() => { set(); lbImg.onload = () => lbImg.classList.remove("dim"); }, 160); }
  else set();
}
function openLb(list, i) {
  lbList = list;
  $("#lbPrev").setAttribute("aria-label", t("prev")); $("#lbNext").setAttribute("aria-label", t("next")); $("#lbClose").setAttribute("aria-label", t("close"));
  lbImg.classList.remove("dim"); lbShow(i, false); lb.showModal(); FX.lock(true);
}
document.addEventListener("click", e => {
  const s = e.target.closest(".shot, .xPick, .xCard[data-i]"); if (!s) return;
  openLb(s.closest("[data-files]").dataset.files.split(","), +s.dataset.i);
});
lb.addEventListener("close", () => FX.lock(false));
$("#lbPrev").onclick = () => lbShow(lbI - 1, true);
$("#lbNext").onclick = () => lbShow(lbI + 1, true);
$("#lbClose").onclick = () => lb.close();
lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
lb.addEventListener("keydown", e => { const d = ar() ? -1 : 1; if (e.key === "ArrowRight") lbShow(lbI + d, true); if (e.key === "ArrowLeft") lbShow(lbI - d, true); });
let sx0 = null;
lb.addEventListener("touchstart", e => { sx0 = e.touches[0].clientX; }, { passive: true });
lb.addEventListener("touchend", e => { if (sx0 === null) return; const dx = e.changedTouches[0].clientX - sx0; sx0 = null; if (Math.abs(dx) > 50) lbShow(lbI + ((dx < 0) !== ar() ? 1 : -1), true); });

/* ---------- drawing ---------- */
const view = $("#view");
function render() {
  FX.kill();
  document.documentElement.lang = lang;
  document.documentElement.dir = ar() ? "rtl" : "ltr";
  document.title = t("fTitle");
  drawHeader(); drawFooter();
  view.innerHTML = page();
  wire(view); fadeIn(view);
  document.body.dataset.page = "home";
  const cur = $("#cursor"); if (cur) cur.dataset.view = t("view");
  FX.init(view, "home", { pick: f => openLb(window.FX_FILES, Math.max(0, window.FX_FILES.indexOf(f))) });
}
function switchLang() {
  if (!FX.ok) { render(); return; }
  FX.leave(t("brand")).then(() => { render(); FX.top(); FX.enter(); });
}
const intro = document.documentElement.classList.contains("intro") && FX.ok;
if (!intro) { const l = $("#loader"); if (l) l.remove(); document.documentElement.classList.remove("intro"); }
render();
if (intro) FX.intro();
}
