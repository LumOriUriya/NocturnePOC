// NOCTURNE films: every chapter is one screen with a plain looping video (film/loop AI video loops of each hold).
// Film A: four chapters (hero type, three headlines, the 480 -> 000 counter, chapter dots). Film B: the showroom line, the hood,
// then the last frame swept into black by a feathered light and the typed line, played by time when it arrives, not by scroll.
// Nothing follows the scroll. The hero autoplays; the others load one screen ahead and play only while on screen.
(function () {
  const I = window.I18N, html = document.documentElement;
  const motionOn = () => html.dataset.motion !== "off";
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
  const pad = (n) => String(Math.max(0, n)).padStart(3, "0");
  const scenes = [...document.querySelectorAll(".film .scene")];
  const vids = [...document.querySelectorAll(".film video.vid")], hero = vids[0];

  const seen = new Set();
  // play only once the browser has enough data, so a video that is still loading never shows as a stall
  const play = (v) => {
    if (v.readyState >= 3) { const p = v.play(); if (p && p.catch) p.catch(() => {}); return; }
    if (v._wantPlay) return;
    v._wantPlay = true;
    v.addEventListener("canplay", () => { v._wantPlay = false; if (motionOn() && seen.has(v)) { const p = v.play(); if (p && p.catch) p.catch(() => {}); } }, { once: true });
  };

  // ---------- hero type: "Drive the night." at about 13vw, split into two lines when one does not fit ----------
  const heroIn = document.getElementById("heroIn");
  function fitHero() {
    const vw = innerWidth, text = I.t("A1"), words = text.split(" ");
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;visibility:hidden;white-space:nowrap;font-size:100px";
    heroIn.style.setProperty("--hs", "100px"); heroIn.innerHTML = ""; heroIn.appendChild(probe);
    const width = (s) => { probe.textContent = s; return probe.getBoundingClientRect().width; };
    const max = vw * (portrait.matches ? 0.86 : 0.9), want = vw * 0.13;
    let lines = [text];
    if (width(text) * (want / 100) > max && words.length > 1) {
      let best = null;
      for (let i = 1; i < words.length; i++) { const a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), w = Math.max(width(a), width(b)); if (!best || w < best.w) best = { w, l: [a, b] }; }
      lines = best.l;
    }
    const wmax = Math.max(...lines.map(width));
    const fs = Math.min(want, (max / wmax) * 100);
    heroIn.innerHTML = lines.map((l) => `<span>${I.esc(l)}</span>`).join("");
    heroIn.style.setProperty("--hs", fs.toFixed(1) + "px");
  }
  fitHero();
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitHero);
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fitHero, 120); });

  // ---------- chapter dots (film A) ----------
  const aScenes = scenes.filter((s) => s.closest("#drive"));
  const dotsOl = document.querySelector("#dotsA ol");
  dotsOl.innerHTML = [1, 2, 3, 4].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.esc(I.t("stageN", { n: k, t: I.t("A" + k).replace("|", " ") }))}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  const current = (k) => dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
  current(1);
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    scrollTo({ top: aScenes[+b.dataset.k - 1].getBoundingClientRect().top + scrollY, behavior: motionOn() ? "smooth" : "auto" });
  });

  // ---------- counters: each chapter counts down from the previous chapter's value when it arrives ----------
  let lastCount = 480;
  function countTo(el) {
    const to = +el.dataset.to, from = lastCount; lastCount = to;
    if (el._done || !motionOn() || from === to) { el.textContent = pad(to); el._done = true; return; }
    el._done = true; const t0 = performance.now();
    const step = (now) => { const p = ss((now - t0) / 900); el.textContent = pad(Math.round(from + (to - from) * p)); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- the ink sweep and the typed line (film B's last chapter), by time on arrival ----------
  const ink = document.getElementById("ink"), black = document.getElementById("blackB"), typeLine = document.getElementById("typeLine");
  const typed = document.getElementById("typed"), rest = document.getElementById("rest"), caret = document.getElementById("caret");
  const lineTxt = I.t("line");
  const graphemes = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter(I.lang, { granularity: "grapheme" }).segment(lineTxt)].map((s) => s.segment) : Array.from(lineTxt);
  rest.textContent = lineTxt;
  let lineRan = false;
  function runLine() {
    if (lineRan) return; lineRan = true;
    if (!motionOn()) { black.classList.add("on"); typeLine.classList.add("on"); typed.textContent = lineTxt; rest.textContent = ""; caret.classList.add("off"); return; }
    const t0 = performance.now(), DIS = 1100, TYPE = 1900;
    ink.classList.add("on");
    const step = (now) => {
      const t = now - t0, d = clamp(t / DIS);
      ink.style.setProperty("--p", ss(d).toFixed(4));
      if (d >= 1) { black.classList.add("on"); ink.classList.remove("on"); typeLine.classList.add("on"); }
      const n = Math.round(graphemes.length * clamp((t - DIS - 150) / TYPE));
      typed.textContent = graphemes.slice(0, n).join(""); rest.textContent = graphemes.slice(n).join("");
      caret.classList.toggle("off", n >= graphemes.length);
      if (n < graphemes.length) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- loader: counts while the hero loop buffers, gone once it plays ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  hero.addEventListener("progress", () => {
    if (loader.classList.contains("done")) return;
    let p = 0; try { if (hero.buffered.length) p = Math.min(100, Math.round((hero.buffered.end(0) / 2) * 100)); } catch (e) {}
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
  });
  hero.addEventListener("playing", () => { ldN.textContent = "100"; ldBar.style.width = "100%"; loader.classList.add("done"); });
  if (!motionOn()) loader.classList.add("done");

  // ---------- one screen ahead -> preload; on screen -> play; off screen -> pause ----------
  const ahead = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting && motionOn() && v.preload !== "auto") { v.preload = "auto"; v.load(); }
  }), { rootMargin: "100% 0px" });
  const onScreen = new IntersectionObserver((es) => es.forEach((e) => {
    const v = e.target.querySelector("video");
    if (!v) return;
    if (e.isIntersecting && e.intersectionRatio > 0) { seen.add(v); if (motionOn()) play(v); } else { seen.delete(v); v.pause(); }
  }), { threshold: [0, 0.02] });
  // arrival (a third of the chapter on screen): the current dot, the counter, the typed line
  const arrive = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    const sc = e.target, k = +sc.dataset.k;
    if (k <= 4) { current(k); const c = sc.querySelector(".counter bdi"); if (c && k > 1) countTo(c); }
    if (sc.id === "lineScene") runLine();
  }), { threshold: 0.35 });
  vids.forEach((v) => ahead.observe(v));
  scenes.forEach((s) => { onScreen.observe(s); arrive.observe(s); });
  const kick = () => { if (motionOn()) seen.forEach((v) => { if (v.paused) play(v); }); };
  ["pointerdown", "touchstart", "keydown"].forEach((ev) => addEventListener(ev, kick, { passive: true }));

  document.addEventListener("motionchange", () => {
    if (!motionOn()) { vids.forEach((v) => v.pause()); return; }
    fitHero();
    vids.forEach((v) => { if (seen.has(v)) { if (v.preload !== "auto") { v.preload = "auto"; v.load(); } play(v); } });
  });
  if (!motionOn()) vids.forEach((v) => v.pause());

  window.NOCT_FILMS = { videos: () => vids.map((v) => ({ src: v.currentSrc, t: +v.currentTime.toFixed(2), paused: v.paused, rs: v.readyState })) };
})();
