import { shell, esc, rm, int, pct, icon, fmtDate, loading, num, initials, modal, toast, formData, busy, authError, waLink, empty, state, confirmBox, checkLimit, requirePro, isPro, proLock, brandLine } from "../ui.js";
import { getVendors, getVendor, saveVendor, setVendorActive, getVendorDeliveries, getVendorPayments, outstanding } from "../data.js";
import { go } from "../app.js";

let listFilter = "all";
let search = "";

function vendorForm(v = {}) {
  return `
    <h2 class="card-title">${v.id ? "Edit vendor" : "Tambah vendor"}</h2>
    <form id="vf" class="stack" novalidate>
      <div class="field"><label for="v-name">Nama kedai / vendor</label><input id="v-name" name="name" required value="${esc(v.name)}" placeholder="cth. Kafe Seri Pagi"></div>
      <div class="field"><label for="v-phone">No. telefon (WhatsApp)</label><input id="v-phone" name="phone" type="tel" value="${esc(v.phone)}" placeholder="01X-XXX XXXX"></div>
      <div class="field"><label for="v-address">Alamat / kawasan</label><input id="v-address" name="address" value="${esc(v.address)}" placeholder="cth. Taman Jaya"></div>
      <div class="field"><label for="v-notes">Nota</label><textarea id="v-notes" name="notes" rows="2" placeholder="cth. Kutip setiap Isnin pagi">${esc(v.notes)}</textarea></div>
      <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Batal</button><button class="btn btn-primary grow" type="submit">Simpan</button></div>
    </form>`;
}

export function openVendorForm(v, onSaved) {
  modal(vendorForm(v || {}), {
    onMount: (m, close) => m.querySelector("#vf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim()) return toast("Nama vendor diperlukan.", "bad");
      const btn = e.target.querySelector("[type=submit]");
      busy(btn, true);
      try {
        await saveVendor(v?.id, d);
        toast("Vendor disimpan.");
        close();
        onSaved && onSaved();
      } catch (err) { toast(authError(err), "bad"); busy(btn, false); }
    })
  });
}

export async function list(root) {
  const addBtn = `<button type="button" class="btn btn-gold btn-sm" id="add">${icon("plus", 18, "#1F3D2B", 2.4)} Tambah</button>`;
  root.innerHTML = shell({ title: "Vendor", tab: "vendors", action: addBtn, body: loading() });
  const vendors = await getVendors();

  const draw = () => {
    const q = search.toLowerCase();
    const rows = vendors
      .filter((v) => listFilter === "all" || (listFilter === "active" && v.active !== false) || (listFilter === "owe" && outstanding(v) > 0))
      .filter((v) => !q || (v.name + " " + (v.address || "")).toLowerCase().includes(q));
    const chip = (k, l) => `<button type="button" class="chip ${listFilter === k ? "on" : ""}" data-f="${k}" aria-pressed="${listFilter === k}">${l}</button>`;
    root.querySelector(".content").innerHTML = `
      <label class="search"><span class="sr">Cari vendor</span>${icon("search", 18, "#6B726C")}<input id="q" type="search" placeholder="Cari nama kedai atau kawasan" value="${esc(search)}"></label>
      <div class="chips">${chip("all", `Semua (${vendors.length})`)}${chip("active", "Aktif")}${chip("owe", "Tertunggak")}</div>
      ${vendors.some((v) => outstanding(v) > 0) ? `<button type="button" class="btn btn-ghost btn-block" id="bulk">${icon("wa", 18)} Hantar penyata ke semua vendor tertunggak ${isPro() ? "" : proLock()}</button>` : ""}
      ${rows.length ? rows.map((v) => {
        const owe = outstanding(v);
        return `
        <a href="#/vendor/${esc(v.id)}" class="card card-link row gap-sm ${v.active === false ? "dim" : ""}">
          <span class="avatar">${esc(initials(v.name))}</span>
          <span class="grow">
            <b class="block">${esc(v.name)}</b>
            <span class="muted small block">${esc(v.address || v.phone || "")}${v.active === false ? " · Tidak aktif" : ""}</span>
            <span class="small strong ${owe > 0 ? "bad" : "good"}">${owe > 0 ? "Tertunggak " + rm(owe) : "Tiada tunggakan"}</span>
          </span>
          ${icon("chev", 18, "#8A918B")}
        </a>`;
      }).join("") : empty(vendors.length ? "Tiada vendor sepadan." : "Belum ada vendor. Tambah kedai pertama yang anda hantar stok.")}`;
    root.querySelectorAll("[data-f]").forEach((b) => b.addEventListener("click", () => { listFilter = b.dataset.f; draw(); }));
    const qi = root.querySelector("#q");
    qi.addEventListener("input", () => { root.querySelector(".content").classList.add("still"); search = qi.value; const pos = qi.selectionStart; draw(); const n = root.querySelector("#q"); n.focus(); n.setSelectionRange(pos, pos); });
  };
  root.innerHTML = shell({ title: "Vendor", tab: "vendors", action: addBtn, body: "" });
  draw();
  root.querySelector("#add").addEventListener("click", () => { if (checkLimit("vendors")) openVendorForm(null, () => list(root)); });
  root.querySelector("#bulk")?.addEventListener("click", () => {
    if (!requirePro("Penyata WhatsApp ke semua vendor")) return;
    const owing = vendors.filter((v) => outstanding(v) > 0 && v.phone);
    modal(`
      <h2 class="card-title">Penyata WhatsApp</h2>
      <p class="modal-text">${owing.length ? "Tekan setiap vendor untuk buka WhatsApp dengan penyata tunggakan yang sudah ditulis." : "Tiada vendor tertunggak yang ada no. telefon."}</p>
      <div class="list card">${owing.map((v) => `
        <a class="list-row" target="_blank" rel="noopener" data-sent href="${esc(waLink(v.phone, statementText(v)))}">
          <span class="avatar avatar-sm">${esc(initials(v.name))}</span><span class="grow"><b>${esc(v.name)}</b><span class="muted small block">Tertunggak ${rm(outstanding(v))}</span></span>${icon("wa", 18)}
        </a>`).join("")}</div>
      <button type="button" class="btn btn-ghost btn-block" data-close>Tutup</button>`, {
      onMount: (m) => m.querySelectorAll("[data-sent]").forEach((a) => a.addEventListener("click", () => a.classList.add("dim")))
    });
  });
}

function statementText(v) {
  return `Salam ${v.name}, ini penyata daripada ${state.biz?.name || ""}.\nJumlah jualan: ${rm(v.totalDue)}\nSudah dibayar: ${rm(v.totalPaid)}\nBaki tertunggak: ${rm(outstanding(v))}\n\nTerima kasih!${brandLine()}`;
}

let detailTab = "hantar";

export async function detail(root, [id]) {
  root.innerHTML = shell({ title: "Profil vendor", tab: "vendors", back: "#/vendors", body: loading() });
  const [v, dels, pays] = await Promise.all([getVendor(id), getVendorDeliveries(id), getVendorPayments(id)]);
  if (!v) { root.querySelector(".content").innerHTML = empty("Vendor tidak dijumpai."); return; }

  let sent = 0, sold = 0, returned = 0, loss = 0;
  for (const d of dels) {
    sent += num(d.totals?.units);
    if (d.settlement) { sold += num(d.settlement.sold); returned += num(d.settlement.returned); loss += num(d.settlement.loss); }
  }
  const owe = outstanding(v);
  const rate = pct(sold, sold + returned);

  const statement = [
    `Penyata ${state.biz?.name || ""} untuk ${v.name}`,
    `Jumlah dihantar: ${sent} unit`, `Terjual: ${sold} unit`, `Dipulangkan: ${returned} unit`,
    `Jumlah jualan: ${rm(v.totalDue)}`, `Sudah dibayar: ${rm(v.totalPaid)}`, `Baki tertunggak: ${rm(owe)}`,
    "", "Terima kasih!"
  ].join("\n") + brandLine();

  const editBtn = `<button type="button" class="icon-btn" id="edit" aria-label="Edit vendor">${icon("edit", 18, "#F6F4EE")}</button>`;
  root.innerHTML = shell({ title: "Profil vendor", tab: "vendors", back: "#/vendors", action: editBtn, body: `
    <section class="card stack-sm">
      <div class="row gap-sm">
        <span class="avatar avatar-lg">${esc(initials(v.name))}</span>
        <div class="grow"><b class="block lg">${esc(v.name)}</b><span class="muted small">${esc([v.phone, v.address].filter(Boolean).join(" · "))}</span></div>
        <span class="tag ${v.active === false ? "tag-neutral" : "tag-ok"}">${v.active === false ? "Tidak aktif" : "Aktif"}</span>
      </div>
      <div class="row between small strong"><span>Kadar laku (semua masa)</span><span class="forest">${rate}%</span></div>
      <div class="meter meter-sm"><span style="width:${rate}%"></span></div>
      ${v.notes ? `<span class="muted small">Nota: ${esc(v.notes)}</span>` : ""}
    </section>

    <section class="grid-2 stats">
      <div class="stat"><span class="label">Dihantar</span><b>${int(sent)}</b></div>
      <div class="stat"><span class="label">Terjual</span><b class="good">${int(sold)}</b></div>
      <div class="stat"><span class="label">Dipulangkan</span><b>${int(returned)}</b><span class="muted small">rugi ${rm(loss)}</span></div>
      <div class="stat stat-dark"><span class="label">Tertunggak</span><b>${rm(owe)}</b></div>
    </section>

    <section class="grid-3">
      <a href="#/payment/${esc(v.id)}" class="tile tile-dark">${icon("card", 20, "#E3CB8A")}Rekod bayaran</a>
      <a href="#/deliver/${esc(v.id)}" class="tile">${icon("box", 20)}Hantar stok</a>
      ${v.phone ? `<a href="${waLink(v.phone, statement)}" target="_blank" rel="noopener" class="tile">${icon("wa", 20)}Penyata WhatsApp</a>` : `<span class="tile dim" title="Tambah no. telefon dahulu">${icon("wa", 20)}Tiada no. telefon</span>`}
    </section>

    <div class="seg" role="tablist" aria-label="Sejarah vendor">
      ${[["hantar", "Hantaran"], ["bayar", "Bayaran"], ["pulang", "Pulangan"]].map(([k, l]) => `<button type="button" role="tab" class="${detailTab === k ? "on" : ""}" aria-selected="${detailTab === k}" data-t="${k}">${l}</button>`).join("")}
    </div>
    <div class="card list" id="tablist"></div>

    <button type="button" class="btn btn-ghost btn-block" id="toggle">${v.active === false ? "Aktifkan semula vendor" : "Nyahaktifkan vendor"}</button>` });

  const drawTab = () => {
    let rows = "";
    if (detailTab === "hantar") {
      rows = dels.map((d) => `
        <a class="list-row" href="${d.status === "open" ? "#/settle/" + esc(d.id) : "#/receipt/" + esc(d.id)}">
          <span class="grow"><b>${esc(d.code)} · ${int(d.totals?.units)} unit</b><span class="muted small block">${fmtDate(d.deliveredAt)} · ${esc(d.items.map((i) => i.name).join(", "))}</span></span>
          ${d.status === "open" ? `<span class="tag tag-warn">Belum kutip</span>` : `<span class="tag tag-ok">${rm(d.settlement?.due)}</span>`}
        </a>`).join("");
    } else if (detailTab === "bayar") {
      rows = pays.map((p) => `
        <div class="list-row"><span class="grow"><b>${rm(p.amount)}</b><span class="muted small block">${fmtDate(p.date)} · ${esc(methodLabel(p.method))}${p.note ? " · " + esc(p.note) : ""}</span></span></div>`).join("");
    } else {
      rows = dels.filter((d) => d.settlement && d.settlement.returned > 0).map((d) => `
        <div class="list-row"><span class="grow"><b>${int(d.settlement.returned)} unit dipulangkan</b><span class="muted small block">${fmtDate(d.deliveredAt)} · ${esc(d.items.filter((i) => i.left > 0).map((i) => `${i.name} ${i.left}`).join(", "))}</span></span><span class="tag tag-bad">Rugi ${rm(d.settlement.loss)}</span></div>`).join("");
    }
    root.querySelector("#tablist").innerHTML = rows || `<p class="muted small pad">Tiada rekod.</p>`;
    root.querySelectorAll("[data-t]").forEach((b) => {
      b.classList.toggle("on", b.dataset.t === detailTab);
      b.setAttribute("aria-selected", b.dataset.t === detailTab);
    });
  };
  root.querySelectorAll("[data-t]").forEach((b) => b.addEventListener("click", () => { detailTab = b.dataset.t; drawTab(); }));
  drawTab();

  root.querySelector("#edit").addEventListener("click", () => openVendorForm(v, () => detail(root, [id])));
  root.querySelector("#toggle").addEventListener("click", async () => {
    const off = v.active !== false;
    if (off && !(await confirmBox(`Nyahaktifkan ${v.name}? Rekod lama kekal disimpan.`, { okLabel: "Nyahaktifkan" }))) return;
    try { await setVendorActive(v.id, !off); toast(off ? "Vendor dinyahaktifkan." : "Vendor diaktifkan."); detail(root, [id]); }
    catch (err) { toast(authError(err), "bad"); }
  });
}

export const methodLabel = (m) => ({ tunai: "Tunai", bank: "Pindahan bank", qr: "DuitNow QR", tng: "TNG eWallet" }[m] || m || "");
void go;
