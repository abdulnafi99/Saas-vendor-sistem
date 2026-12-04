// Small UI helpers shared by every screen.

export const state = { user: null, biz: null, isAdmin: false, holdAuth: false };

export function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

export const rm = (v) => "RM" + num(v).toLocaleString("en-MY", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const int = (v) => Math.round(num(v)).toLocaleString("en-MY");
export const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

export function toDate(v) {
  if (!v) return null;
  if (v.toDate) return v.toDate();
  if (v instanceof Date) return v;
  const d = new Date(v);
  return isNaN(d) ? null : d;
}

const BULAN = ["Jan", "Feb", "Mac", "Apr", "Mei", "Jun", "Jul", "Ogos", "Sep", "Okt", "Nov", "Dis"];
export const BULAN_PENUH = ["Januari", "Februari", "Mac", "April", "Mei", "Jun", "Julai", "Ogos", "September", "Oktober", "November", "Disember"];

export function fmtDate(v, withTime = false) {
  const d = toDate(v);
  if (!d) return "—";
  let s = `${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
  if (withTime) s += `, ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return s;
}

// yyyy-mm-dd for <input type="date">, in local time
export function dateInput(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
export function dateTimeInput(d = new Date()) {
  const z = (n) => String(n).padStart(2, "0");
  return `${dateInput(d)}T${z(d.getHours())}:${z(d.getMinutes())}`;
}

export function monthRange(ym) {
  // ym = "2026-12"
  const [y, m] = ym.split("-").map(Number);
  return { start: new Date(y, m - 1, 1), end: new Date(y, m, 1), label: `${BULAN_PENUH[m - 1]} ${y}` };
}
export const thisMonth = () => dateInput().slice(0, 7);

export function initials(name) {
  return String(name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}

// ---------- icons (inline SVG paths) ----------
const P = {
  home: "M3 12l9-8 9 8M5 10v10h14V10",
  store: "M3 9l1.5-5h15L21 9M5 12v8h14v-8M3 9h18",
  box: "M3 7l9-4 9 4-9 4-9-4zM3 7v10l9 4 9-4V7M12 11v10",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  doc: "M7 3h8l4 4v14H7zM10 12h6M10 16h6",
  plus: "M12 5v14M5 12h14",
  back: "M15 6l-6 6 6 6",
  chev: "M9 6l6 6-6 6",
  menu: "M4 6h16M4 12h16M4 18h10",
  x: "M6 6l12 12M18 6L6 18",
  pos: "M4 4h16v10H4zM8 18h8M12 14v4M7 8h4",
  cash: "M2 7h20v10H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M5 10v4M19 10v4",
  qr: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z",
  user: "M16 20v-2a4 4 0 0 0-8 0v2M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6",
  card: "M2 6h20v13H2zM2 10h20M6 15h4",
  cog: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6M4 12h2M18 12h2M12 4v2M12 18v2",
  logout: "M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10",
  wa: "M4 20l1.5-4A8 8 0 1 1 9 19z",
  print: "M6 9V3h12v6M6 18H3v-7h18v7h-3M7 14h10v7H7z",
  edit: "M4 20h4L19 9l-4-4L4 16z",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z",
  download: "M12 3v12M7 10l5 5 5-5M5 21h14",
  check: "M5 12l5 5 9-10",
  clock: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18M12 7v5l3 2",
  ext: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4",
  lock: "M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4",
  calendar: "M4 5h16v15H4zM4 9h16M8 3v4M16 3v4",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6"
};
export function icon(name, size = 20, color = "currentColor", stroke = 2) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || ""}"/></svg>`;
}

export const LOGO = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1F3D2B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l1.5-5h15L21 9"/><path d="M3 9a3 3 0 0 0 6 0a3 3 0 0 0 6 0a3 3 0 0 0 6 0"/><path d="M5 12v8h14v-8"/><path d="M10 20v-5h4v5"/></svg>`;

// ---------- toast ----------
export function toast(msg, kind = "ok") {
  const el = document.createElement("div");
  el.className = `toast toast-${kind}`;
  el.setAttribute("role", "status");
  el.textContent = msg;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add("show"));
  setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 300); }, 3200);
}

// ---------- modal / confirm (no browser alert dialogs) ----------
export function modal(html, { onMount, onClose } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "modal-backdrop";
  wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  document.body.appendChild(wrap);
  const close = () => { if (!wrap.isConnected) return; wrap.remove(); document.removeEventListener("keydown", onKey); if (onClose) onClose(); };
  const onKey = (e) => { if (e.key === "Escape") close(); };
  document.addEventListener("keydown", onKey);
  wrap.addEventListener("click", (e) => { if (e.target === wrap || e.target.closest("[data-close]")) close(); });
  const first = wrap.querySelector("input, select, textarea, button:not([data-close])");
  if (first) setTimeout(() => first.focus(), 30);
  if (onMount) onMount(wrap.querySelector(".modal"), close);
  return close;
}

export function confirmBox(message, { okLabel = "Ya", danger = false } = {}) {
  return new Promise((resolve) => {
    modal(`
      <p class="modal-text">${esc(message)}</p>
      <div class="row gap">
        <button type="button" class="btn btn-ghost grow" data-close>Batal</button>
        <button type="button" class="btn ${danger ? "btn-danger" : "btn-primary"} grow" id="cb-ok">${esc(okLabel)}</button>
      </div>`, {
      onMount: (m, close) => m.querySelector("#cb-ok").addEventListener("click", () => { resolve(true); close(); }),
      onClose: () => resolve(false)
    });
  });
}

// ---------- layout ----------

const TABS = [
  { href: "#/dashboard", label: "Dashboard", icon: "home", key: "dashboard" },
  { href: "#/vendors", label: "Vendor", icon: "store", key: "vendors" },
  { href: "#/products", label: "Produk", icon: "box", key: "products" },
  { href: "#/deliver", label: "Stok", icon: "chart", key: "stock" },
  { href: "#/pos", label: "POS", icon: "pos", key: "pos" },
  { href: "#/reports", label: "Laporan", icon: "doc", key: "reports" }
];

export function shell({ title, tab = "", back = "", action = "", body = "", sub = "" }) {
  const biz = state.biz || {};
  const item = (href, label, ico, key, i) => `
    <a href="${href}" class="nav-item ${key === tab ? "active" : ""}" ${key === tab ? 'aria-current="page"' : ""} style="--i:${i}" title="${label}">
      <span class="nav-ico">${icon(ico, 20)}</span><span class="nav-label">${label}</span>
    </a>`;
  const nav = TABS.map((t, i) => item(t.href, t.label, t.icon, t.key, i)).join("") + item("#/settings", "Tetapan", "cog", "settings", TABS.length);
  return `
  <div class="app">
    <div class="side-backdrop" data-nav-close aria-hidden="true"></div>
    <aside class="side" id="side-nav" aria-label="Menu utama">
      <div class="side-head">
        <a href="#/dashboard" class="brand"><span class="brand-mark">${LOGO}</span><span class="brand-name nav-label">MY VENDOR</span></a>
        <button type="button" class="icon-btn side-close" data-nav-close aria-label="Tutup menu">${icon("x", 20, "#F6F4EE", 2.2)}</button>
      </div>
      <nav class="side-nav">${nav}</nav>
      <a href="#/settings" class="side-biz" title="${esc(biz.name || "")}"><span class="avatar">${esc(initials(biz.name))}</span><span class="nav-label">${esc(biz.name || "")}</span></a>
    </aside>
    <div class="main">
      <header class="topbar">
        <button type="button" class="icon-btn nav-toggle" data-nav-toggle aria-controls="side-nav" aria-label="Menu">${icon("menu", 20, "#F6F4EE", 2.2)}</button>
        ${back ? `<a href="${back}" class="icon-btn" aria-label="Kembali">${icon("back", 20, "#F6F4EE", 2.2)}</a>` : ""}
        <div class="topbar-title"><h1>${esc(title)}</h1>${sub ? `<span class="topbar-sub">${esc(sub)}</span>` : ""}</div>
        ${action}
        ${!back ? `<a href="#/settings" class="avatar avatar-top" aria-label="Tetapan akaun">${esc(initials(biz.name))}</a>` : ""}
      </header>
      ${subBanner()}
      <main class="content">${body}</main>
    </div>
  </div>`;
}

// ---------- sidebar: slide-in drawer on phones, collapsible rail on desktop ----------
const wide = () => window.matchMedia("(min-width: 900px)").matches;
try { if (localStorage.getItem("mv_nav_collapsed") === "1") document.body.classList.add("nav-collapsed"); } catch { /* storage unavailable */ }
function setOpen(open) {
  document.body.classList.toggle("nav-open", open);
  document.querySelectorAll("[data-nav-toggle]").forEach((b) => b.setAttribute("aria-expanded", open));
  if (open) setTimeout(() => document.querySelector(".side .nav-item.active, .side .nav-item")?.focus({ preventScroll: true }), 300);
}
document.addEventListener("click", (e) => {
  if (e.target.closest("[data-nav-toggle]")) {
    if (wide()) {
      const c = !document.body.classList.contains("nav-collapsed");
      document.body.classList.toggle("nav-collapsed", c);
      try { localStorage.setItem("mv_nav_collapsed", c ? "1" : "0"); } catch { /* storage unavailable */ }
    } else setOpen(!document.body.classList.contains("nav-open"));
    return;
  }
  if (e.target.closest("[data-nav-close]") || (e.target.closest(".side a") && !wide())) setOpen(false);
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && document.body.classList.contains("nav-open")) setOpen(false); });
window.addEventListener("hashchange", () => setOpen(false));

// ---------- plans: Percubaan (14 hari Pro) → Percuma, atau Pro berbayar ----------
export const PRICE = 20;
export const TRIAL_DAYS = 14;
export const POS_PRICE = 10; // POS add-on, on top of Pro
export const PLANS = {
  pro: { label: "Pro", amount: PRICE, pro: true, pos: false },
  pro_pos: { label: "Pro + POS", amount: PRICE + POS_PRICE, pro: true, pos: true },
  pos: { label: "Add-on POS", amount: POS_PRICE, pro: false, pos: true }
};
export const LIMITS = { vendors: 3, products: 10, deliveriesPerMonth: 30 };

// Month counter key in UTC (matches request.time in firestore.rules), e.g. 202612
export const monthKey = (d = new Date()) => d.getUTCFullYear() * 100 + d.getUTCMonth() + 1;

export function planInfo(b = state.biz) {
  const now = new Date();
  if (!b) return { tier: "none", isPro: false, canWrite: false };
  const paidUntil = toDate(b.activeUntil);
  const created = toDate(b.createdAt) || now;
  const trialEnds = new Date(created.getTime() + TRIAL_DAYS * 86400000);
  const days = (d) => Math.max(0, Math.ceil((d - now) / 86400000));
  if (b.status === "locked") return { tier: "locked", isPro: false, canWrite: false, paidUntil, trialEnds };
  if (paidUntil && paidUntil > now) return { tier: "pro", isPro: true, canWrite: true, paidUntil, trialEnds, daysLeft: days(paidUntil) };
  if (trialEnds > now) return { tier: "trial", isPro: true, canWrite: true, paidUntil, trialEnds, daysLeft: days(trialEnds) };
  return { tier: "free", isPro: false, canWrite: true, paidUntil, trialEnds, daysLeft: 0 };
}
export const isPro = (b = state.biz) => planInfo(b).isPro;

// POS add-on: needs Pro plus a paid add-on (posUntil), or the 14-day trial (POS included)
export function posInfo(b = state.biz) {
  const p = planInfo(b);
  const now = new Date();
  const posUntil = toDate(b && b.posUntil);
  const days = (d) => Math.max(0, Math.ceil((d - now) / 86400000));
  if (!p.isPro) return { has: false, need: "pro", posUntil };
  if (posUntil && posUntil > now) return { has: true, posUntil, daysLeft: days(posUntil) };
  if (p.trialEnds && p.trialEnds > now) return { has: true, trial: true, posUntil, daysLeft: days(p.trialEnds) };
  return { has: false, need: "addon", posUntil };
}
export const hasPos = (b = state.biz) => posInfo(b).has;

export function posUpsell() {
  const need = posInfo().need;
  modal(`
    <span class="pro-badge">POS</span>
    <h2 class="card-title">${need === "pro" ? "Pro + Add-on POS" : "Tambah Add-on POS"}</h2>
    <p class="modal-text">${need === "pro"
      ? `Sistem POS ialah add-on untuk pengguna Pro. Ambil Pro ${rm(PRICE)} + POS ${rm(POS_PRICE)} = <b>${rm(PRICE + POS_PRICE)} sebulan</b>.`
      : `Anda sudah Pro. Tambah POS dengan <b>${rm(POS_PRICE)} sebulan</b> sahaja.`}</p>
    <ul class="ticks">
      <li>Jual terus di gerai, bazar atau kedai</li>
      <li>Bayaran tunai (baki dikira) &amp; QR DuitNow / TNG</li>
      <li>Resit &amp; jualan harian masuk ke laporan</li>
    </ul>
    <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Nanti dulu</button><a href="#/subscribe/pos" class="btn btn-gold grow" data-close>${need === "pro" ? "Ambil Pro + POS" : "Tambah POS"}</a></div>`);
}
export const planLabel = (t) => ({ pro: "Pro", trial: "Percubaan Pro", free: "Percuma", locked: "Dikunci" }[t] || "—");

export function usage(b = state.biz) {
  const st = (b && b.stats) || {};
  return {
    vendors: num(st.vendors),
    products: num(st.products),
    monthDeliveries: num(st.month) === monthKey() ? num(st.monthDeliveries) : 0
  };
}

// Returns true when the action is allowed; otherwise shows the upgrade prompt.
export function checkLimit(kind) {
  const p = planInfo();
  if (!p.canWrite) { toast("Akaun anda dikunci. Hubungi admin.", "bad"); return false; }
  if (p.isPro) return true;
  const u = usage();
  const msg = {
    vendors: u.vendors >= LIMITS.vendors && `Pelan Percuma terhad kepada ${LIMITS.vendors} vendor.`,
    products: u.products >= LIMITS.products && `Pelan Percuma terhad kepada ${LIMITS.products} produk.`,
    deliveries: u.monthDeliveries >= LIMITS.deliveriesPerMonth && `Pelan Percuma terhad kepada ${LIMITS.deliveriesPerMonth} hantaran sebulan.`
  }[kind];
  if (msg) { upgradeModal(msg); return false; }
  return true;
}

// Gate for Pro-only features
export function requirePro(feature) {
  if (isPro()) return true;
  upgradeModal(`${feature} ialah ciri Pro.`);
  return false;
}

export function upgradeModal(reason) {
  modal(`
    <span class="pro-badge">PRO</span>
    <h2 class="card-title">Naik taraf ke Pro</h2>
    <p class="modal-text">${esc(reason)} Naik taraf ke Pro ${rm(PRICE)} sebulan untuk:</p>
    <ul class="ticks">
      <li>Vendor, produk dan hantaran tanpa had</li>
      <li>Laporan bulan-bulan lepas + eksport CSV / PDF</li>
      <li>Resit &amp; penyata tanpa jenama MY VENDOR</li>
      <li>Penyata WhatsApp ke semua vendor sekali gus</li>
      <li>Senarai peringatan: perlu dikutip &amp; tertunggak</li>
      <li>Boleh tambah Add-on POS (+${rm(POS_PRICE)}) — jual terus, tunai &amp; QR</li>
    </ul>
    <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Nanti dulu</button><a href="#/subscribe" class="btn btn-gold grow" data-close>Naik taraf</a></div>`);
}

export const proLock = (label = "Pro") => `<span class="pro-badge pro-badge-sm" title="Ciri Pro">${esc(label)}</span>`;

// Footer for receipts / WhatsApp text on the free plan
export const brandLine = () => (isPro() ? "" : "\n\n— Dibuat dengan MY VENDOR · saas-vendor-sistem.vercel.app");

function subBanner() {
  const b = state.biz;
  if (!b) return "";
  const p = planInfo(b);
  if (p.tier === "locked") return `<div class="banner banner-bad">Akaun anda dikunci. Hubungi admin.</div>`;
  if (p.tier === "trial") {
    return `<a href="#/subscribe" class="banner banner-gold">${proLock()} Percubaan Pro: ${p.daysLeft} hari lagi. Selepas itu akaun jadi Percuma (data kekal). Naik taraf →</a>`;
  }
  if (p.tier === "free") {
    const u = usage(b);
    return `<a href="#/subscribe" class="banner banner-warn">Pelan Percuma · ${u.vendors}/${LIMITS.vendors} vendor · ${u.monthDeliveries}/${LIMITS.deliveriesPerMonth} hantaran bulan ini — Naik taraf ke Pro →</a>`;
  }
  if (p.daysLeft <= 5) return `<a href="#/subscribe" class="banner banner-warn">Pro tamat dalam ${p.daysLeft} hari (${fmtDate(p.paidUntil)}). Tekan untuk bayar.</a>`;
  return "";
}

// Kept for older call sites: "can this business add/change data?"
export function isActive(biz = state.biz) {
  return planInfo(biz).canWrite;
}

export function empty(msg, cta = "") {
  return `<div class="empty"><p>${esc(msg)}</p>${cta}</div>`;
}

export function loading() {
  return `<div class="loading" role="status"><span class="spinner"></span>Memuatkan…</div>`;
}

// ---------- CSV ----------
export function downloadCSV(filename, rows) {
  const csv = rows.map((r) => r.map((c) => {
    const s = String(c ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(",")).join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// WhatsApp link with Malaysian number normalisation (012-345 6789 -> 60123456789)
export function waLink(phone, text) {
  let p = String(phone || "").replace(/\D/g, "");
  if (p.startsWith("0")) p = "6" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(text)}`;
}

export function formData(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function busy(btn, on, label) {
  if (!btn) return;
  if (on) { btn.dataset.label = btn.innerHTML; btn.disabled = true; btn.innerHTML = label || "Sila tunggu…"; }
  else { btn.disabled = false; if (btn.dataset.label) btn.innerHTML = btn.dataset.label; }
}

export function authError(e) {
  const c = e?.code || "";
  const map = {
    "auth/invalid-credential": "Emel atau kata laluan salah.",
    "auth/wrong-password": "Emel atau kata laluan salah.",
    "auth/user-not-found": "Akaun tidak dijumpai.",
    "auth/email-already-in-use": "Emel ini sudah didaftarkan. Sila log masuk.",
    "auth/weak-password": "Kata laluan terlalu lemah (minimum 6 aksara).",
    "auth/invalid-email": "Format emel tidak sah.",
    "auth/too-many-requests": "Terlalu banyak cubaan. Cuba lagi sebentar.",
    "auth/network-request-failed": "Tiada sambungan internet.",
    "auth/requires-recent-login": "Sila log keluar dan log masuk semula dahulu.",
    "permission-denied": "Tiada kebenaran. Pastikan langganan anda aktif."
  };
  return map[c] || e?.message || "Ralat tidak diketahui.";
}

// ---------- motion ----------
export const reducedMotion = () => window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Count numbers up from 0 for elements marked data-count (fmt: int | rm | pct)
export function animateCounts(scope = document) {
  const els = scope.querySelectorAll("[data-count]:not([data-counted])");
  if (!els.length) return;
  const fmt = { int, rm, pct: (v) => Math.round(v) + "%" };
  els.forEach((el) => {
    el.dataset.counted = "1";
    const target = Number(el.dataset.count) || 0;
    const f = fmt[el.dataset.fmt] || int;
    if (reducedMotion() || target === 0) { el.textContent = f(target); return; }
    const dur = 900, t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      el.textContent = f(target * eased);
      if (k < 1) requestAnimationFrame(step); else el.textContent = f(target);
    };
    el.textContent = f(0);
    requestAnimationFrame(step);
  });
}
