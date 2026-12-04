import { auth, signOut, updatePassword } from "../firebase.js";
import { state, shell, esc, rm, icon, fmtDate, toDate, loading, toast, busy, authError, formData, modal, downloadCSV, num, planInfo, planLabel, usage, LIMITS, PRICE, TRIAL_DAYS, requirePro, POS_PRICE, PLANS, posInfo, hasPos, posUpsell } from "../ui.js";
import { updateBusinessProfile, submitSubPayment, myPendingSubPayment, getVendors, getProducts, outstanding } from "../data.js";

// Payment details for the RM20 subscription
export const PAY = {
  amount: 20,
  tngLink: "https://payment.tngdigital.com.my/sc/bDLnz6V2Kp",
  qrImage: "/img/duitnow-qr.png",
  qrName: "Abdul Nafiq bin Ahmad Badli"
};

function subCard() {
  const p = planInfo();
  const u = usage();
  let line = "", width = 0, cta = "Naik taraf ke Pro";
  if (p.tier === "pro") { line = `Aktif hingga ${fmtDate(p.paidUntil)} · ${p.daysLeft} hari lagi`; width = Math.min(100, Math.round((p.daysLeft / 30) * 100)); cta = "Bayar RM20 untuk bulan depan"; }
  else if (p.tier === "trial") { line = `Percubaan tamat ${fmtDate(p.trialEnds)} · ${p.daysLeft} hari lagi`; width = Math.round((p.daysLeft / TRIAL_DAYS) * 100); }
  else if (p.tier === "free") { line = `${u.vendors}/${LIMITS.vendors} vendor · ${u.products}/${LIMITS.products} produk · ${u.monthDeliveries}/${LIMITS.deliveriesPerMonth} hantaran bulan ini`; width = Math.min(100, Math.round((u.monthDeliveries / LIMITS.deliveriesPerMonth) * 100)); }
  else line = "Akaun dikunci oleh admin.";
  return `
  <section class="card card-dark stack-sm sub-card">
    <div class="row between"><span class="gold strong tracking">PELAN ANDA</span><span class="pill pill-light">${planLabel(p.tier)}</span></div>
    <div class="row gap-xs baseline"><b class="xl">${p.tier === "free" ? "Percuma" : rm(PRICE)}</b><span class="small">${p.tier === "free" ? "dengan had" : p.tier === "trial" ? "percuma semasa percubaan" : "sebulan"}</span></div>
    <div class="small">${esc(line)}</div>
    <div class="meter meter-gold"><span style="width:${Math.max(width, 3)}%"></span></div>
    ${p.tier === "locked" ? "" : `<a href="#/subscribe" class="btn btn-gold btn-block">${cta}</a>`}
    ${p.tier === "locked" ? "" : posLine()}
  </section>`;
}

function posLine() {
  const x = posInfo();
  const txt = x.has
    ? (x.trial && !(x.posUntil && x.posUntil > new Date()) ? `Termasuk dalam percubaan · ${x.daysLeft} hari lagi` : `Aktif hingga ${fmtDate(x.posUntil)} · ${x.daysLeft} hari lagi`)
    : x.need === "pro" ? `Perlu Pro · +${rm(POS_PRICE)} sebulan` : `Belum aktif · +${rm(POS_PRICE)} sebulan`;
  return `<a href="#/subscribe/pos" class="addon-row">
      <span class="addon-ico">${icon("pos", 18, "#1F3D2B")}</span>
      <span class="grow"><b class="block">Add-on POS</b><span class="small">${esc(txt)}</span></span>
      <span class="pill ${x.has ? "pill-light" : "pill-gold"}">${x.has ? "Aktif" : "Tambah"}</span>
    </a>`;
}

export async function settings(root) {
  const b = state.biz || {};
  root.innerHTML = shell({ title: "Tetapan", tab: "settings", back: "#/dashboard", body: `
    <section class="card row gap-sm">
      <span class="avatar avatar-lg gold-bg">${esc((b.name || "?").slice(0, 2).toUpperCase())}</span>
      <div class="grow"><b class="block lg">${esc(b.name)}</b><span class="muted small">${esc(b.email)} · ${esc(b.phone)}</span></div>
      <button type="button" class="btn btn-ghost btn-sm" id="edit">Edit</button>
    </section>
    ${subCard()}
    <section class="card list">
      <button type="button" class="list-row" id="pw">${icon("lock", 20)}<span class="grow strong">Tukar kata laluan</span></button>
      <button type="button" class="list-row" id="posqr">${icon("qr", 20)}<span class="grow strong">QR bayaran POS</span><span class="muted small">${b.posQr ? "Sudah dimuat naik" : "Belum ada"}</span></button>
      <button type="button" class="list-row" id="export">${icon("download", 20)}<span class="grow strong">Eksport data saya</span><span class="muted small">CSV</span></button>
      <button type="button" class="list-row" id="privacy">${icon("shield", 20)}<span class="grow strong">Privasi data</span></button>
      ${state.isAdmin ? `<a class="list-row" href="#/admin">${icon("user", 20)}<span class="grow strong">Panel admin</span></a>` : ""}
      <button type="button" class="list-row bad" id="out">${icon("logout", 20, "#8A2F1E")}<span class="grow strong">Log keluar</span></button>
    </section>
    <p class="muted tiny center">MY VENDOR v1.1 · Kod rujukan anda: ${esc(b.refCode || "—")}</p>` });

  root.querySelector("#edit").addEventListener("click", () => modal(`
    <h2 class="card-title">Edit profil bisnes</h2>
    <form id="ef" class="stack" novalidate>
      <div class="field"><label for="e-name">Nama bisnes</label><input id="e-name" name="name" required value="${esc(b.name)}"></div>
      <div class="field"><label for="e-owner">Nama pemilik</label><input id="e-owner" name="ownerName" required value="${esc(b.ownerName)}"></div>
      <div class="field"><label for="e-phone">No. telefon</label><input id="e-phone" name="phone" type="tel" value="${esc(b.phone)}"></div>
      <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Batal</button><button class="btn btn-primary grow" type="submit">Simpan</button></div>
    </form>`, {
    onMount: (m, close) => m.querySelector("#ef").addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim() || !d.ownerName.trim()) return toast("Nama diperlukan.", "bad");
      try { await updateBusinessProfile({ name: d.name.trim(), ownerName: d.ownerName.trim(), phone: d.phone.trim() }); toast("Profil dikemas kini."); close(); settings(root); }
      catch (err) { toast(authError(err), "bad"); }
    })
  }));

  root.querySelector("#pw").addEventListener("click", () => modal(`
    <h2 class="card-title">Tukar kata laluan</h2>
    <form id="pwf" class="stack" novalidate>
      <div class="field"><label for="n-pw">Kata laluan baru</label><input id="n-pw" name="pw" type="password" minlength="6" autocomplete="new-password" required></div>
      <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Batal</button><button class="btn btn-primary grow" type="submit">Simpan</button></div>
    </form>`, {
    onMount: (m, close) => m.querySelector("#pwf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const pw = e.target.pw.value;
      if (pw.length < 6) return toast("Minimum 6 aksara.", "bad");
      try { await updatePassword(auth.currentUser, pw); toast("Kata laluan ditukar."); close(); }
      catch (err) { toast(authError(err), "bad"); }
    })
  }));

  root.querySelector("#export").addEventListener("click", async (e) => {
    if (!requirePro("Eksport data")) return;
    const btn = e.currentTarget;
    busy(btn, true, "Menyediakan…");
    try {
      const [vendors, products] = await Promise.all([getVendors(), getProducts()]);
      downloadCSV("myvendor-vendor.csv", [["Nama", "Telefon", "Alamat", "Nota", "Aktif", "Jumlah jualan (RM)", "Dibayar (RM)", "Tertunggak (RM)"],
        ...vendors.map((v) => [v.name, v.phone, v.address, v.notes, v.active !== false ? "Ya" : "Tidak", num(v.totalDue).toFixed(2), num(v.totalPaid).toFixed(2), outstanding(v).toFixed(2)])]);
      downloadCSV("myvendor-produk.csv", [["Nama", "Kategori", "Kos (RM)", "Harga vendor (RM)", "Runcit (RM)", "Tersedia"],
        ...products.map((p) => [p.name, p.category, num(p.cost).toFixed(2), num(p.price).toFixed(2), num(p.retail).toFixed(2), p.available !== false ? "Ya" : "Tidak"])]);
      toast("Fail dimuat turun. Laporan hantaran ada di menu Laporan.");
    } catch (err) { toast(authError(err), "bad"); }
    busy(btn, false);
  });

  root.querySelector("#posqr").addEventListener("click", () => {
    if (!hasPos()) return posUpsell();
    modal(`
      <h2 class="card-title">QR bayaran POS</h2>
      <p class="modal-text">Muat naik gambar QR DuitNow / TNG kedai anda. Ia dipaparkan kepada pelanggan bila mereka pilih bayar QR di POS.</p>
      ${b.posQr ? `<img src="${esc(b.posQr)}" alt="QR semasa" class="qr center-block">` : ""}
      <label class="btn btn-ghost btn-block" for="qr-file">${icon("download", 18)} Pilih gambar QR</label>
      <input id="qr-file" type="file" accept="image/*" class="sr">
      <div class="row gap">${b.posQr ? `<button type="button" class="btn btn-ghost grow bad" id="qr-del">Buang</button>` : ""}<button type="button" class="btn btn-primary grow" data-close>Tutup</button></div>`, {
      onMount: (m, close) => {
        m.querySelector("#qr-file").addEventListener("change", async (e) => {
          const f = e.target.files[0];
          if (!f) return;
          try {
            const dataUrl = await shrinkImage(f, 640);
            await updateBusinessProfile({ posQr: dataUrl });
            toast("QR disimpan.");
            close(); settings(root);
          } catch (err) { toast(authError(err), "bad"); }
        });
        m.querySelector("#qr-del")?.addEventListener("click", async () => {
          try { await updateBusinessProfile({ posQr: null }); toast("QR dibuang."); close(); settings(root); } catch (err) { toast(authError(err), "bad"); }
        });
      }
    });
  });

  root.querySelector("#privacy").addEventListener("click", () => modal(`
    <h2 class="card-title">Privasi data</h2>
    <p class="modal-text">Data vendor, produk, hantaran dan bayaran anda disimpan dalam ruang bisnes anda sendiri. Tiada pelanggan lain boleh melihatnya, dan admin MY VENDOR hanya melihat maklumat langganan (nama bisnes, emel, telefon, tarikh aktif).</p>
    <p class="modal-text">Untuk memadam akaun dan semua data, hubungi admin.</p>
    <button type="button" class="btn btn-primary btn-block" data-close>Faham</button>`));

  root.querySelector("#out").addEventListener("click", () => signOut(auth));
}

export async function subscribe(root, params = []) {
  const b = state.biz || {};
  const plan = planInfo();
  const pos = posInfo();
  const paidPro = plan.tier === "pro";
  // Packages on offer: POS-only top-up is for paid Pro accounts
  const choices = paidPro ? ["pro", "pro_pos", "pos"] : ["pro", "pro_pos"];
  let pick = params[0] === "pos" ? (paidPro ? "pos" : "pro_pos") : "pro";
  root.innerHTML = shell({ title: plan.tier === "pro" ? "Bayar langganan" : "Naik taraf ke Pro", tab: "settings", back: "#/settings", body: loading() });
  let pending = null;
  try { pending = await myPendingSubPayment(); } catch (e) { console.error(e); }
  const until = toDate(b.activeUntil);
  const plus30 = (d) => { const base = d && d > new Date() ? d : new Date(); return new Date(base.getTime() + 30 * 86400000); };
  const next = plus30(until);
  const nextPos = plus30(pos.posUntil);
  const pkgNote = (k) => k === "pos" ? `POS 30 hari · aktif hingga ${fmtDate(nextPos)}` : k === "pro_pos" ? `Pro + POS 30 hari · aktif hingga ${fmtDate(next)}` : `Pro 30 hari · aktif hingga ${fmtDate(next)}`;
  const pkgDesc = { pro: "Semua ciri Pro, tanpa POS", pro_pos: "Semua ciri Pro + sistem POS tunai & QR", pos: "Tambah POS pada Pro anda" };

  const row = (label, free, pro) => `<tr><td>${label}</td><td class="num">${free}</td><td class="num strong forest">${pro}</td></tr>`;
  root.querySelector(".content").innerHTML = `
    ${plan.tier === "pro" ? "" : `
    <section class="card">
      <div class="row between"><h2 class="h2">Percuma vs Pro</h2><span class="pill">${planLabel(plan.tier)}${plan.tier === "trial" ? ` · ${plan.daysLeft} hari lagi` : ""}</span></div>
      <div class="tbl-wrap"><table class="tbl compare">
        <thead><tr><th></th><th class="num">Percuma</th><th class="num">Pro ${rm(PRICE)}</th></tr></thead>
        <tbody>
          ${row("Vendor", LIMITS.vendors, "Tanpa had")}
          ${row("Produk", LIMITS.products, "Tanpa had")}
          ${row("Hantaran sebulan", LIMITS.deliveriesPerMonth, "Tanpa had")}
          ${row("Laporan bulan lepas", "—", "✓")}
          ${row("Eksport CSV / PDF", "—", "✓")}
          ${row("Resit tanpa jenama MY VENDOR", "—", "✓")}
          ${row("Penyata WhatsApp ke semua vendor", "—", "✓")}
          ${row("Senarai perlu dikutip &amp; tertunggak", "—", "✓")}
          ${row("Sistem POS (tunai &amp; QR)", "—", `Add-on +${rm(POS_PRICE)}`)}
        </tbody>
      </table></div>
      <p class="hint">Data anda kekal walaupun turun ke Percuma.</p>
    </section>`}
    <h2 class="h2">Pilih pakej</h2>
    <div class="pkgs" role="radiogroup" aria-label="Pakej">
      ${choices.map((k) => `
        <label class="pkg">
          <input type="radio" name="pkg" value="${k}" ${k === pick ? "checked" : ""}>
          <span class="pkg-body">
            <span class="row between"><b>${PLANS[k].label}</b><b class="pkg-price">${rm(PLANS[k].amount)}<span class="tiny">/bulan</span></b></span>
            <span class="muted small">${pkgDesc[k]}</span>
            ${k === "pro_pos" ? `<span class="pkg-tag">${rm(PRICE)} + POS ${rm(POS_PRICE)}</span>` : ""}
          </span>
        </label>`).join("")}
    </div>
    <section class="card card-dark stack-xs sub-card">
      <span class="gold strong small">Jumlah perlu dibayar</span>
      <b class="xxl" id="pay-amt">${rm(PLANS[pick].amount)}</b>
      <span class="small" id="pay-note">${pkgNote(pick)} selepas disahkan</span>
      <div class="refbox">
        <span class="grow small">Tulis kod ini di ruangan nota / rujukan bayaran<b class="block code">${esc(b.refCode || "")}</b></span>
        <button type="button" class="btn btn-gold btn-sm" id="copy">Salin</button>
      </div>
    </section>

    ${pending ? `
      <section class="result result-warn stack-xs" role="status">
        <b>${icon("clock", 18)} Menunggu semakan admin</b>
        <span class="small">${esc((PLANS[pending.plan || "pro"] || PLANS.pro).label)} ${rm(pending.amount || PRICE)} · ${esc(methodName(pending.method))} (ruj. ${esc(pending.ref)}) dihantar ${fmtDate(pending.createdAt, true)}. ${plan.tier === "pro" ? `Pro anda kekal aktif hingga ${fmtDate(until)}.` : "Pro akan diaktifkan sebaik bayaran disahkan."}</span>
      </section>` : ""}

    <h2 class="h2">1. Bayar guna salah satu cara</h2>
    <section class="card stack-sm">
      <div><b class="block">Touch 'n Go eWallet</b><span class="muted small">Buka app TNG terus dari telefon ini dan bayar <b class="pay-amt2">${rm(PLANS[pick].amount)}</b></span></div>
      <a class="btn btn-primary btn-block" href="${PAY.tngLink}" target="_blank" rel="noopener">Bayar dengan TNG eWallet ${icon("ext", 16, "#E3CB8A")}</a>
    </section>
    <section class="card stack-sm center">
      <div class="left self-stretch"><b class="block">Atau imbas DuitNow QR</b><span class="muted small">Boleh guna mana-mana app bank atau e-wallet</span></div>
      <img src="${PAY.qrImage}" alt="DuitNow QR atas nama ${esc(PAY.qrName)}" class="qr" width="220" height="276">
      <a class="btn btn-ghost btn-sm" href="${PAY.qrImage}" download="MYVENDOR-DuitNow-QR.png">${icon("download", 16)} Simpan QR</a>
    </section>

    <h2 class="h2">2. Sahkan bayaran anda</h2>
    <form id="sf" class="stack" novalidate>
      <fieldset class="field"><legend>Cara bayar</legend>
        <div class="chips">
          <label class="chip-radio"><input type="radio" name="method" value="tng" checked><span>TNG eWallet</span></label>
          <label class="chip-radio"><input type="radio" name="method" value="duitnow"><span>DuitNow QR</span></label>
        </div>
      </fieldset>
      <div class="field"><label for="s-ref">No. rujukan transaksi</label><input id="s-ref" name="ref" required placeholder="Salin dari resit TNG / bank" autocomplete="off"></div>
      <button class="btn btn-gold btn-block btn-lg" type="submit">${pending ? "Hantar bayaran lain" : "Hantar untuk semakan"}</button>
    </form>
    `;

  root.querySelectorAll('[name="pkg"]').forEach((r) => r.addEventListener("change", () => {
    pick = r.value;
    root.querySelector("#pay-amt").textContent = rm(PLANS[pick].amount);
    root.querySelector("#pay-note").textContent = pkgNote(pick) + " selepas disahkan";
    root.querySelector(".pay-amt2").textContent = rm(PLANS[pick].amount);
  }));
  root.querySelector("#copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(b.refCode || ""); toast("Kod disalin."); } catch { toast("Salin kod secara manual: " + b.refCode, "warn"); }
  });
  root.querySelector("#out")?.addEventListener("click", () => signOut(auth));
  root.querySelector("#sf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (!d.ref || d.ref.trim().length < 4) return toast("Masukkan no. rujukan transaksi.", "bad");
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true, "Menghantar…");
    try { await submitSubPayment({ method: d.method, ref: d.ref, plan: pick }); toast(`Dihantar. Admin akan semak dan aktifkan ${PLANS[pick].label} untuk anda.`); subscribe(root); }
    catch (err) { toast(authError(err), "bad"); busy(btn, false); }
  });
}

export const methodName = (m) => ({ tng: "TNG eWallet", duitnow: "DuitNow QR" }[m] || m);

// Resize an image in the browser and return a compact JPEG data URL (kept small enough for Firestore)
function shrinkImage(file, max) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src);
      const out = c.toDataURL("image/jpeg", 0.85);
      if (out.length > 600000) return reject(new Error("Gambar terlalu besar. Cuba gambar lain."));
      resolve(out);
    };
    img.onerror = () => reject(new Error("Fail bukan gambar yang sah."));
    img.src = URL.createObjectURL(file);
  });
}
