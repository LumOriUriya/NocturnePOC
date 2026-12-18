// NOCTURNE page behaviour: wording, header, motion switch, fleet (pinned slot-roll + phone carousel), how-it-works line, map, booking form.
(function () {
  const I = window.I18N, t = I.t, esc = I.esc, html = document.documentElement, $ = (id) => document.getElementById(id);
  I.apply(); I.selects();
  document.title = t("title");
  document.querySelector('meta[name="description"]').content = t("desc");
  const DB = window.DB, H = { apikey: DB.key, Authorization: "Bearer " + DB.key };
  const money = new Intl.NumberFormat(I.locale, { style: "currency", currency: "ILS", maximumFractionDigits: 0 });
  const num = new Intl.NumberFormat(I.locale, { maximumFractionDigits: 1 });
  const desk = matchMedia("(min-width: 900px) and (min-aspect-ratio: 1/1)");

  // ---------- header: transparent over film A, solid after it; phone menu ----------
  const hdr = $("hdr"), filmA = $("drive"), burger = $("burger"), nav = $("nav");
  function hdrState() { hdr.classList.toggle("solid", html.dataset.motion === "off" ? scrollY > 40 : filmA.getBoundingClientRect().bottom <= 72); }
  addEventListener("scroll", hdrState, { passive: true }); hdrState();
  function menu(open) { burger.setAttribute("aria-expanded", String(open)); nav.classList.toggle("open", open); burger.setAttribute("aria-label", t(open ? "close" : "menu")); }
  burger.onclick = () => menu(burger.getAttribute("aria-expanded") !== "true");
  nav.addEventListener("click", (e) => { if (e.target.closest("a")) menu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && nav.classList.contains("open")) { menu(false); burger.focus(); } });

  // ---------- motion switch (persisted; defaults to off under prefers-reduced-motion) ----------
  const mb = $("motionBtn");
  const mLabel = () => (mb.textContent = t(html.dataset.motion === "off" ? "motionOn" : "motionOff"));
  mb.onclick = () => {
    html.dataset.motion = html.dataset.motion === "off" ? "on" : "off";
    try { localStorage.setItem("siteMotion", html.dataset.motion); } catch (e) {}
    mLabel(); hdrState(); fleetLayout(); document.dispatchEvent(new Event("motionchange")); document.dispatchEvent(new Event("relayout"));
  };
  mLabel();

  // ---------- fleet ----------
  let cars = window.CARS.slice(), cat = "all", active = cars[0].slug, fleetNear = false;
  const carName = (c) => (c.name && (c.name[I.lang] || c.name.en)) || c.slug;
  const visible = () => cars.filter((c) => c.available !== false && (cat === "all" || c.category === cat));
  const img = (c) => (/^f\d$/.test(c.image) ? c.image : "f1");
  const imgSrc = (c, w) => (/^https:/.test(c.image) ? c.image : `img/${img(c)}-${w}.webp`);
  const altOf = (c) => { const k = "carAlt_" + c.slug, v = t(k); return v === k ? carName(c) : v; };
  function specsHtml(c) {
    return `<div><dt>${esc(t("s0100"))}</dt><dd><bdi>${esc(t("secs", { v: num.format(c.zero_to_100) }))}</bdi></dd></div>
      <div><dt>${esc(t("sHp"))}</dt><dd><bdi>${esc(t("hp", { v: num.format(c.hp) }))}</bdi></dd></div>
      <div><dt>${esc(t("sSeats"))}</dt><dd><bdi>${esc(c.seats)}</bdi></dd></div>
      <div><dt>${esc(t("sDay"))}</dt><dd><bdi>${esc(money.format(c.price_day))}</bdi></dd></div>`;
  }
  function renderPills() {
    const cats = ["all", ...window.CATEGORIES.filter((k) => cars.some((c) => c.category === k))];
    $("pills").innerHTML = cats.map((k) => `<button type="button" data-cat="${k}" aria-pressed="${k === cat}">${esc(t(k === "all" ? "catAll" : "cat" + k))}</button>`).join("");
  }
  function renderFleet() {
    const v = visible();
    if (!v.some((c) => c.slug === active) && v.length) active = v[0].slug;
    $("fleetEmpty").hidden = v.length > 0;
    $("names").innerHTML = v.map((c) => { const on = c.slug === active, n = esc(carName(c));
      return `<li><button class="name" type="button" data-slug="${esc(c.slug)}" aria-pressed="${on}" tabindex="${on ? 0 : -1}" lang="en" dir="ltr"><span class="sr-only">${n}</span><span class="slot" aria-hidden="true"><span class="reel" data-pos="${on ? 1 : 0}"><span>${n}</span><span>${n}</span><span>${n}</span></span></span></button></li>`; }).join("");
    $("panelImg").innerHTML = v.map((c) => `<img data-src="${imgSrc(c, 1920)}" data-srcset="${/^https:/.test(c.image) ? "" : `img/${img(c)}-960.webp 960w, img/${img(c)}-1920.webp 1920w, img/${img(c)}-3840.webp 3840w`}" sizes="(min-width: 1500px) 800px, 56vw" alt="${esc(altOf(c))}" data-slug="${esc(c.slug)}" class="${c.slug === active ? "on" : ""}" width="3840" height="2160" decoding="async" />`).join("");
    $("rail").innerHTML = v.map((c) => `<li><img data-src="${imgSrc(c, 960)}" data-srcset="${/^https:/.test(c.image) ? "" : `img/${img(c)}-960.webp 960w, img/${img(c)}-1920.webp 1920w`}" sizes="86vw" alt="${esc(altOf(c))}" width="3840" height="2160" loading="lazy" decoding="async" />
      <h3 lang="en" dir="ltr">${esc(carName(c))}</h3><dl class="specs">${specsHtml(c)}</dl>
      <a class="btn btn-ice" href="#book" data-book="${esc(c.slug)}">${esc(t("bookCar", { name: carName(c) }))}</a></li>`).join("");
    panel();
    fleetLayout();
    if (fleetNear) showImgs();
  }
  function showImgs() { document.querySelectorAll("#fleet img[data-src]").forEach((im) => { if (im.dataset.srcset) im.srcset = im.dataset.srcset; im.src = im.dataset.src; im.removeAttribute("data-src"); }); }
  function panel() {
    const c = cars.find((x) => x.slug === active); if (!c) return;
    $("specs").innerHTML = specsHtml(c);
    const b = $("panelBook"); b.textContent = t("bookCar", { name: carName(c) }); b.dataset.book = c.slug;
  }
  // the slot-roll: grey → white rolls up into view; the old white rolls up and away, then resets below without a transition
  function activate(slug, focus) {
    if (!visible().some((c) => c.slug === slug)) return;
    const prev = active; active = slug;
    document.querySelectorAll("#names .name").forEach((b) => {
      const on = b.dataset.slug === slug, reel = b.querySelector(".reel");
      b.setAttribute("aria-pressed", on); b.tabIndex = on ? 0 : -1;
      if (on && focus) b.focus({ preventScroll: true });
      if (on && reel.dataset.pos !== "1") {
        if (reel.dataset.pos === "2") { reel.classList.add("snap"); reel.dataset.pos = "0"; void reel.offsetHeight; reel.classList.remove("snap"); }
        reel.dataset.pos = "1";
      } else if (!on && b.dataset.slug === prev && prev !== slug) {
        reel.dataset.pos = "2";
        setTimeout(() => { if (reel.dataset.pos === "2") { reel.classList.add("snap"); reel.dataset.pos = "0"; void reel.offsetHeight; reel.classList.remove("snap"); } }, 650);
      }
    });
    document.querySelectorAll("#panelImg img").forEach((im) => im.classList.toggle("on", im.dataset.slug === slug));
    panel();
  }
  // pinned on desktop: one step per car; a click or a key scrolls to that car's step so scroll and choice agree
  const fleet = $("fleet");
  const pinned = () => desk.matches && html.dataset.motion !== "off";
  function fleetLayout() { fleet.style.setProperty("--steps", Math.max(0, visible().length - 1)); document.dispatchEvent(new Event("relayout")); }
  function stepTop(i) {
    const top = fleet.getBoundingClientRect().top + scrollY, range = fleet.offsetHeight - innerHeight, n = visible().length;
    return top + (n > 1 ? (range * (i + 0.5)) / n : 0);
  }
  function choose(slug, focus) {
    activate(slug, focus);
    if (pinned()) { const i = visible().findIndex((c) => c.slug === slug); scrollTo({ top: stepTop(i), behavior: html.dataset.motion === "off" ? "auto" : "smooth" }); lockUntil = performance.now() + 900; }
  }
  let lockUntil = 0;
  function onScrollFleet() {
    if (!pinned() || performance.now() < lockUntil) return;
    const r = fleet.getBoundingClientRect(), range = fleet.offsetHeight - innerHeight, v = visible();
    if (r.top > innerHeight || r.bottom < 0 || v.length < 2) return;
    const p = Math.min(0.9999, Math.max(0, -r.top / range)), i = Math.floor(p * v.length);
    if (v[i] && v[i].slug !== active) activate(v[i].slug);
  }
  addEventListener("scroll", onScrollFleet, { passive: true });
  $("names").addEventListener("click", (e) => { const b = e.target.closest(".name"); if (b) choose(b.dataset.slug); });
  $("names").addEventListener("keydown", (e) => {
    const v = visible(), i = v.findIndex((c) => c.slug === active); let j = null;
    if (e.key === "ArrowDown" || e.key === "ArrowRight") j = Math.min(v.length - 1, i + 1);
    if (e.key === "ArrowUp" || e.key === "ArrowLeft") j = Math.max(0, i - 1);
    if (e.key === "Home") j = 0;
    if (e.key === "End") j = v.length - 1;
    if (j !== null) { e.preventDefault(); choose(v[j].slug, true); }
  });
  $("pills").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    cat = b.dataset.cat;
    document.querySelectorAll("#pills button").forEach((x) => x.setAttribute("aria-pressed", x === b));
    renderFleet();
    if (pinned()) { const top = fleet.getBoundingClientRect().top + scrollY; if (scrollY > top) scrollTo({ top: stepTop(visible().findIndex((c) => c.slug === active)), behavior: "auto" }); }
  });
  document.addEventListener("click", (e) => {
    const a = e.target.closest("[data-book]"); if (!a) return;
    $("fCar").value = a.dataset.book; total();
  });
  desk.addEventListener ? desk.addEventListener("change", fleetLayout) : desk.addListener(fleetLayout);
  renderPills(); renderFleet();
  new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { fleetNear = true; showImgs(); } }, { rootMargin: "150% 0px" }).observe($("fleet"));

  // live cars from nocturne.cars (public read of available cars); the data.js copy stays if the table is not there yet
  fetch(`${DB.url}/rest/v1/cars?select=*&available=eq.true&order=sort`, { headers: Object.assign({ "Accept-Profile": DB.schema }, H) })
    .then((r) => (r.ok ? r.json() : null))
    .then((rows) => { if (Array.isArray(rows) && rows.length) { cars = rows; if (!cars.some((c) => c.slug === active)) active = cars[0].slug; renderPills(); renderFleet(); fillCars(); total(); } })
    .catch(() => {});

  // ---------- how it works: the line fills with scroll and lights each step ----------
  const steps = [...document.querySelectorAll("#steps li")], pfill = $("pfill"), sw = document.querySelector(".steps-wrap");
  function howTick() {
    if (html.dataset.motion === "off") { steps.forEach((s) => s.classList.add("lit")); return; }
    const r = sw.getBoundingClientRect(), mid = innerHeight * 0.62;
    const p = Math.min(1, Math.max(0, (mid - r.top) / r.height));
    pfill.style.height = (p * 100).toFixed(2) + "%";
    steps.forEach((s) => { const sr = s.getBoundingClientRect(); s.classList.toggle("lit", sr.top + 18 <= mid); });
  }
  addEventListener("scroll", howTick, { passive: true }); howTick();

  // ---------- pick-up map ----------
  const P = window.POINTS;
  const timeOf = (p) => t("t_" + p.key);
  $("pins").innerHTML = P.map((p) => {
    const name = t("pin_" + p.key), label = p.minutes ? t("pinAria", { name, time: timeOf(p) }) : t("pinAriaReq", { name });
    return `<button class="pin" type="button" data-key="${p.key}" style="left:${p.x}%;top:${p.y}%" aria-label="${esc(label)}" aria-pressed="false"><span class="dot"></span><span class="tip" aria-hidden="true" dir="${I.rtl ? "rtl" : "ltr"}"><b>${esc(name)}</b><span>${esc(t("deliv"))}: <bdi>${esc(timeOf(p))}</bdi></span></span></button>`;
  }).join("");
  $("legend").innerHTML = P.map((p) => `<li data-key="${p.key}"><b>${esc(t("pin_" + p.key))}</b><span><bdi>${esc(timeOf(p))}</bdi></span></li>`).join("");
  function pickPoint(key) {
    document.querySelectorAll(".pin").forEach((b) => b.setAttribute("aria-pressed", b.dataset.key === key));
    document.querySelectorAll("#legend li").forEach((li) => li.classList.toggle("on", li.dataset.key === key));
    if ($("fPick").value !== key) $("fPick").value = key;
  }
  $("pins").addEventListener("click", (e) => { const b = e.target.closest(".pin"); if (b) pickPoint(b.dataset.key); });
  // a tapped pin keeps its time showing on touch screens
  $("pins").addEventListener("pointerdown", (e) => { const b = e.target.closest(".pin"); document.querySelectorAll(".pin").forEach((x) => x.classList.toggle("show", x === b)); });

  // ---------- booking form → nocturne.bookings (anon insert only) ----------
  function fillCars() {
    const v = $("fCar").value || active;
    $("fCar").innerHTML = cars.filter((c) => c.available !== false).map((c) => `<option value="${esc(c.slug)}">${esc(carName(c))} (${esc(money.format(c.price_day))} / ${esc(t("sDay"))})</option>`).join("");
    if (cars.some((c) => c.slug === v)) $("fCar").value = v;
  }
  fillCars();
  $("fPick").innerHTML = P.map((p) => `<option value="${p.key}">${esc(t("pin_" + p.key))} (${esc(timeOf(p))})</option>`).join("");
  $("fPick").addEventListener("change", () => pickPoint($("fPick").value));
  pickPoint(P[0].key);
  const drv = $("fDriver");
  drv.onclick = () => { drv.setAttribute("aria-checked", drv.getAttribute("aria-checked") !== "true"); total(); };
  const iso = (d) => { const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 10); };
  const today = iso(new Date());
  $("fStart").min = today; $("fEnd").min = today;
  const days = () => {
    const a = $("fStart").value, b = $("fEnd").value; if (!a || !b) return null;
    const n = Math.round((Date.parse(b + "T12:00:00Z") - Date.parse(a + "T12:00:00Z")) / 864e5);
    return n >= 1 ? n : 0;
  };
  function total() {
    const c = cars.find((x) => x.slug === $("fCar").value), n = days(), withD = drv.getAttribute("aria-checked") === "true", DR = window.SITE.driverDay;
    $("totalV").classList.toggle("none", !c || !n);
    if (!c || n === null) { $("totalV").textContent = t("totalNone"); $("totalC").textContent = ""; return; }
    if (n === 0) { $("totalV").textContent = t("fBadDates"); $("totalC").textContent = ""; return; }
    const sum = n * (c.price_day + (withD ? DR : 0));
    $("totalV").innerHTML = `<bdi>${esc(money.format(sum))}</bdi>`;
    const d = n === 1 ? t("dayOne") : t("dayN", { n });
    $("totalC").innerHTML = `<bdi>${esc(withD ? t("totalCalcD", { days: d, price: money.format(c.price_day), driver: money.format(DR) }) : t("totalCalc", { days: d, price: money.format(c.price_day) }))}</bdi>`;
  }
  ["fCar", "fStart", "fEnd"].forEach((id) => $(id).addEventListener("input", total));
  $("fStart").addEventListener("change", () => { if ($("fStart").value) $("fEnd").min = $("fStart").value; total(); });
  $("fEnd").addEventListener("change", total);
  total();
  $("consentLabel").innerHTML = esc(t("fConsent")).replace("{privacy}", `<a href="privacy.html">${esc(t("privacyLink"))}</a>`);
  const form = $("form"), st = $("fStatus");
  function fieldErr(input, errId, msg) { input.setAttribute("aria-invalid", msg ? "true" : "false"); $(errId).textContent = msg || ""; return !msg; }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    st.textContent = ""; st.className = "status";
    const nameV = $("fName").value.trim(), email = $("fEmail").value.trim(), n = days();
    const ok = [
      fieldErr($("fStart"), "eStart", $("fStart").value ? "" : t("fReq")),
      fieldErr($("fEnd"), "eEnd", !$("fEnd").value ? t("fReq") : n === 0 ? t("fBadDates") : ""),
      fieldErr($("fName"), "eName", nameV ? "" : t("fReq")),
      fieldErr($("fEmail"), "eEmail", !email ? t("fReq") : /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? "" : t("fBadEmail")),
      fieldErr($("fConsent"), "eConsent", $("fConsent").checked ? "" : t("fNeedConsent")),
    ];
    if (ok.includes(false)) { form.querySelector('[aria-invalid="true"]').focus(); return; }
    const c = cars.find((x) => x.slug === $("fCar").value), withD = drv.getAttribute("aria-checked") === "true";
    const btn = $("fSend"); btn.disabled = true; btn.textContent = t("fSending");
    try {
      const r = await fetch(`${DB.url}/rest/v1/bookings`, {
        method: "POST",
        headers: Object.assign({ "Content-Profile": DB.schema, "Content-Type": "application/json", Prefer: "return=minimal" }, H),
        body: JSON.stringify({ car: c.slug, chauffeur: withD, pickup: $("fPick").value, start_date: $("fStart").value, end_date: $("fEnd").value, name: nameV, email, note: $("fNote").value.trim() || null, consent: true, est_total: n * (c.price_day + (withD ? window.SITE.driverDay : 0)), lang: I.lang }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); drv.setAttribute("aria-checked", "false"); fillCars(); pickPoint(P[0].key); total();
      st.textContent = t("fOk"); st.classList.add("ok");
    } catch (err) {
      st.textContent = t("fErr"); st.classList.add("bad");
    } finally { btn.disabled = false; btn.textContent = t("fSend"); }
  });
})();
