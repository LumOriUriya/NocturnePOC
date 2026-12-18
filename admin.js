// NOCTURNE admin: Google sign-in (LumOriUriya only), edit the fleet (nocturne.cars), read booking requests (nocturne.bookings).
(function () {
  const ADMIN_EMAIL = "lumoriuriya@gmail.com";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  if (!window.supabase) { $("loginView").hidden = false; $("loginMsg").textContent = "לא ניתן לטעון את רכיב ההתחברות. נסו לרענן."; return; }
  const sb = window.supabase.createClient(window.DB.url, window.DB.key);
  const cars = () => sb.schema(window.DB.schema).from("cars");
  const bookings = () => sb.schema(window.DB.schema).from("bookings");
  const nf = new Intl.NumberFormat("he-IL");
  const CAT = { sport: "ספורט", suv: "שטח", convertible: "גג נפתח", sedan: "סדאן" };
  const PTS = { airport: "שדה התעופה", hotels: "רובע המלונות", marina: "המרינה", door: "עד הדלת" };
  let rows = [], editing = null;
  function toast(t) { const el = $("toast"); el.textContent = t; el.classList.add("show"); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove("show"), 2400); }

  // ---------- auth (same flow as the sibling sites) ----------
  async function route() {
    const { data } = await sb.auth.getSession();
    const email = data.session?.user?.email?.toLowerCase();
    if (email && email !== ADMIN_EMAIL) { await sb.auth.signOut(); $("loginMsg").textContent = `${email} לא מורשה לניהול האתר.`; return route(); }
    $("loginView").hidden = !!email; $("appView").hidden = !email;
    if (email) loadCars();
  }
  $("googleBtn").onclick = async () => {
    $("loginMsg").textContent = "";
    const { error } = await sb.auth.signInWithOAuth({ provider: "google", options: { redirectTo: location.origin + location.pathname, queryParams: { login_hint: ADMIN_EMAIL, prompt: "select_account" } } });
    if (error) $("loginMsg").textContent = error.message;
  };
  $("logoutBtn").onclick = async () => { await sb.auth.signOut(); route(); };

  // ---------- tabs ----------
  document.querySelector(".tabs").onclick = (e) => {
    const b = e.target.closest(".tab"); if (!b) return;
    document.querySelectorAll(".tab").forEach((x) => { const on = x === b; x.classList.toggle("on", on); x.setAttribute("aria-pressed", on); });
    $("carsPane").hidden = b.dataset.tab !== "cars"; $("bookingsPane").hidden = b.dataset.tab !== "bookings";
    b.dataset.tab === "bookings" ? loadBookings() : loadCars();
  };

  // ---------- cars ----------
  async function loadCars() {
    $("carsBody").innerHTML = `<tr><td colspan="8">טוען…</td></tr>`;
    const { data, error } = await cars().select("*").order("sort");
    if (error) { $("carsNote").textContent = "הטבלה עוד לא קיימת: צריך להריץ את supabase/setup.sql ולהוסיף את nocturne ל-Exposed schemas."; $("carsBody").innerHTML = ""; return; }
    rows = data; $("carsNote").textContent = `${rows.length} רכבים. השינויים מופיעים באתר מיד.`;
    $("carsBody").innerHTML = rows.map((r) => `<tr>
      <td><bdi>${esc(r.name?.en || r.slug)}</bdi></td><td>${esc(CAT[r.category] || r.category)}</td><td><bdi>${esc(r.zero_to_100)}</bdi></td>
      <td><bdi>${esc(r.hp)}</bdi></td><td><bdi>${esc(r.seats)}</bdi></td><td><bdi>${nf.format(r.price_day)}</bdi></td><td>${r.available ? "כן" : "לא"}</td>
      <td><button class="btn btn-line sm" type="button" data-slug="${esc(r.slug)}">עריכה<span class="sr"> ${esc(r.name?.en || r.slug)}</span></button></td></tr>`).join("");
  }
  $("carsBody").onclick = (e) => { const b = e.target.closest("button[data-slug]"); if (b) openEdit(rows.find((r) => r.slug === b.dataset.slug)); };
  function openEdit(r) {
    editing = r;
    ["he", "en", "ru", "ar"].forEach((l) => ($("n_" + l).value = r.name?.[l] || ""));
    ["zero_to_100", "hp", "seats", "price_day"].forEach((k) => ($("f_" + k).value = r[k] ?? ""));
    $("f_available").checked = !!r.available;
    $("editMsg").textContent = ""; $("editDlg").showModal();
  }
  $("cancelBtn").onclick = () => $("editDlg").close();
  $("editForm").onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("saveBtn"); btn.disabled = true; $("editMsg").textContent = "";
    try {
      const rec = { name: {}, updated_at: new Date().toISOString() };
      ["he", "en", "ru", "ar"].forEach((l) => { const v = $("n_" + l).value.trim(); if (v) rec.name[l] = v; });
      rec.zero_to_100 = Math.round((+$("f_zero_to_100").value || 0) * 10) / 10;
      rec.hp = Math.round(+$("f_hp").value || 0);
      rec.seats = $("f_seats").value.trim();
      rec.price_day = Math.round(+$("f_price_day").value || 0);
      rec.available = $("f_available").checked;
      const { error } = await cars().update(rec).eq("slug", editing.slug);
      if (error) throw error;
      $("editDlg").close(); toast("נשמר. מופיע באתר."); loadCars();
    } catch (err) { $("editMsg").textContent = err.message || String(err); } finally { btn.disabled = false; }
  };

  // ---------- bookings (read + delete) ----------
  async function loadBookings() {
    $("bookingsBody").innerHTML = `<tr><td colspan="11">טוען…</td></tr>`;
    const { data, error } = await bookings().select("*").order("created_at", { ascending: false }).limit(500);
    if (error) { $("bookingsNote").textContent = "לא ניתן לקרוא הזמנות: " + error.message; $("bookingsBody").innerHTML = ""; return; }
    $("bookingsNote").textContent = data.length ? `${data.length} בקשות, החדשות למעלה.` : "אין עדיין בקשות.";
    $("bookingsBody").innerHTML = data.map((r) => `<tr>
      <td><bdi>${new Date(r.created_at).toLocaleString("he-IL")}</bdi></td><td>${esc(r.name)}</td>
      <td><a href="mailto:${esc(r.email)}" dir="ltr">${esc(r.email)}</a></td><td>${esc(r.car)}</td><td>${r.chauffeur ? "כן" : "לא"}</td>
      <td>${esc(PTS[r.pickup] || r.pickup || "")}</td><td><bdi>${esc(r.start_date)} – ${esc(r.end_date)}</bdi></td><td><bdi>${r.est_total ? "₪" + nf.format(r.est_total) : ""}</bdi></td>
      <td class="msgcell">${esc(r.note || "")}</td><td>${esc(r.lang || "")}</td>
      <td><button class="btn btn-danger sm" type="button" data-id="${r.id}">מחיקה<span class="sr"> של הבקשה מ${esc(r.name)}</span></button></td></tr>`).join("");
  }
  $("bookingsBody").onclick = async (e) => {
    const b = e.target.closest("button[data-id]"); if (!b || !confirm("למחוק את הבקשה?")) return;
    const { error } = await bookings().delete().eq("id", +b.dataset.id);
    if (error) toast(error.message); else { toast("נמחק"); loadBookings(); }
  };

  sb.auth.onAuthStateChange(() => {});
  route();
})();
