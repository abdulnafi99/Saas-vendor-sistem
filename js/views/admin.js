// Admin panel: subscription management only. Admins cannot read a business's
// vendors, products, deliveries or payments (enforced in firestore.rules).
import { auth, db, signOut, collection, getDocs, getDoc, doc, query, where, orderBy, writeBatch, updateDoc, Timestamp, serverTimestamp } from "../firebase.js";
import { state, esc, rm, icon, fmtDate, toDate, loading, toast, authError, confirmBox, LOGO, initials, num, waLink, planInfo, posInfo, PLANS, POS_PRICE, PRICE as PLAN_PRICE } from "../ui.js";
import { methodName } from "./settings.js";

const PRICE = PLAN_PRICE;

function adminShell(active, body) {
  const item = (href, label, ico, key) => `<a href="${href}" class="nav-item ${active === key ? "active" : ""}">${icon(ico, 18)}<span>${label}</span></a>`;
  return `
  <div class="admin">
    <aside class="admin-side">
      <div class="brand"><span class="brand-mark">${LOGO}</span><span><span class="brand-name">MY VENDOR</span><span class="brand-tag">PANEL ADMIN</span></span></div>
      <nav class="side-nav" aria-label="Menu admin">
        ${item("#/admin", "Ringkasan", "home", "list")}
        ${state.biz ? item("#/dashboard", "Bisnes saya", "store", "") : ""}
      </nav>
      <p class="admin-note">Admin hanya nampak maklumat langganan. Data jualan dan vendor setiap bisnes kekal peribadi.</p>
      <button type="button" class="nav-item" id="a-out">${icon("logout", 18)}<span>Log keluar</span></button>
    </aside>
    <main class="admin-main">${body}</main>
  </div>`;
}

function bizStatus(b) {
  const p = planInfo(b);
  if (p.tier === "locked") return { label: "Dikunci", cls: "tag-bad" };
  const pos = posInfo(b).has && !posInfo(b).trial ? " + POS" : "";
  if (p.tier === "pro") return p.daysLeft <= 7 ? { label: `Pro${pos} · tamat ${p.daysLeft} hari lagi`, cls: "tag-warn" } : { label: `Pro${pos}`, cls: "tag-ok" };
  if (p.tier === "trial") return { label: `Percubaan · ${p.daysLeft} hari`, cls: "tag-gold" };
  return { label: toDate(b.activeUntil) ? "Percuma (Pro tamat)" : "Percuma", cls: "tag-neutral" };
}

// Add 30 days from the later of today or the current expiry.
// plan: "pro" extends Pro, "pos" extends the POS add-on, "pro_pos" extends both.
const plus30 = (d) => { const base = d && d > new Date() ? d : new Date(); return new Date(base.getTime() + 30 * 86400000); };
async function extend(biz, subPaymentId, plan = "pro") {
  const k = PLANS[plan] || PLANS.pro;
  const upd = { status: "active", lastPaidAt: serverTimestamp() };
  let next = null;
  if (k.pro) { next = plus30(toDate(biz.activeUntil)); upd.activeUntil = Timestamp.fromDate(next); }
  if (k.pos) { const np = plus30(toDate(biz.posUntil)); upd.posUntil = Timestamp.fromDate(np); next = next || np; }
  const batch = writeBatch(db);
  batch.update(doc(db, "businesses", biz.id), upd);
  if (subPaymentId) batch.update(doc(db, "subPayments", subPaymentId), { status: "approved", reviewedAt: serverTimestamp(), reviewedBy: state.user.uid, newUntil: Timestamp.fromDate(next) });
  await batch.commit();
  return next;
}
const planName = (p) => (PLANS[p.plan || "pro"] || PLANS.pro).label;

let filter = "";

export async function list(root) {
  root.innerHTML = adminShell("list", loading());
  bindOut(root);
  const [bizSnap, paySnap] = await Promise.all([
    getDocs(query(collection(db, "businesses"), orderBy("createdAt", "desc"))),
    getDocs(query(collection(db, "subPayments"), where("status", "==", "pending")))
  ]);
  const biz = bizSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
  const pending = paySnap.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
  const tiers = biz.map((b) => planInfo(b));
  const active = biz.filter((b, i) => tiers[i].tier === "pro");
  const soon = biz.filter((b, i) => tiers[i].tier === "pro" && tiers[i].daysLeft <= 7);
  const trial = biz.filter((b, i) => tiers[i].tier === "trial");
  const free = biz.filter((b, i) => tiers[i].tier === "free");
  const posPaid = biz.filter((b, i) => tiers[i].tier === "pro" && posInfo(b).has && !posInfo(b).trial);
  const mrr = active.length * PRICE + posPaid.length * POS_PRICE;

  const draw = () => {
    const q = filter.toLowerCase();
    const rows = biz.filter((b) => !q || `${b.name} ${b.email} ${b.refCode}`.toLowerCase().includes(q));
    root.querySelector(".admin-main").innerHTML = `
      <div class="row between wrap gap">
        <div><h1 class="page-title">Ringkasan langganan</h1><span class="muted small">${fmtDate(new Date())}</span></div>
        <label class="search search-sm"><span class="sr">Cari bisnes</span>${icon("search", 18, "#6B726C")}<input id="q" type="search" placeholder="Cari bisnes, emel atau kod" value="${esc(filter)}"></label>
      </div>
      <section class="kpis">
        <div class="stat stat-dark"><span class="label">Hasil bulanan (MRR)</span><b data-count="${mrr}" data-fmt="rm">${rm(mrr)}</b><span class="small">${active.length} Pro × ${rm(PRICE)} + ${posPaid.length} POS × ${rm(POS_PRICE)}</span></div>
        <div class="stat"><span class="label">Pro berbayar</span><b>${active.length}</b><span class="muted small">${soon.length} tamat dalam 7 hari</span></div>
        <div class="stat"><span class="label">Dalam percubaan</span><b class="warn">${trial.length}</b><span class="muted small">bakal pelanggan Pro</span></div>
        <div class="stat"><span class="label">Pelan Percuma</span><b>${free.length}</b><span class="muted small">daripada ${biz.length} berdaftar · ${biz.length ? Math.round((active.length / biz.length) * 100) : 0}% naik taraf</span></div>
      </section>
      <div class="admin-grid">
        <section class="card">
          <div class="row between"><h2 class="h2">Pelanggan</h2><span class="muted small">Tekan nama untuk butiran</span></div>
          <div class="tbl-wrap"><table class="tbl">
            <thead><tr><th>Bisnes</th><th>Kod</th><th>Status</th><th>Pro hingga</th><th><span class="sr">Tindakan</span></th></tr></thead>
            <tbody>${rows.map((b) => {
              const s = bizStatus(b);
              return `<tr>
                <td><a href="#/admin/biz/${esc(b.id)}" class="strong link-plain">${esc(b.name)}</a><span class="muted small block">${esc(b.email)}</span></td>
                <td class="small">${esc(b.refCode || "")}</td>
                <td><span class="tag ${s.cls}">${esc(s.label)}</span></td>
                <td class="small nowrap">${fmtDate(b.activeUntil)}</td>
                <td class="right"><button type="button" class="btn btn-ghost btn-sm" data-ext="${esc(b.id)}">Beri Pro 30 hari</button></td>
              </tr>`;
            }).join("") || `<tr><td colspan="5" class="muted small">Tiada bisnes.</td></tr>`}</tbody>
          </table></div>
        </section>
        <section class="card stack-sm">
          <h2 class="h2">Menunggu semakan (${pending.length})</h2>
          <span class="muted small">Semak no. rujukan dalam app TNG / bank anda, kemudian sahkan.</span>
          ${pending.map((p) => `
            <div class="pending">
              <div class="row between"><b>${esc(p.bizName)}</b><b>${rm(p.amount || PRICE)}</b></div>
              <span class="tag ${p.plan === "pos" || p.plan === "pro_pos" ? "tag-gold" : "tag-ok"} self-start">${esc(planName(p))}</span>
              <span class="muted small">${esc(methodName(p.method))} · Ruj. ${esc(p.ref)} · ${esc(p.refCode || "")}</span>
              <span class="muted tiny">${fmtDate(p.createdAt, true)}</span>
              <div class="row gap-sm">
                <button type="button" class="btn btn-ghost btn-sm grow" data-rej="${esc(p.id)}">Tolak</button>
                <button type="button" class="btn btn-primary btn-sm grow" data-ok="${esc(p.id)}">Sahkan &amp; lanjut</button>
              </div>
            </div>`).join("") || `<p class="muted small">Tiada bayaran menunggu.</p>`}
        </section>
      </div>`;

    const qi = root.querySelector("#q");
    qi.addEventListener("input", () => { root.querySelector(".admin-main").classList.add("still"); filter = qi.value; const pos = qi.selectionStart; draw(); const n = root.querySelector("#q"); n.focus(); n.setSelectionRange(pos, pos); });
    root.querySelectorAll("[data-ext]").forEach((btn) => btn.addEventListener("click", async () => {
      const b = biz.find((x) => x.id === btn.dataset.ext);
      if (!(await confirmBox(`Beri ${b.name} Pro 30 hari tanpa rekod bayaran?`, { okLabel: "Beri Pro" }))) return;
      try { const n = await extend(b); toast(`${b.name} aktif hingga ${fmtDate(n)}.`); list(root); } catch (e) { toast(authError(e), "bad"); }
    }));
    root.querySelectorAll("[data-ok]").forEach((btn) => btn.addEventListener("click", async () => {
      const p = pending.find((x) => x.id === btn.dataset.ok);
      const b = biz.find((x) => x.id === p.bizId);
      if (!b) return toast("Bisnes tidak dijumpai.", "bad");
      btn.disabled = true;
      try { const n = await extend(b, p.id, p.plan || "pro"); toast(`Disahkan. ${planName(p)} ${b.name} aktif hingga ${fmtDate(n)}.`); list(root); }
      catch (e) { toast(authError(e), "bad"); btn.disabled = false; }
    }));
    root.querySelectorAll("[data-rej]").forEach((btn) => btn.addEventListener("click", async () => {
      const p = pending.find((x) => x.id === btn.dataset.rej);
      if (!(await confirmBox(`Tolak bayaran ${p.bizName} (ruj. ${p.ref})?`, { okLabel: "Tolak", danger: true }))) return;
      try { await updateDoc(doc(db, "subPayments", p.id), { status: "rejected", reviewedAt: serverTimestamp(), reviewedBy: state.user.uid }); toast("Bayaran ditolak."); list(root); }
      catch (e) { toast(authError(e), "bad"); }
    }));
  };
  draw();
}

export async function detail(root, [id]) {
  root.innerHTML = adminShell("list", loading());
  bindOut(root);
  const [bs, hist] = await Promise.all([
    getDoc(doc(db, "businesses", id)),
    getDocs(query(collection(db, "subPayments"), where("bizId", "==", id)))
  ]);
  if (!bs.exists()) { root.querySelector(".admin-main").innerHTML = `<p>Bisnes tidak dijumpai.</p>`; return; }
  const b = { id: bs.id, ...bs.data() };
  const s = bizStatus(b);
  const pays = hist.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, c) => (c.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const st = b.stats || {};

  root.querySelector(".admin-main").innerHTML = `
    <a href="#/admin" class="link back-link">${icon("back", 16)} Semua pelanggan</a>
    <div class="row wrap gap">
      <span class="avatar avatar-lg">${esc(initials(b.name))}</span>
      <div class="grow">
        <div class="row gap-sm wrap"><h1 class="page-title">${esc(b.name)}</h1><span class="tag ${s.cls}">${esc(s.label)}</span></div>
        <span class="muted small">Pro hingga ${fmtDate(b.activeUntil)} · POS hingga ${fmtDate(b.posUntil)} · Kod ${esc(b.refCode || "—")}</span>
      </div>
      <div class="row gap-sm wrap">
        <button type="button" class="btn btn-primary" id="ext">Beri Pro 30 hari</button>
        <button type="button" class="btn btn-gold" id="ext-pos">Beri POS 30 hari</button>
        <a class="btn btn-ghost" target="_blank" rel="noopener" href="${esc(waLink(b.phone, `Salam ${b.ownerName || ""}, ${toDate(b.activeUntil) ? "langganan MY VENDOR Pro untuk " + b.name + " tamat pada " + fmtDate(b.activeUntil) : b.name + " kini di pelan Percuma MY VENDOR"}. Naik taraf ke Pro RM20 sebulan (tambah POS +RM10) di app (Tetapan > Naik taraf). Terima kasih!`))}">Hantar peringatan</a>
        <button type="button" class="btn btn-ghost bad" id="lock">${b.status === "locked" ? "Buka kunci" : "Kunci akaun"}</button>
      </div>
    </div>
    <div class="admin-grid even">
      <section class="card stack-sm">
        <h2 class="h2">Maklumat bisnes</h2>
        ${[["Pemilik", b.ownerName], ["Emel", b.email], ["Telefon", b.phone], ["Didaftar", fmtDate(b.createdAt)]].map(([k, v]) => `<div class="row between small"><span class="muted">${k}</span><b>${esc(v || "—")}</b></div>`).join("")}
      </section>
      <section class="card stack-sm">
        <h2 class="h2">Penggunaan (kiraan sahaja)</h2>
        <div class="grid-3 tight">
          <div class="mini"><span>Vendor</span><b>${num(st.vendors)}</b></div>
          <div class="mini"><span>Produk</span><b>${num(st.products)}</b></div>
          <div class="mini"><span>Hantaran</span><b>${num(st.deliveries)}</b></div>
        </div>
      </section>
    </div>
    <section class="card">
      <h2 class="h2">Sejarah bayaran langganan</h2>
      <div class="tbl-wrap"><table class="tbl">
        <thead><tr><th>Tarikh</th><th>Pakej</th><th>Kaedah</th><th>Rujukan</th><th>Status</th><th class="num">Jumlah</th></tr></thead>
        <tbody>${pays.map((p) => `<tr><td class="nowrap">${fmtDate(p.createdAt)}</td><td>${esc(planName(p))}</td><td>${esc(methodName(p.method))}</td><td>${esc(p.ref)}</td><td><span class="tag ${p.status === "approved" ? "tag-ok" : p.status === "rejected" ? "tag-bad" : "tag-warn"}">${p.status === "approved" ? "Disahkan" : p.status === "rejected" ? "Ditolak" : "Menunggu"}</span></td><td class="num">${rm(p.amount || PRICE)}</td></tr>`).join("") || `<tr><td colspan="6" class="muted small">Tiada rekod.</td></tr>`}</tbody>
      </table></div>
    </section>
    <p class="muted small">Untuk memadam akaun dan semua data atas permintaan pemilik, padam dokumen <code>businesses/${esc(b.id)}</code> beserta sub-koleksinya di Firebase Console, dan pengguna di Authentication.</p>`;

  root.querySelector("#ext").addEventListener("click", async () => {
    if (!(await confirmBox(`Beri ${b.name} Pro 30 hari?`, { okLabel: "Beri Pro" }))) return;
    try { const n = await extend(b); toast(`Aktif hingga ${fmtDate(n)}.`); detail(root, [id]); } catch (e) { toast(authError(e), "bad"); }
  });
  root.querySelector("#ext-pos").addEventListener("click", async () => {
    if (!(await confirmBox(`Beri ${b.name} Add-on POS 30 hari? (POS hanya berfungsi jika akaun juga Pro.)`, { okLabel: "Beri POS" }))) return;
    try { const n = await extend(b, null, "pos"); toast(`POS aktif hingga ${fmtDate(n)}.`); detail(root, [id]); } catch (e) { toast(authError(e), "bad"); }
  });
  root.querySelector("#lock").addEventListener("click", async () => {
    const locking = b.status !== "locked";
    if (locking && !(await confirmBox(`Kunci akaun ${b.name}? Mereka tidak boleh tambah atau ubah data sehingga dibuka (termasuk pelan Percuma).`, { okLabel: "Kunci", danger: true }))) return;
    try { await updateDoc(doc(db, "businesses", b.id), { status: locking ? "locked" : "active" }); toast(locking ? "Akaun dikunci." : "Kunci dibuka."); detail(root, [id]); }
    catch (e) { toast(authError(e), "bad"); }
  });
}

function bindOut(root) {
  root.querySelector("#a-out")?.addEventListener("click", () => signOut(auth));
}

// Shown when someone opens /admin without admin access: explains exactly how to fix it.
export async function help(root) {
  const u = state.user || {};
  const err = state.adminError;
  root.innerHTML = `
  <div class="auth">
    <div class="auth-hero">
      <span class="blob blob-a" aria-hidden="true"></span><span class="blob blob-b" aria-hidden="true"></span>
      <div class="brand"><span class="brand-mark">${LOGO}</span><span><span class="brand-name">MY VENDOR</span><span class="brand-tag">PANEL ADMIN</span></span></div>
      <div class="auth-copy"><h1>Akaun ini belum admin</h1><p>Panel admin hanya untuk akaun yang didaftarkan dalam koleksi <b>admins</b>.</p></div>
    </div>
    <div class="auth-panel">
      <div class="glass auth-card stack">
        ${err ? `<div class="result result-warn small">Semakan admin gagal: ${esc(err.code === "permission-denied" ? "Firestore menolak akses — pastikan firestore.rules terkini sudah di-Publish." : err.message || err)}</div>` : ""}
        <div class="field"><span class="label">Emel akaun</span><b>${esc(u.email || "—")}</b></div>
        <div class="field"><span class="label">UID akaun ini</span>
          <div class="refbox refbox-light"><code class="grow uid">${esc(u.uid || "—")}</code><button type="button" class="btn btn-gold btn-sm" id="copy-uid">Salin</button></div>
        </div>
        <ol class="steps small">
          <li>Buka Firebase Console → <b>Firestore Database → Data</b>.</li>
          <li>Cipta collection <code>admins</code> (huruf kecil).</li>
          <li>Document ID: tampal <b>UID di atas</b>. Tambah field <code>name</code> = <code>Admin</code>. Save.</li>
          <li>Kembali ke sini dan tekan <b>Semak semula</b>.</li>
        </ol>
        <button type="button" class="btn btn-primary btn-block" id="recheck">Semak semula</button>
        <a href="#/dashboard" class="btn btn-ghost btn-block">Ke dashboard</a>
      </div>
    </div>
  </div>`;
  root.querySelector("#copy-uid").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(u.uid || ""); toast("UID disalin."); } catch { toast("Salin UID secara manual.", "warn"); }
  });
  root.querySelector("#recheck").addEventListener("click", () => location.reload());
}
