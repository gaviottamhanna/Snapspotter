/* Gaviotta Studios: page builder. Every page is drawn here from the lists in data.js. */
{
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
let lang = "en";
try { if (localStorage.getItem("gs-lang") === "ar") lang = "ar"; } catch (e) {}
const ar = () => lang === "ar";
const t = k => (UI[k] ? UI[k][ar() ? 1 : 0] : k);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- small builders ---------- */
const CAP = {};
Object.values(GALLERY).forEach(list => list.forEach(([f, en, a]) => { CAP[f] = [en, a]; }));
const cap = f => (CAP[f] ? CAP[f][ar() ? 1 : 0] : "");
const S = id => SESSIONS.find(s => s.id === id);
const sx = s => s[lang];
const catName = id => { const c = CATS.find(c => c.id === id); return c ? c[lang] : ""; };
const catFiles = id => { const c = CATS.find(c => c.id === id); return c ? c.keys.flatMap(k => GALLERY[k].map(g => g[0])) : []; };
const allFiles = () => CATS.flatMap(c => catFiles(c.id));
const wa = text => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text)}`;
const waBook = extra => wa(t("hello") + " " + (extra || t("waDefault")));
const icon = (id, cls = "ico") => ICONS[id] ? `<svg class="${cls}" viewBox="0 0 48 48" aria-hidden="true">${ICONS[id]}</svg>` : "";
const arr = `<span class="arr" aria-hidden="true">→</span>`;
const waIco = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8s-.4-.1-.6.1-.7.8-.8 1-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 0 0 1.8-1.2 2.2 2.2 0 0 0 .2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>`;
const img = (f, { thumb = true, cls = "", alt, eager = false } = {}) => {
  const sz = SIZES[f] || [427, 640];
  return `<img class="${cls}" src="photos/${thumb ? "thumbs/" : ""}${f}.webp" width="${sz[0]}" height="${sz[1]}" alt="${esc(alt === undefined ? cap(f) : alt)}" ${eager ? "" : 'loading="lazy"'} decoding="async">`;
};
const ph = (f, o = {}) => `<div class="ph">${img(f, { ...o, cls: "cover " + (o.cls || "") })}</div>`;
const btnWa = (extra, cls = "solid") => `<a class="btn ${cls}" href="${waBook(extra)}" rel="noopener" target="_blank">${waIco}<span>${t("book")}</span></a>`;
const grid = files => `<div class="grid" data-files="${files.join(",")}">${files.map((f, i) => `<button class="shot" type="button" data-i="${i}"><span class="ph">${img(f)}</span><span class="cap">${esc(cap(f))}</span></button>`).join("")}</div>`;
const head = (k, h, p, tag = "h2") => `<div class="head"><div><span class="kicker">${k}</span><${tag}>${h}</${tag}></div>${p ? `<p class="lead">${p}</p>` : ""}</div>`;

/* ---------- header and footer ---------- */
function drawHeader(route) {
  const biz = route === "commercial" || (route === "contact" && location.hash.includes("business"));
  const book = biz
    ? `<a class="btn solid hBook" href="#/contact/business">${t("quote")}</a>`
    : `<a class="btn solid hBook" href="${waBook()}" rel="noopener" target="_blank">${t("bookShort")}</a>`;
  const on = r => (route === r ? ' class="on" aria-current="page"' : "");
  $("#top").innerHTML = `<div class="bar">
    <a class="logo" href="#/" aria-label="${esc(t("home"))}"><img class="lgDay" src="logo.png" alt=""><img class="lgNight" src="logo-light.png" alt=""></a>
    <nav class="nav" aria-label="Main">
      <div class="dd"><button class="ddBtn${route === "portraits" ? " on" : ""}" type="button" aria-expanded="false" aria-controls="ddP">${t("portraits")}<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" stroke-width="1.6"/></svg></button>
        <div class="ddPanel" id="ddP" hidden>${SESSIONS.map(s => `<a href="#/portraits/${s.id}">${img(s.card, { alt: "" })}<b>${esc(sx(s).name)}</b><small>${esc(sx(s).line)}</small></a>`).join("")}<a class="ddAll" href="#/portraits">${t("allSessions")} ${arr}</a></div></div>
      <a href="#/commercial"${on("commercial")}>${t("commercial")}</a>
      <a href="#/gallery"${on("gallery")}>${t("gallery")}</a>
      <a href="#/about"${on("about")}>${t("about")}</a>
      <a href="#/contact"${on("contact")}>${t("contact")}</a>
    </nav>
    ${book}
    <button class="lang" type="button" lang="${ar() ? "en" : "ar"}">${t("lang")}</button>
    <button class="menuBtn" type="button" aria-expanded="false" aria-controls="sheet" aria-label="${t("menu")}"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 6h14M3 10h14M3 14h14" stroke="currentColor" stroke-width="1.8" fill="none"/></svg></button>
  </div>
  <div class="sheet" id="sheet" hidden>
    <h3>${t("portraits")}</h3>${SESSIONS.map(s => `<a href="#/portraits/${s.id}">${esc(sx(s).name)}</a>`).join("")}<a href="#/portraits">${t("allSessions")}</a>
    <h3>${t("commercial")}</h3><a href="#/commercial">${t("btnCommercial")}</a>
    <h3>Gaviotta Studios</h3><a href="#/gallery">${t("gallery")}</a><a href="#/about">${t("about")}</a><a href="#/contact">${t("contact")}</a>
    <div class="ctas">${btnWa()}</div>
  </div>`;
  const dd = $(".ddBtn"), panel = $("#ddP"), mb = $(".menuBtn"), sheet = $("#sheet");
  dd.onclick = e => { e.stopPropagation(); const o = panel.hidden; panel.hidden = !o; dd.setAttribute("aria-expanded", o); };
  mb.onclick = () => { const o = sheet.hidden; sheet.hidden = !o; mb.setAttribute("aria-expanded", o); mb.setAttribute("aria-label", o ? t("close") : t("menu")); document.body.style.overflow = o ? "hidden" : ""; };
  $(".lang").onclick = () => { lang = ar() ? "en" : "ar"; try { localStorage.setItem("gs-lang", lang); } catch (e) {} route_(false); };
}
function closeMenus() {
  const p = $("#ddP"); if (p) { p.hidden = true; $(".ddBtn").setAttribute("aria-expanded", "false"); }
  const s = $("#sheet"); if (s && !s.hidden) { s.hidden = true; document.body.style.overflow = ""; }
}
document.addEventListener("click", e => { if (!e.target.closest(".dd")) { const p = $("#ddP"); if (p && !p.hidden) closeMenus(); } });
document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenus(); });

function drawFooter() {
  $("#foot").innerHTML = `<div class="band"><div class="wrap"><div class="fgrid">
    <div><img src="logo-light.png" alt="Gaviotta Studios"><p>${t("fLine")}</p></div>
    <div><h3>${t("portraits")}</h3>${SESSIONS.map(s => `<a href="#/portraits/${s.id}">${esc(sx(s).name)}</a>`).join("")}</div>
    <div><h3>Gaviotta Studios</h3><a href="#/commercial">${t("commercial")}</a><a href="#/gallery">${t("gallery")}</a><a href="#/about">${t("about")}</a><a href="#/contact">${t("contact")}</a></div>
    <div><h3>${t("contact")}</h3><a href="${waBook()}" rel="noopener" target="_blank">${t("kWa")}: <span class="ltr">${PHONE_SHOWN}</span></a><a href="tel:+${WHATSAPP}">${t("kCall")}: <span class="ltr">${PHONE_SHOWN}</span></a><a href="https://www.instagram.com/${INSTAGRAM}/" rel="noopener" target="_blank">${t("kIg")}: <span class="ltr">@${INSTAGRAM}</span></a><p>${t("where")}</p></div>
  </div><p class="fbase">© ${new Date().getFullYear()} Gaviotta Studios</p></div></div>`;
}

/* ---------- shared blocks ---------- */
const band = () => `<section class="band cta"><div class="wrap ctaGrid">
  <div><h2>${t("bandT")}</h2><p class="lead" style="margin-top:14px">${t("bandP")}</p><div class="ctas">${btnWa()}<a class="btn line" href="#/contact">${t("contact")}</a></div></div>
  <div class="ctaBiz"><p>${t("bandBiz")}</p><a class="btn line" href="#/contact/business">${t("quote")}</a></div></div></section>`;
const cards = (list, mini) => `<div class="cards${mini ? " mini" : ""}">${list.map(s => `<a class="card" href="#/portraits/${s.id}">${ph(s.card)}${mini ? "" : icon(s.id)}<h3>${esc(sx(s).name)}</h3>${mini ? "" : `<p class="soft">${esc(sx(s).line)}</p><span class="link">${t("see")} ${arr}</span>`}</a>`).join("")}</div>`;
const steps = (keys, n) => `<ol class="steps" style="--n:${n}">${keys.map(k => `<li><h3>${t(k + "t")}</h3><p>${t(k + "p")}</p></li>`).join("")}</ol>`;

/* ---------- pages ---------- */
const PAGES = {
home() {
  const frames = [...SESSIONS.map(s => [s.card, sx(s).name, sx(s).line, "#/portraits/" + s.id]), ["hummus-table", t("btnCommercial"), t("d2p"), "#/commercial"]];
  const words = [...SESSIONS.map(s => sx(s).name), catName("food") || t("commercial")];
  const row = cls => `<div class="xRow xSkew ${cls}" aria-hidden="true"><div class="xRowIn">${[0, 1].map(() => `<span>${words.map(w => `<b>${esc(w)}</b><i>✦</i>`).join("")}</span>`).join("")}</div></div>`;
  const floats = ["couple-3", "baby-2", "family-17", "grad-1", "hummus-table", "kids-13"];
  const picks = PICKS.slice(0, 7), depth = [1.1, 0.5, 1.6, 0.8, 1.3, 0.6, 1.0];
  return [`<section class="xHero">
    <div class="xFloats" aria-hidden="true">${floats.map((f, i) => `<div class="xFl xFl${i}" data-speed="${[0.6, 1.2, 0.4, 0.9, 1.4, 0.7][i]}">${ph(f, { alt: "", eager: i < 3 })}</div>`).join("")}</div>
    <div class="xHeroIn">
      <p class="xKick">${t("xKick")}</p>
      <h1 class="xTitle"><span class="xT1">${t("xT1")}</span> <em class="xT2">${t("xT2")}</em></h1>
      <p class="xSub">${t("xSub")}</p>
      <div class="ctas"><a class="btn solid" href="#/portraits">${t("btnPortraits")}</a><a class="btn line" href="#/commercial">${t("btnCommercial")}</a></div>
    </div>
    <p class="xHint">${t("hint")}</p>
    <div class="xScroll" aria-hidden="true"><span>${t("scroll")}</span><i></i></div>
    <div class="xVeil"></div>
  </section>
  <section class="xMarq">${row("")}${row("xAlt")}</section>
  <section class="band" style="padding-top:clamp(40px,6vw,80px)"><div class="wrap doors">
    <a class="door" href="#/portraits">${ph("family-17")}<div class="txt"><span class="kicker">${t("d1k")}</span><h2>${t("d1t")}</h2><p class="soft">${t("d1p")}</p><span class="link">${t("d1a")} ${arr}</span></div></a>
    <a class="door biz" href="#/commercial">${ph("stacked")}<div class="txt"><span class="kicker" style="color:var(--coral)">${t("d2k")}</span><h2>${t("d2t")}</h2><p class="soft">${t("d2p")}</p><span class="link">${t("d2a")} ${arr}</span></div></a>
  </div></section>
  <section class="xTrack"><div class="xTrackHead wrap"><span class="kicker">${t("rangeK")}</span><h2>${t("rangeT")}</h2></div>
    <div class="xStrip">${frames.map(([f, n, l, h], i) => `<a class="xCard" href="${h}">${ph(f, { alt: "" })}<span class="xNo">${String(i + 1).padStart(2, "0")}</span><span class="xCardT"><b>${esc(n)}</b><small>${esc(l)}</small></span></a>`).join("")}</div>
    <div class="xTrackBar wrap" aria-hidden="true"><i></i></div>
  </section>
  <section class="band xState"><div class="wrap"><span class="kicker">${t("aboutK")}</span><p class="xWords">${t("aboutP1")}</p><a class="link" href="#/about">${t("meet")} ${arr}</a></div></section>
  <section class="xLens"><div class="xLensTxt wrap"><span class="kicker">${t("lensK")}</span><h2 data-nofx>${t("lensT")}</h2></div><div class="xFlash"></div><div class="xIris"></div></section>
  <section class="band xWork"><div class="wrap"><div class="xWorkHead"><span class="kicker">${t("workK")}</span><h2>${t("selT")}</h2><a class="link" href="#/gallery">${t("seeAll")} ${arr}</a></div>
    <div class="xPicks" data-files="${picks.join(",")}">${picks.map((f, i) => `<button class="xPick xP${i}" type="button" data-i="${i}" data-depth="${depth[i]}"><span class="ph">${img(f)}</span><span class="cap">${esc(cap(f))}</span></button>`).join("")}</div>
  </div></section>
  <section class="band tinted"><div class="wrap split">
    <div class="stack"><span class="kicker">${t("aboutK")}</span><h2>${t("aboutT")}</h2><p class="lead">${t("aboutP2")}</p><a class="link" href="#/about">${t("meet")} ${arr}</a></div>
    ${ph("studio-11")}</div></section>
  ${band()}`, null];
},
portraits() {
  return `<section class="band"><div class="wrap">${head(t("phK"), t("phT"), t("phP"), "h1")}${cards(SESSIONS)}</div></section>
  <section class="band tinted"><div class="wrap">${head(t("howK"), t("h2t"))}${steps(["h1", "h2", "h3"], 3)}</div></section>${band()}`;
},
session(id) {
  const s = S(id); if (!s) return PAGES.portraits();
  const x = sx(s), files = catFiles(s.cat).filter(f => f !== s.cover);
  const list = (h, items) => `<div><h3>${h}</h3><ul>${items.map(i => `<li>${esc(i)}</li>`).join("")}</ul></div>`;
  return `<section class="band"><div class="wrap">
    <a class="back" href="#/portraits"><span class="arr" aria-hidden="true">←</span>${t("back")}</a>
    <div class="split"><div class="stack">${icon(s.id)}<span class="kicker">${esc(x.name)}</span><h1>${esc(x.title)}</h1>${x.p.map(p => `<p class="lead">${esc(p)}</p>`).join("")}
      <div class="ctas">${btnWa(x.wa)}<a class="btn line" href="#/contact/${s.id}">${t("ask")}</a></div></div>
      ${ph(s.cover, { thumb: false, eager: true })}</div></div></section>
  <section class="band tinted"><div class="wrap lists">${list(t("ideasT"), x.ideas)}${list(t("bringT"), x.bring)}</div></section>
  <section class="band"><div class="wrap">${head(esc(x.name), t("galT"))}${grid(files)}<a class="link" href="#/gallery/${s.cat}">${t("inGallery")} ${arr}</a></div></section>
  <section class="band tinted"><div class="wrap"><h2 style="margin-bottom:28px">${t("otherT")}</h2>${cards(SESSIONS.filter(o => o.id !== id), true)}</div></section>${band()}`;
},
commercial() {
  const tiles = [["m1", "hummus-table"], ["m2", "mezze-served"], ["m3", "stacked"], ["m4", null]];
  return [`<div class="dark">
  <section class="band"><div class="wrap cHero"><div class="stack"><span class="kicker">${t("cK")}</span><h1>${t("cT")}</h1><p class="lead">${t("cP")}</p>
    <div class="ctas"><a class="btn solid" href="#/contact/business">${t("quote")}</a><a class="btn line" href="#work">${t("seeWork")}</a></div></div>
    ${ph("hummus-table", { thumb: false, eager: true })}</div></section>
  <section class="band" style="padding-top:0"><div class="wrap"><h2 style="margin-bottom:32px">${t("makeT")}</h2><div class="make">${tiles.map(([k, f]) => `<article>${f ? ph(f) : `<div class="ph empty">${icon("food")}</div>`}<h3>${t(k + "t")}</h3><p>${t(k + "p")}</p></article>`).join("")}</div></div></section>
  <section class="band" style="padding-top:0"><div class="wrap"><h2 style="margin-bottom:28px">${t("whyT")}</h2><ul class="why"><li>${t("w1")}</li><li>${t("w2")}</li><li>${t("w3")}</li></ul></div></section>
  <section class="band" style="padding-top:0"><div class="wrap"><h2 style="margin-bottom:28px">${t("stepsT")}</h2>${steps(["st1", "st2", "st3", "st4"], 4)}</div></section>
  <section class="band" id="work" style="padding-top:0"><div class="wrap"><h2 style="margin-bottom:24px">${t("workT")}</h2>
    <div class="tabs" role="group"><button class="tab" type="button" data-c="food" aria-pressed="true">${t("tFood")}</button><button class="tab" type="button" data-c="ads" aria-pressed="false">${t("tAds")}</button></div>
    <div id="cw">${grid(catFiles("food"))}</div><p class="note" id="cwNote" hidden>${t("foodNote")}</p></div></section>
  <section class="band" style="padding-top:0"><div class="wrap split"><div><h2 style="margin-bottom:18px">${t("getT")}</h2><ul class="get"><li>${t("g1")}</li><li>${t("g2")}</li><li>${t("g3")}</li></ul></div>
    <div class="stack"><h2>${t("bizT")}</h2><p class="lead">${t("bizP")}</p><div class="ctas"><a class="btn solid" href="#/contact/business">${t("quote")}</a><a class="btn line" href="${wa(t("hello") + " " + t("bizT"))}" rel="noopener" target="_blank">${waIco}<span>WhatsApp</span></a></div></div></div></section>
  </div>`, el => {
    $$(".tab", el).forEach(b => b.onclick = () => {
      $$(".tab", el).forEach(o => o.setAttribute("aria-pressed", o === b));
      swap($("#cw", el), grid(catFiles(b.dataset.c)));
      $("#cwNote", el).hidden = b.dataset.c !== "ads";
    });
    $('a[href="#work"]', el).onclick = e => { e.preventDefault(); $("#work").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); };
  }];
},
gallery(cat) {
  if (cat && !CATS.some(c => c.id === cat)) cat = "";
  const files = cat ? catFiles(cat) : allFiles();
  const tab = (id, name, n) => `<a class="tab" href="#/gallery${id ? "/" + id : ""}" aria-current="${(cat || "") === id}">${esc(name)} <small>${n}</small></a>`;
  return `<section class="band"><div class="wrap">${head(t("gallery"), cat ? esc(catName(cat)) : t("gT"), t("gP"), "h1")}
    <nav class="tabs" aria-label="${t("gallery")}">${tab("", t("all"), allFiles().length)}${CATS.map(c => tab(c.id, c[lang], catFiles(c.id).length)).join("")}</nav>
    ${grid(files)}</div></section>${band()}`;
},
about() {
  return `<section class="band"><div class="wrap split"><div class="stack"><span class="kicker">${t("aboutK")}</span><h1>${t("aboutT")}</h1><p class="lead">${t("aboutP1")}</p><p class="lead">${t("aboutP2")}</p><p class="lead">${t("aboutP3")}</p></div>${ph("studio-5", { thumb: false, eager: true })}</div></section>
  <section class="band" style="padding-top:0"><div class="wrap aboutPics">${ph("outdoor-6")}${ph("kids-15")}${ph("fattoush-table")}</div></section>
  <section class="band tinted"><div class="wrap split" style="align-items:start"><div class="stack"><h2>${t("whereT")}</h2><p class="lead">${t("where")}</p><p class="lead">${t("aboutP3")}</p></div>
    <div class="ctas" style="margin-top:0">${btnWa()}<a class="btn line" href="https://www.google.com/maps/search/?api=1&query=Rashaya+al+Wadi+Lebanon" rel="noopener" target="_blank">${t("map")}</a></div></div></section>${band()}`;
},
contact(param) {
  const biz = param === "business", pre = S(param) ? param : "";
  const opt = SESSIONS.map(s => `<option value="${s.id}"${s.id === pre ? " selected" : ""}>${esc(sx(s).name)}</option>`).join("");
  const fld = (id, label, input, opt) => `<div class="fld"><label for="${id}">${label}${opt ? ` <small>(${t("optional")})</small>` : ""}</label>${input}</div>`;
  return [`<section class="band"><div class="wrap contactGrid">
    <div><span class="kicker">${t("ctK")}</span><h1>${t("ctT")}</h1><p class="lead" style="margin-top:18px">${t("ctP")}</p>
      <div class="ctas">${btnWa()}</div>
      <div class="rows">
        <div><span>${t("kWa")}</span><a class="ltr" href="${waBook()}" rel="noopener" target="_blank">${PHONE_SHOWN}</a></div>
        <div><span>${t("kCall")}</span><a class="ltr" href="tel:+${WHATSAPP}">${PHONE_SHOWN}</a></div>
        <div><span>${t("kIg")}</span><a class="ltr" href="https://www.instagram.com/${INSTAGRAM}/" rel="noopener" target="_blank">@${INSTAGRAM}</a></div>
        <div><span>${t("kWhere")}</span><span style="color:inherit">${t("where")}</span></div>
      </div></div>
    <form id="bk" novalidate>
      <fieldset><legend>${t("fType")}</legend><div class="seg">
        <label><input type="radio" name="kind" value="p"${biz ? "" : " checked"}>${t("optP")}</label>
        <label><input type="radio" name="kind" value="b"${biz ? " checked" : ""}>${t("optB")}</label></div></fieldset>
      ${fld("fName", t("fName"), `<input type="text" id="fName" autocomplete="name" required>`)}
      <div id="pF" class="stack"${biz ? " hidden" : ""}>
        <div class="f2">${fld("fSes", t("fSession"), `<select id="fSes">${opt}</select>`)}${fld("fDate", t("fDate"), `<input type="date" id="fDate">`, true)}</div>
        ${fld("fPpl", t("fPeople"), `<input type="text" id="fPpl">`, true)}</div>
      <div id="bF" class="stack"${biz ? "" : " hidden"}>
        ${fld("fBiz", t("fBiz"), `<input type="text" id="fBiz" autocomplete="organization">`)}
        <fieldset><legend>${t("fNeed")}</legend><div class="checks">${["nMenu", "nSocial", "nAds", "nProducts"].map(k => `<label><input type="checkbox" value="${k}">${t(k)}</label>`).join("")}</div></fieldset>
        <div class="f2">${fld("fCnt", t("fCount"), `<input type="text" id="fCnt">`, true)}${fld("fWhen", t("fWhen"), `<input type="text" id="fWhen">`, true)}</div></div>
      ${fld("fMsg", t("fMsg"), `<textarea id="fMsg"></textarea>`, true)}
      <p class="err" id="fErr" role="alert"></p>
      <button class="btn solid" type="submit">${waIco}<span>${t("send")}</span></button>
      <p class="fnote">${t("formNote")}</p>
    </form></div></section>`, el => {
    const f = $("#bk", el);
    const kind = () => f.querySelector("input[name=kind]:checked").value;
    $$("input[name=kind]", f).forEach(r => r.onchange = () => { $("#pF", f).hidden = kind() !== "p"; $("#bF", f).hidden = kind() !== "b"; });
    f.onsubmit = e => {
      e.preventDefault();
      const v = id => $("#" + id, f).value.trim(), name = v("fName");
      if (!name) { $("#fErr", f).textContent = t("needName"); $("#fName", f).focus(); return; }
      $("#fErr", f).textContent = "";
      const L = [t("hello"), `${t("fName")}: ${name}`];
      if (kind() === "p") {
        L.push(`${t("fSession")}: ${sx(S(v("fSes"))).name}`);
        if (v("fDate")) L.push(`${t("fDate")}: ${v("fDate")}`);
        if (v("fPpl")) L.push(`${t("fPeople")}: ${v("fPpl")}`);
      } else {
        if (v("fBiz")) L.push(`${t("fBiz")}: ${v("fBiz")}`);
        const need = $$(".checks input:checked", f).map(c => t(c.value));
        if (need.length) L.push(`${t("fNeed")} ${need.join(ar() ? "، " : ", ")}`);
        if (v("fCnt")) L.push(`${t("fCount")}: ${v("fCnt")}`);
        if (v("fWhen")) L.push(`${t("fWhen")} ${v("fWhen")}`);
      }
      if (v("fMsg")) L.push(v("fMsg"));
      const url = wa(L.join("\n"));
      const w = window.open(url, "_blank"); if (w) w.opener = null; else location.href = url;
    };
  }];
}
};

/* ---------- the photo film ---------- */
const SCENE = 4400;
FILM.forEach(f => { const im = new Image(); im.src = "photos/" + f[0] + ".webp"; });
function mountFilm(slot) {
  slot.replaceWith(document.importNode($("#tplCam").content, true));
  const cam = $("#view .cam");
  cam.setAttribute("aria-label", t("film"));
  const shot = $(".camShot", cam), bars = $$(".bars b", cam), playBtn = $(".camPlay", cam);
  const FADE = 450;
  let filmT = 0, last = 0, playing = !reduce, inView = true, shown = -1, alive = true, c3 = null;
  const flash = $(".flash", cam), SNAP = 1500;
  const text = () => {
    const i = Math.floor(filmT / SCENE) % FILM.length;
    $(".camNo", cam).textContent = (i + 1) + " / " + FILM.length;
    $(".camName", cam).textContent = catName(FILM[i][1]);
    shot.alt = cap(FILM[i][0]);
    playBtn.setAttribute("aria-label", playing ? t("pause") : t("play"));
    $(".camIcon", cam).setAttribute("d", playing ? "M7 5h4v14H7zM13 5h4v14h-4z" : "M8 5v14l11-7z");
  };
  const draw = () => {
    const i = Math.floor(filmT / SCENE) % FILM.length, tt = filmT % SCENE;
    if (i !== shown) { shown = i; shot.src = "photos/" + FILM[i][0] + ".webp"; text(); }
    shot.style.opacity = reduce ? 1 : Math.min(1, tt / FADE, (SCENE - tt) / FADE).toFixed(3);
    shot.style.transform = reduce ? "" : `scale(${(1 + 0.06 * tt / SCENE).toFixed(4)})`;
    bars.forEach((b, j) => { b.style.width = j < i ? "100%" : j > i ? "0" : (tt / SCENE * 100).toFixed(1) + "%"; });
    if (c3) {
      cam.classList.toggle("photo", tt >= SNAP);
      flash.style.opacity = tt >= SNAP && tt < SNAP + 420 ? (0.7 * (1 - (tt - SNAP) / 420)).toFixed(3) : 0;
      c3.draw(i, tt, filmT);
    }
  };
  const tick = now => {
    cam._running = alive && playing && inView;
    if (!cam._running) { last = 0; return; }
    if (last) filmT = (filmT + Math.min(now - last, 100)) % (SCENE * FILM.length);
    last = now; draw(); requestAnimationFrame(tick);
  };
  const go = () => { last = 0; if (alive && playing && inView) requestAnimationFrame(tick); };
  playBtn.onclick = () => { playing = !playing; text(); go(); };
  const io = new IntersectionObserver(es => { inView = es[0].isIntersecting; go(); });
  io.observe(cam);
  draw(); text(); go();
  // The real 3D camera (three.js) takes over once it has loaded. If it can't load
  // (old phone, no WebGL, "reduce motion", or opened as a file), the photo film simply stays.
  if (!reduce && window.WebGLRenderingContext && location.protocol !== "file:") {
    import(new URL("assets/cam3d.js", document.baseURI).href).then(m => {
      if (!alive) return;
      c3 = m.create(cam, FILM.map(f => "photos/" + f[0] + ".webp"));
      cam.classList.add("is3d"); draw();
    }).catch(() => { c3 = null; cam.classList.remove("is3d", "photo"); });
  }
  return () => { alive = false; io.disconnect(); if (c3) { c3.dispose(); c3 = null; } };
}

/* ---------- swapping a grid with a short fade ---------- */
function swap(box, html) {
  const g = $(".grid", box);
  if (reduce || !g) { box.innerHTML = html; fadeIn(box); return; }
  g.classList.add("swap");
  setTimeout(() => { box.innerHTML = html; const n = $(".grid", box); n.classList.add("swap"); fadeIn(box); requestAnimationFrame(() => requestAnimationFrame(() => n.classList.remove("swap"))); }, 180);
}

/* ---------- 3D tilt: cards lean toward the mouse (computers only) ---------- */
if (!reduce && matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const SEL = ".door, .card, .frame, .make article, .aboutPics .ph, .split > .ph, .cHero > .ph";
  let cur = null;
  document.addEventListener("pointermove", e => {
    const el = e.target.closest && e.target.closest(SEL);
    if (cur && cur !== el) { cur.style.transform = ""; cur.classList.remove("tilt"); cur = null; }
    if (!el) return;
    cur = el; el.classList.add("tilt");
    const r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    const max = r.width > 500 ? 4 : 8;
    el.style.transform = `perspective(1000px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg) translateZ(0)`;
    el.style.setProperty("--gx", (x + 0.5) * 100 + "%"); el.style.setProperty("--gy", (y + 0.5) * 100 + "%");
  }, { passive: true });
  document.addEventListener("pointerleave", () => { if (cur) { cur.style.transform = ""; cur.classList.remove("tilt"); cur = null; } });
}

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
document.addEventListener("click", e => {
  const s = e.target.closest(".shot, .xPick"); if (!s) return;
  openLb(s.closest("[data-files]").dataset.files.split(","), +s.dataset.i);
});
function openLb(list, i) {
  lbList = list;
  $("#lbPrev").setAttribute("aria-label", t("prev")); $("#lbNext").setAttribute("aria-label", t("next")); $("#lbClose").setAttribute("aria-label", t("close"));
  lbImg.classList.remove("dim"); lbShow(i, false); lb.showModal();
  FX.lock(true);
}
lb.addEventListener("close", () => FX.lock(false));
$("#lbPrev").onclick = () => lbShow(lbI - 1, true);
$("#lbNext").onclick = () => lbShow(lbI + 1, true);
$("#lbClose").onclick = () => lb.close();
lb.addEventListener("click", e => { if (e.target === lb) lb.close(); });
lb.addEventListener("keydown", e => {
  const d = ar() ? -1 : 1;
  if (e.key === "ArrowRight") lbShow(lbI + d, true);
  if (e.key === "ArrowLeft") lbShow(lbI - d, true);
});
let sx0 = null;
lb.addEventListener("touchstart", e => { sx0 = e.touches[0].clientX; }, { passive: true });
lb.addEventListener("touchend", e => {
  if (sx0 === null) return; const dx = e.changedTouches[0].clientX - sx0; sx0 = null;
  if (Math.abs(dx) > 50) lbShow(lbI + ((dx < 0) !== ar() ? 1 : -1), true);
});

/* ---------- photos that float in the 3D world (a mix of every kind of shoot) ---------- */
window.FX_FILES = (() => {
  const lists = CATS.map(c => catFiles(c.id)), out = [], max = Math.min(innerWidth, screen.width) < 760 ? 16 : 26;
  for (let i = 0; out.length < max && i < 20; i++) lists.forEach(l => { if (l[i] && !out.includes(l[i]) && out.length < max) out.push(l[i]); });
  return out;
})();

/* ---------- router ---------- */
const view = $("#view");
let stop = null, first = true;
function parse() {
  const p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (p[0] === "portraits" && p[1]) return ["session", p[1], "portraits"];
  if (["portraits", "commercial", "gallery", "about", "contact"].includes(p[0])) return [p[0], p[1], p[0]];
  return ["home", null, "home"];
}
function title(page, arg) {
  const n = page === "session" && S(arg) ? sx(S(arg)).name : page === "home" ? "" : t(page);
  return n ? `${n} · Gaviotta Studios` : `Gaviotta Studios · ${t("where")}`;
}
function render(page, arg, route) {
  if (stop) { stop(); stop = null; }
  FX.kill();
  closeMenus();
  document.documentElement.lang = lang;
  document.documentElement.dir = ar() ? "rtl" : "ltr";
  drawHeader(route); drawFooter();
  const out = PAGES[page](arg), html = Array.isArray(out) ? out[0] : out, after = Array.isArray(out) ? out[1] : null;
  view.innerHTML = html;
  if (after) stop = after(view) || null;
  fadeIn(view);
  document.title = title(page, arg);
  document.body.dataset.page = page;
  const cur = $("#cursor"); if (cur) cur.dataset.view = t("view");
  FX.init(view, page, { pick: f => openLb(window.FX_FILES, Math.max(0, window.FX_FILES.indexOf(f))) });
}
function route_(scroll = true) {
  if (/^#(?!\/)/.test(location.hash) && location.hash.length > 1) return; // in-page anchors
  const [page, arg, route] = parse();
  if (first) {
    first = false;
    const intro = document.documentElement.classList.contains("intro") && FX.ok;
    if (!intro) { const l = $("#loader"); if (l) l.remove(); document.documentElement.classList.remove("intro"); }
    render(page, arg, route);
    if (intro) FX.intro();
    return;
  }
  if (!FX.ok) { render(page, arg, route); if (scroll) { scrollTo(0, 0); view.focus({ preventScroll: true }); } return; }
  const label = page === "home" ? "Gaviotta" : title(page, arg).split(" · ")[0];
  FX.leave(label).then(() => {
    render(page, arg, route);
    if (scroll) { FX.top(); view.focus({ preventScroll: true }); }
    FX.enter();
  });
}
addEventListener("hashchange", () => route_(true));
route_();
}
