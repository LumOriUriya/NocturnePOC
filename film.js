// NOCTURNE films: pinned canvases scrubbed by scroll, one rAF loop for both, a 4K still crossfading in at every hold.
// Film A (hero): hold 1, clip 1, hold 2, clip 2, hold 3, clip 3, hold 4.  Film B: hold 1, clip 4, hold 2, then the ink dissolve and the typed line.
// Each clip's last frames were morphed onto the next still (tools/frames.py), so the still lands on an identical frame.
// Every hold then crossfades into a living loop (<video>, film/loop: a AI video loop for the hero, the arriving clip's last 1.75 s
// ping-ponged for the others, tools/loops.py), so the scene never freezes; the still stays as poster and fallback.
// The playhead glides toward the scroll target with time-based easing, so a wheel notch never shows a jump.
(function () {
  const F = window.FILM, I = window.I18N, html = document.documentElement, N = F.frames;
  const portrait = matchMedia("(max-aspect-ratio: 1/1)");
  let kind = portrait.matches ? "m" : "d";
  const pad = (n, l = 3) => String(Math.max(0, n)).padStart(l, "0");
  const ss = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  // frames come in sprite atlases of 8 (GitHub Pages answers ~600 single-frame requests with 503s): 16 atlases per clip
  const PER = 8, NA = Math.ceil(N / PER);
  const GRID = { d: { cols: 2, w: 1920, h: 1080 }, m: { cols: 4, w: 608, h: 1080 } };
  // An atlas is kept as its compressed Blob (~1 MB). Only the atlases around the playhead are decoded, off the main thread,
  // into ImageBitmaps (createImageBitmap); the rest are closed again, so memory stays flat and drawing never decodes.
  const store = { d: {}, m: {} }; // store[kind][clip][atlas] = Blob
  for (const k of ["d", "m"]) for (let c = 1; c <= 4; c++) store[k][c] = new Array(NA);
  const url = (k, c, a) => `film/${k}/c${c}_a${pad(a, 2)}.webp`;
  const bmps = new Map(); // "k c a" -> ImageBitmap | "pending"
  const MAXB = { d: 9, m: 16 };
  const bkey = (k, c, a) => k + c + "_" + a;
  const gidx = (c, a) => (c - 1) * NA + a;
  let head = 0, headDir = 1; // global atlas index of the playhead, and its direction
  const has = (c, f) => { const b = bmps.get(bkey(kind, c, Math.floor((f - 1) / PER))); return !!b && b !== "pending"; };
  function warm(c, a) {
    if (a < 0 || a >= NA) return;
    const k = kind, key = bkey(k, c, a), blob = store[k][c][a];
    if (!blob || bmps.has(key)) return;
    bmps.set(key, "pending");
    // decode the atlas once, then cut it into one bitmap per frame (small GPU uploads per draw) and drop the atlas
    const g = GRID[k], n = Math.min(PER, N - a * PER);
    createImageBitmap(blob).then((A) => Promise.all([...Array(n).keys()].map((i) => createImageBitmap(A, (i % g.cols) * g.w, Math.floor(i / g.cols) * g.h, g.w, g.h))).then((fr) => { A.close(); return fr; }))
      .then((fr) => {
        if (bmps.get(key) !== "pending" || k !== kind) { fr.forEach((b) => b.close()); if (bmps.get(key) === "pending") bmps.delete(key); return; }
        bmps.set(key, fr); films.forEach((f) => (f.lastKey = "")); evict();
      }, () => bmps.delete(key));
  }
  function evict() {
    const ready = [...bmps.entries()].filter(([, b]) => b !== "pending");
    const max = MAXB[kind];
    if (ready.length <= max) return;
    ready.map(([key, b]) => { const m = key.match(/^(\w)(\d)_(\d+)$/), gi = gidx(+m[2], +m[3]), d = m[1] !== kind ? 1e9 : Math.abs(gi - head) + (Math.sign(gi - head) === -headDir ? 0.5 : 0); return { key, b, d }; })
      .sort((x, y) => y.d - x.d).slice(0, ready.length - max).forEach((x) => { x.b.forEach((b) => b.close()); bmps.delete(x.key); });
  }
  function around(c, f) { // decode the playhead's atlas and its neighbours in parallel, the side we are heading to first
    const g = gidx(c, Math.floor((f - 1) / PER));
    if (g !== head) { headDir = g > head ? 1 : -1; head = g; }
    for (const d of [0, 1, 2, 3, -1, 4]) { const x = g + d * headDir; if (x >= 0 && x < 4 * NA) warm(Math.floor(x / NA) + 1, x % NA); }
  }

  let vw = innerWidth, vh = innerHeight;

  // ---------- one film ----------
  function Film(o) {
    const root = document.getElementById(o.root), stage = root.querySelector(".stage"), cv = root.querySelector("canvas");
    const ctx = cv.getContext("2d", { alpha: false });
    const stills = [...root.querySelectorAll(".still")], H = stills.length, C = o.clips.length;
    // living loops, one per hold, laid over the stills (cover, centred: the same framing as the frames and the stills)
    const lives = stills.map((p, i) => {
      const v = document.createElement("video");
      v.className = "live"; v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true; v.preload = "none";
      v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.setAttribute("aria-hidden", "true");
      v.dataset.name = o.loops[i];
      v.addEventListener("timeupdate", () => { if (v.currentTime > 0 && me.shown === i + 1 && !v.paused) v.classList.add("on"); });
      stills[stills.length - 1].after(v);
      return v;
    });
    const me = { root, lives, stage, cv, ctx, stills, H, C, clips: o.clips, extraVh: o.extraVh || 0, tick: o.tick, cur: { hold: 1, clip: 0, p: 0 }, sy: -1, shown: 0, lastKey: "", running: false, dpr: 1, top0: 0, total: 1, filmPx: 1, holdPx: 1, clipPx: 1, extraPx: 0, stillsSet: false };
    me.layout = () => {
      me.top0 = root.getBoundingClientRect().top + scrollY;
      me.total = Math.max(1, root.offsetHeight - vh);
      me.extraPx = me.extraVh * vh;
      me.filmPx = Math.max(1, me.total - me.extraPx);
      me.holdPx = F.hold * vh; me.clipPx = Math.max(1, (me.filmPx - H * me.holdPx) / C);
    };
    me.holdStart = (k) => (k - 1) * (me.holdPx + me.clipPx);
    me.locate = (y) => {
      let t = clamp(y, 0, me.filmPx);
      for (let k = 1; k <= H; k++) {
        if (t < me.holdPx || k === H) return { hold: k, clip: Math.max(0, k - 2), p: 1 };
        t -= me.holdPx;
        if (t < me.clipPx) return { hold: 0, clip: k - 1, p: t / me.clipPx };
        t -= me.clipPx;
      }
    };
    me.size = () => {
      me.dpr = Math.min(devicePixelRatio || 1, 2);
      cv.width = Math.round(vw * me.dpr); cv.height = Math.round(vh * me.dpr);
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      me.lastKey = ""; me.layout();
    };
    me.nearest = (c, f) => {
      for (let d = 0; d < N; d++) { if (f - d >= 1 && has(c, f - d)) return f - d; if (f + d <= N && has(c, f + d)) return f + d; }
      return null;
    };
    me.draw = (ci, f) => {
      const c = me.clips[ci];
      around(c, f);
      let cc = c, ff = me.nearest(c, f);
      if (ff == null && ci > 0 && f < N / 2) { cc = me.clips[ci - 1]; ff = me.nearest(cc, N); }
      if (ff == null && ci < C - 1) { cc = me.clips[ci + 1]; ff = me.nearest(cc, 1); }
      if (ff == null) return false;
      const key = kind + cc + "_" + ff + "_" + cv.width + "x" + cv.height;
      if (key === me.lastKey) return true;
      me.lastKey = key;
      const g = GRID[kind], i = ff - 1, im = bmps.get(bkey(kind, cc, Math.floor(i / PER)))[i % PER];
      const iw = g.w, ih = g.h, CW = cv.width, CH = cv.height, s = Math.max(CW / iw, CH / ih);
      const w = iw * s, h = ih * s;
      ctx.drawImage(im, (CW - w) / 2, (CH - h) / 2, w, h); // cover, centred: the same framing as the stills' object-fit
      return true;
    };
    me.setStills = () => {
      me.stillsSet = true;
      stills.forEach((p) => {
        const n = p.dataset.src; if (!n) return;
        const im = p.querySelector("img");
        if (kind === "m") { im.sizes = "max(100vw, 56.25vh)"; im.srcset = `img/${n}-m720.webp 720w, img/${n}-m1215.webp 1215w`; im.src = `img/${n}-m1215.webp`; }
        else { im.sizes = "max(100vw, 177.78vh)"; im.srcset = `img/${n}-1920.webp 1920w, img/${n}-3840.webp 3840w`; im.src = `img/${n}-1920.webp`; }
      });
    };
    me.loopSrc = (v) => `film/loop/${v.dataset.name}-${kind}.mp4?v=3`; // ?v: the loop files were replaced (2026-12-20 AI video pass; v3 = start-image retakes)
    me.warmLoop = (i) => { const v = lives[i]; if (v && !v.src.endsWith(me.loopSrc(v))) { v.src = me.loopSrc(v); v.preload = "auto"; } };
    me.setHold = (k) => {
      if (k === me.shown) return;
      me.shown = k;
      stills.forEach((p, i) => p.classList.toggle("on", i + 1 === k));
      lives.forEach((v, i) => {
        if (i + 1 === k && html.dataset.motion !== "off") {
          me.warmLoop(i);
          if (v.paused) { try { v.currentTime = 0; } catch (e) {} const pr = v.play(); if (pr) pr.catch(() => {}); }
        } else { v.classList.remove("on"); if (!v.paused) v.pause(); }
      });
      if (k) me.warmLoop(k); // the next hold's loop loads while this one plays
    };
    me.stopLoops = () => lives.forEach((v) => { v.classList.remove("on"); v.pause(); });
    me.frame = (now) => {
      const target = scrollY - me.top0, dt = Math.min(64, now - (me.t || now)); me.t = now;
      if (me.sy < 0) me.sy = target;
      me.sy += (target - me.sy) * (1 - Math.exp(-dt / 110)); // time-based glide, the same on 60 and 120 Hz screens
      if (Math.abs(target - me.sy) < 0.5) me.sy = target;
      const cur = (me.cur = me.locate(me.sy));
      let ci, f;
      if (cur.hold) { ci = cur.hold === 1 ? 0 : cur.hold - 2; f = cur.hold === 1 ? 1 : N; }
      else { ci = cur.clip; f = 1 + Math.round(ss(cur.p) * (N - 1)); }
      const drawn = me.draw(ci, f);
      if (drawn || cur.hold) me.setHold(cur.hold); // nothing loaded yet: the last still stays up, never a blank canvas
      const e = me.extraPx ? clamp((me.sy - me.filmPx) / me.extraPx) : 0;
      me.tick && me.tick(cur, clamp(me.sy / me.filmPx), e, me);
    };
    new IntersectionObserver((es) => es.forEach((x) => { me.running = x.isIntersecting && html.dataset.motion !== "off"; if (me.running) { me.sy = -1; me.shown = -1; loop(); } else me.stopLoops(); }), { rootMargin: "200px 0px" }).observe(root);
    return me;
  }

  // ---------- film A extras: hero type, two-tone headlines, counter, dots ----------
  const heroType = document.getElementById("heroType"), heroIn = document.getElementById("heroIn");
  const skyGrad = document.getElementById("skyGrad"), sideGrad = document.getElementById("sideGrad");
  const hds = [...document.querySelectorAll("#drive .hd")], counter = document.getElementById("counter");
  const dotsOl = document.querySelector("#dotsA ol");
  // "Drive the night." at about 13vw: split into two lines when one does not fit, then fit the widest line to 92vw
  function fitHero() {
    const text = I.t("A1"), words = text.split(" ");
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
  dotsOl.innerHTML = [1, 2, 3, 4].map((k) => `<li><button type="button" data-k="${k}" aria-label="${I.esc(I.t("stageN", { n: k, t: I.t("A" + k).replace("|", " ") }))}"></button></li>`).join("");
  const dotBtns = [...dotsOl.querySelectorAll("button")];
  let lastHold = -1, lastCount = -1;
  function tickA(cur, p) {
    const q = cur.hold === 1 ? 0 : cur.hold === 0 && cur.clip === 0 ? cur.p : 1;
    if (portrait.matches) {
      // phone: one solid headline that stays in place, then leaves quickly at the end of clip 1 (no half-faded ghost over the city)
      heroType.style.transform = "none";
      heroType.style.opacity = clamp((0.92 - q) / 0.14).toFixed(3);
    } else {
      heroType.style.transform = `translateY(${(q * 20).toFixed(2)}vh) scale(${(1 + 0.15 * q).toFixed(4)})`;
      heroType.style.opacity = clamp(1 - q * 2.6).toFixed(3); // gone before mid-clip: no half-faded ghost over the city
    }
    skyGrad.style.opacity = clamp(1 - q * 1.25).toFixed(3);
    const n = Math.round(480 * (1 - p));
    if (n !== lastCount) { lastCount = n; counter.textContent = pad(n); }
    if (cur.hold !== lastHold) {
      lastHold = cur.hold;
      hds.forEach((h) => h.classList.toggle("on", +h.dataset.k === cur.hold));
      sideGrad.classList.toggle("on", cur.hold >= 2);
      sideGrad.classList.toggle("top", cur.hold === 3); // hold 3: the car fills the lower frame, so its line sits up in the sky
      // the dot of the chapter being shown (or the one being approached) is current
      const k = cur.hold || cur.clip + 1;
      dotBtns.forEach((b, i) => (i + 1 === k ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    }
  }

  // ---------- film B extras: centred line, ink dissolve, typed line ----------
  const b1 = document.getElementById("b1"), topGrad = document.getElementById("topGrad"), ink = document.getElementById("ink");
  const black = document.getElementById("blackB"), typeLine = document.getElementById("typeLine"), typed = document.getElementById("typed"), rest = document.getElementById("rest"), caret = document.getElementById("caret");
  const lineTxt = I.t("line");
  const graphemes = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter(I.lang, { granularity: "grapheme" }).segment(lineTxt)].map((s) => s.segment) : Array.from(lineTxt);
  const DIS = 30, TYPE = 90, EXTRA = 140; // vh: dissolve, typing, then the full line holds for the last 20vh
  let lastB = -2, lastChars = -1, lastD = -1;
  function tickB(cur, p, e) {
    const k = e > 0 ? -1 : cur.hold;
    if (k !== lastB) { lastB = k; b1.classList.toggle("on", k === 1); topGrad.classList.toggle("on", k === 1); }
    const ev = e * EXTRA, d = clamp(ev / DIS), tp = clamp((ev - DIS) / TYPE);
    if (Math.abs(d - lastD) > 0.002 || (d === 0) !== (lastD === 0) || (d === 1) !== (lastD === 1)) {
      lastD = d;
      ink.classList.toggle("on", d > 0 && d < 1);
      black.classList.toggle("on", d >= 1);
      ink.style.setProperty("--p", ss(d).toFixed(4));
    }
    typeLine.classList.toggle("on", d >= 1);
    const n = Math.round(graphemes.length * tp);
    if (n !== lastChars) {
      lastChars = n;
      typed.textContent = graphemes.slice(0, n).join(""); rest.textContent = graphemes.slice(n).join("");
      caret.classList.toggle("off", n >= graphemes.length);
    }
  }

  const films = [];
  let looping = false;
  function loop() {
    if (looping) return;
    looping = true;
    const step = () => {
      const live = html.dataset.motion === "off" ? [] : films.filter((f) => f.running);
      if (!live.length) { looping = false; return; }
      const now = performance.now();
      live.forEach((f) => f.frame(now));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---------- loading: film A clip 1 first (with the 0-100 loader), then the rest in idle time ----------
  const ldN = document.getElementById("ldN"), ldBar = document.getElementById("ldBar"), loader = document.getElementById("loader");
  let queue = [], active = 0, gen = 0, c1Done = 0, p2kind = "";
  function load(k, c, f, tries = 0) { // f = atlas index; a GitHub Pages 503 is retried with back-off
    return fetch(url(k, c, f) + (tries ? "?r=" + tries : ""))
      .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
      .then((b) => { store[k][c][f] = b; return true; })
      .catch(() => (tries < 4 ? new Promise((res) => setTimeout(() => load(k, c, f, tries + 1).then(res), 600 * (tries + 1))) : false));
  }
  function near() { // the clip the visitor is closest to
    const A = films[0], B = films[1];
    if (B && scrollY > B.top0 - vh * 1.5) return 4;
    return A ? A.cur.clip + 1 : 1;
  }
  function pump() {
    const g = gen, nc = near();
    while (active < 4 && queue.length) {
      let best = 0, bd = 1e9;
      for (let i = 0; i < queue.length; i++) { const q = queue[i], d = Math.abs(q.c - nc) * 1000 + q.p; if (d < bd) { bd = d; best = i; } }
      const q = queue.splice(best, 1)[0];
      if (store[q.k][q.c][q.f]) continue;
      active++;
      load(q.k, q.c, q.f).then(() => {
        active--; if (g !== gen) return;
        if (q.first && q.k === kind) { c1Done++; progress(); }
        pump();
      });
    }
  }
  const isFirst = (a) => a % 2 === 0 || a === NA - 1, FIRST = [...Array(NA).keys()].filter(isFirst).length; // the loader counts every other atlas of clip 1
  function progress() {
    const p = Math.min(100, Math.round((c1Done / FIRST) * 100));
    ldN.textContent = pad(p); ldBar.style.width = p + "%";
    if (p >= 100 && p2kind !== kind) {
      p2kind = kind; loader.classList.add("done");
      (window.requestIdleCallback || ((fn) => setTimeout(fn, 200)))(phase2, { timeout: 1200 });
    }
  }
  function phase1() {
    gen++; queue = []; c1Done = 0; active = 0;
    for (let a = 0; a < NA; a++) {
      const first = isFirst(a);
      if (store[kind][1][a]) { if (first) c1Done++; } else queue.push({ k: kind, c: 1, f: a, p: first ? a : 100 + a, first });
    }
    progress(); pump();
  }
  function phase2() {
    const k = kind;
    // every other atlas of each clip first (a fast scroll never lands on an empty clip), then the rest
    for (let c = 2; c <= 4; c++) for (let a = 0; a < NA; a++) if (!store[k][c][a]) queue.push({ k, c, f: a, p: a % 2 === 0 || a === NA - 1 ? a : 100 + a });
    pump();
  }

  // ---------- start ----------
  let started = false;
  function init() {
    if (html.dataset.motion === "off" || started) return;
    started = true;
    films.push(Film({ root: "drive", clips: [1, 2, 3], loops: ["a1", "a2", "a3", "a4"], tick: tickA }));
    films.push(Film({ root: "showroom", clips: [4], loops: ["b1", "b2"], extraVh: EXTRA / 100, tick: tickB }));
    films.forEach((f) => { f.size(); f.shown = 0; });
    films[0].setHold(1); // the hero is already moving the moment the page opens
    films[1].shown = 0; films[1].stills.forEach((p, i) => p.classList.toggle("on", i === 0));
    tickA({ hold: 1, clip: 0, p: 0 }, 0);
    // frames start after window.load, so the poster (LCP) and the page come first
    const go = () => { films.forEach((f) => f.setStills()); phase1(); }; // every hold's still is ready before any frame
    document.readyState === "complete" ? go() : addEventListener("load", go, { once: true });
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(fitHero);
    fitHero();
  }
  let rt;
  addEventListener("resize", () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (!started) return;
      vw = innerWidth; vh = innerHeight;
      const k = portrait.matches ? "m" : "d";
      if (k !== kind) { kind = k; films.forEach((f) => { f.lives.forEach((v) => { if (v.src) { v.src = f.loopSrc(v); } }); f.shown = -1; }); bmps.forEach((b) => b !== "pending" && b.forEach((x) => x.close())); bmps.clear(); films.forEach((f) => f.stillsSet && f.setStills()); p2kind = ""; phase1(); }
      films.forEach((f) => f.size()); fitHero(); loop();
    }, 120);
  });
  addEventListener("load", () => films.forEach((f) => f.layout()));
  document.addEventListener("relayout", () => films.forEach((f) => f.layout()));
  dotsOl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const A = films[0]; if (!A) return;
    A.layout();
    scrollTo({ top: A.top0 + A.holdStart(+b.dataset.k) + A.holdPx / 2, behavior: "smooth" });
  });
  document.addEventListener("motionchange", () => { if (html.dataset.motion === "off") films.forEach((f) => f.stopLoops()); if (html.dataset.motion !== "off") { init(); films.forEach((f) => f.size()); dispatchEvent(new Event("scroll")); loop(); } });
  window.NOCT_FILMS = films;
  init();
})();
