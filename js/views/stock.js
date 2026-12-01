import { state, shell, esc, rm, int, icon, fmtDate, loading, num, toast, busy, authError, empty, initials, waLink, dateTimeInput, dateInput, checkLimit, isPro, usage, LIMITS, brandLine } from "../ui.js";
import { getVendors, getProducts, createDelivery, getOpenDeliveries, getDelivery, settleDelivery, settleMath, getVendor } from "../data.js";
import { go } from "../app.js";

const seg = (on) => `
  <nav class="seg" aria-label="Jenis rekod">
    <a href="#/deliver" class="${on === "deliver" ? "on" : ""}" ${on === "deliver" ? 'aria-current="page"' : ""}>Hantar stok</a>
    <a href="#/settle" class="${on === "settle" ? "on" : ""}" ${on === "settle" ? 'aria-current="page"' : ""}>Kutip &amp; kira baki</a>
  </nav>`;

// ---------- Hantar stok ----------
export async function deliver(root, [vendorId] = []) {
  root.innerHTML = shell({ title: "Stok & jualan", tab: "stock", body: loading() });
  const [vendors, products] = await Promise.all([getVendors(), getProducts()]);
  const activeV = vendors.filter((v) => v.active !== false);
  const avail = products.filter((p) => p.available !== false);

  if (!activeV.length || !avail.length) {
    root.querySelector(".content").innerHTML = seg("deliver") + empty(
      !activeV.length ? "Tambah sekurang-kurangnya satu vendor dahulu." : "Tambah sekurang-kurangnya satu produk dahulu.",
      `<a class="btn btn-primary" href="${!activeV.length ? "#/vendors" : "#/products"}">${!activeV.length ? "Tambah vendor" : "Tambah produk"}</a>`);
    return;
  }

  const qty = Object.fromEntries(avail.map((p) => [p.id, 0]));
  const tomorrow = new Date(Date.now() + 3 * 86400000);

  root.querySelector(".content").innerHTML = `
    ${seg("deliver")}
    <form id="df" class="stack" novalidate>
      <div class="field"><label for="d-vendor">Vendor</label>
        <select id="d-vendor" name="vendor" required>
          <option value="">Pilih vendor…</option>
          ${activeV.map((v) => `<option value="${esc(v.id)}" ${v.id === vendorId ? "selected" : ""}>${esc(v.name)}</option>`).join("")}
        </select></div>
      <div class="grid-2 tight">
        <div class="field"><label for="d-at">Tarikh &amp; masa hantar</label><input id="d-at" name="at" type="datetime-local" value="${dateTimeInput()}" required></div>
        <div class="field"><label for="d-exp">Jangka kutip</label><input id="d-exp" name="exp" type="date" value="${dateInput(tomorrow)}"></div>
      </div>
      <section class="card list" aria-label="Produk dihantar">
        ${avail.map((p) => `
          <div class="list-row">
            <span class="grow"><b>${esc(p.name)}</b><span class="muted small block">${rm(p.price)} seunit · kos ${rm(p.cost)}</span></span>
            <button type="button" class="step" data-dec="${esc(p.id)}" aria-label="Kurang ${esc(p.name)}">−</button>
            <label class="sr" for="q-${esc(p.id)}">Kuantiti ${esc(p.name)}</label>
            <input class="qty" id="q-${esc(p.id)}" data-q="${esc(p.id)}" type="number" inputmode="numeric" min="0" step="1" value="0">
            <button type="button" class="step step-dark" data-inc="${esc(p.id)}" aria-label="Tambah ${esc(p.name)}">+</button>
          </div>`).join("")}
      </section>
      <section class="card card-dark stack-xs" aria-live="polite">
        <div class="row between"><span>Jumlah unit</span><b id="t-units">0</b></div>
        <div class="row between"><span>Nilai kos stok</span><b id="t-cost">RM0.00</b></div>
        <div class="row between"><span>Jangkaan hasil jika semua laku</span><b class="gold" id="t-rev">RM0.00</b></div>
      </section>
      <div class="field"><label for="d-note">Nota hantaran</label><textarea id="d-note" name="note" rows="2" placeholder="cth. Letak di rak depan kaunter"></textarea></div>
      <button class="btn btn-gold btn-block btn-lg" type="submit">${icon("doc", 20, "#1F3D2B")} Simpan &amp; jana resit</button>
      ${isPro() ? "" : `<p class="hint center">Pelan Percuma: ${usage().monthDeliveries}/${LIMITS.deliveriesPerMonth} hantaran bulan ini.</p>`}
    </form>`;

  const recalc = () => {
    let u = 0, c = 0, r = 0;
    for (const p of avail) { const n = num(qty[p.id]); u += n; c += n * num(p.cost); r += n * num(p.price); }
    root.querySelector("#t-units").textContent = int(u);
    root.querySelector("#t-cost").textContent = rm(c);
    root.querySelector("#t-rev").textContent = rm(r);
  };
  const setQ = (id, n) => {
    qty[id] = Math.max(0, Math.round(num(n)));
    root.querySelector(`[data-q="${CSS.escape(id)}"]`).value = qty[id];
    recalc();
  };
  root.querySelectorAll("[data-inc]").forEach((b) => b.addEventListener("click", () => setQ(b.dataset.inc, qty[b.dataset.inc] + 5)));
  root.querySelectorAll("[data-dec]").forEach((b) => b.addEventListener("click", () => setQ(b.dataset.dec, qty[b.dataset.dec] - 5)));
  root.querySelectorAll("[data-q]").forEach((i) => i.addEventListener("input", () => { qty[i.dataset.q] = Math.max(0, Math.round(num(i.value))); recalc(); }));

  root.querySelector("#df").addEventListener("submit", async (e) => {
    e.preventDefault();
    const f = e.target;
    const vendor = activeV.find((v) => v.id === f.vendor.value);
    if (!vendor) return toast("Pilih vendor.", "bad");
    const items = avail.map((p) => ({ productId: p.id, name: p.name, qty: qty[p.id], cost: p.cost, price: p.price })).filter((i) => i.qty > 0);
    if (!items.length) return toast("Masukkan kuantiti sekurang-kurangnya satu produk.", "bad");
    if (!checkLimit("deliveries")) return;
    const btn = f.querySelector("[type=submit]");
    busy(btn, true, "Menyimpan…");
    try {
      const res = await createDelivery({
        vendor, items,
        deliveredAt: f.at.value ? new Date(f.at.value) : new Date(),
        expectedAt: f.exp.value ? new Date(f.exp.value + "T12:00") : null,
        note: f.note.value
      });
      toast(`Hantaran ${res.code} disimpan.`);
      go(`#/receipt/${res.id}`);
    } catch (err) { toast(authError(err), "bad"); busy(btn, false); }
  });
}

// ---------- Kutip & kira baki ----------
export async function settle(root, [id] = []) {
  if (!id) return settleList(root);
  root.innerHTML = shell({ title: "Kira baki", tab: "stock", back: "#/settle", body: loading() });
  const d = await getDelivery(id);
  if (!d) { root.querySelector(".content").innerHTML = empty("Hantaran tidak dijumpai."); return; }
  if (d.status !== "open") return go(`#/receipt/${id}`);

  const left = Object.fromEntries(d.items.map((i) => [i.productId, 0]));
  root.querySelector(".content").innerHTML = `
    <section class="card row gap-sm">
      <span class="avatar">${esc(initials(d.vendorName))}</span>
      <span class="grow"><b class="block">${esc(d.vendorName)} · ${esc(d.code)}</b><span class="muted small">Dihantar ${fmtDate(d.deliveredAt, true)} · ${int(d.totals.units)} unit</span></span>
    </section>
    <p class="small">Kira berapa yang <b>tinggal di kedai</b> (dibawa balik). App akan kira yang terjual.</p>
    <form id="sf" class="stack" novalidate>
      ${d.items.map((i) => `
        <section class="card stack-sm">
          <div class="row between"><b>${esc(i.name)}</b><span class="muted small">Dihantar ${int(i.qty)}</span></div>
          <div class="row gap-sm">
            <span class="small strong w-44">Baki</span>
            <button type="button" class="step" data-dec="${esc(i.productId)}" aria-label="Kurang baki ${esc(i.name)}">−</button>
            <label class="sr" for="l-${esc(i.productId)}">Baki ${esc(i.name)}</label>
            <input class="qty" id="l-${esc(i.productId)}" data-l="${esc(i.productId)}" type="number" inputmode="numeric" min="0" max="${num(i.qty)}" value="0">
            <button type="button" class="step" data-inc="${esc(i.productId)}" aria-label="Tambah baki ${esc(i.name)}">+</button>
            <span class="grow right"><span class="muted tiny block">Terjual</span><b class="good lg" data-sold="${esc(i.productId)}">${int(i.qty)}</b></span>
          </div>
        </section>`).join("")}
      <section class="card card-dark stack-xs" aria-live="polite">
        <div class="row between"><span>Jumlah terjual</span><b id="s-sold"></b></div>
        <div class="row between"><span>Patut dapat dari vendor</span><b class="gold" id="s-due"></b></div>
        <div class="row between"><span>Rugi stok pulang (kos)</span><b class="salmon" id="s-loss"></b></div>
        <hr>
        <div class="row between"><span class="strong">Untung bersih hantaran ini</span><b class="lg" id="s-net"></b></div>
      </section>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Sahkan kiraan</button>
    </form>`;

  const recalc = () => {
    const items = d.items.map((i) => ({ ...i, left: left[i.productId] }));
    const s = settleMath(items);
    for (const i of d.items) root.querySelector(`[data-sold="${CSS.escape(i.productId)}"]`).textContent = int(i.qty - left[i.productId]);
    root.querySelector("#s-sold").textContent = `${int(s.sold)} unit`;
    root.querySelector("#s-due").textContent = rm(s.due);
    root.querySelector("#s-loss").textContent = "−" + rm(s.loss);
    root.querySelector("#s-net").textContent = rm(s.net);
  };
  const setL = (pid, n) => {
    const max = num(d.items.find((i) => i.productId === pid).qty);
    left[pid] = Math.min(max, Math.max(0, Math.round(num(n))));
    root.querySelector(`[data-l="${CSS.escape(pid)}"]`).value = left[pid];
    recalc();
  };
  root.querySelectorAll("[data-inc]").forEach((b) => b.addEventListener("click", () => setL(b.dataset.inc, left[b.dataset.inc] + 1)));
  root.querySelectorAll("[data-dec]").forEach((b) => b.addEventListener("click", () => setL(b.dataset.dec, left[b.dataset.dec] - 1)));
  root.querySelectorAll("[data-l]").forEach((i) => i.addEventListener("change", () => setL(i.dataset.l, i.value)));
  recalc();

  root.querySelector("#sf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true, "Menyimpan…");
    try {
      const s = await settleDelivery(d, left);
      toast(`Dikira: ${int(s.sold)} terjual, patut dapat ${rm(s.due)}.`);
      go(`#/receipt/${id}`);
    } catch (err) { toast(authError(err), "bad"); busy(btn, false); }
  });
}

async function settleList(root) {
  root.innerHTML = shell({ title: "Stok & jualan", tab: "stock", body: loading() });
  const open = await getOpenDeliveries();
  root.querySelector(".content").innerHTML = `
    ${seg("settle")}
    <p class="small muted">Hantaran yang belum dikira. Pilih satu bila anda pergi kutip baki di kedai.</p>
    <div class="card list">
      ${open.length ? open.map((d) => `
        <a class="list-row" href="#/settle/${esc(d.id)}">
          <span class="avatar avatar-sm">${esc(initials(d.vendorName))}</span>
          <span class="grow"><b>${esc(d.vendorName)}</b><span class="muted small block">${esc(d.code)} · ${int(d.totals?.units)} unit · ${fmtDate(d.deliveredAt)}${d.expectedAt ? " · kutip " + fmtDate(d.expectedAt) : ""}</span></span>
          <span class="tag ${d.expectedAt && d.expectedAt.toDate() < new Date() ? "tag-bad" : "tag-warn"}">Kira</span>
        </a>`).join("") : `<p class="muted small pad">Semua hantaran sudah dikira.</p>`}
    </div>`;
}

// ---------- Resit ----------
export async function receipt(root, [id]) {
  root.innerHTML = shell({ title: "Resit hantaran", tab: "stock", back: "#/settle", body: loading() });
  const d = await getDelivery(id);
  if (!d) { root.querySelector(".content").innerHTML = empty("Hantaran tidak dijumpai."); return; }
  const v = d.vendorPhone ? { phone: d.vendorPhone } : await getVendor(d.vendorId).catch(() => null);
  const s = d.settlement;
  const biz = state.biz || {};

  const lines = d.items.map((i) => s
    ? `${i.name}: hantar ${i.qty}, baki ${i.left ?? 0}, terjual ${i.qty - (i.left ?? 0)} × ${rm(i.price)}`
    : `${i.name}: ${i.qty} × ${rm(i.price)}`);
  const text = [
    `${biz.name || "MY VENDOR"} — ${s ? "Penyata kiraan" : "Resit hantaran"} ${d.code}`,
    `Kepada: ${d.vendorName}`, `Tarikh hantar: ${fmtDate(d.deliveredAt, true)}`, "", ...lines, "",
    s ? `Jumlah terjual: ${s.sold} unit\nJumlah perlu dibayar: ${rm(s.due)}` : `Jumlah: ${d.totals.units} unit (nilai jualan ${rm(d.totals.expectedRevenue)})`,
    "", "Terima kasih!"
  ].join("\n") + brandLine();

  root.querySelector(".content").innerHTML = `
    <article class="card receipt printable">
      <div class="row between"><b class="lg">${esc(biz.name || "")}</b><span class="tag ${s ? "tag-ok" : "tag-warn"}">${s ? "Dikira" : "Belum kutip"}</span></div>
      <span class="muted small">${esc(biz.phone || "")}</span>
      <hr>
      <div class="row between small"><span>No. resit</span><b>${esc(d.code)}</b></div>
      <div class="row between small"><span>Vendor</span><b>${esc(d.vendorName)}</b></div>
      <div class="row between small"><span>Tarikh hantar</span><b>${fmtDate(d.deliveredAt, true)}</b></div>
      ${d.expectedAt ? `<div class="row between small"><span>Jangka kutip</span><b>${fmtDate(d.expectedAt)}</b></div>` : ""}
      <hr>
      <table class="tbl">
        <thead><tr><th>Produk</th><th class="num">Hantar</th>${s ? `<th class="num">Baki</th><th class="num">Terjual</th>` : ""}<th class="num">Harga</th><th class="num">Jumlah</th></tr></thead>
        <tbody>${d.items.map((i) => {
          const sold = s ? i.qty - (i.left ?? 0) : i.qty;
          return `<tr><td>${esc(i.name)}</td><td class="num">${int(i.qty)}</td>${s ? `<td class="num">${int(i.left ?? 0)}</td><td class="num">${int(sold)}</td>` : ""}<td class="num">${rm(i.price)}</td><td class="num">${rm(sold * i.price)}</td></tr>`;
        }).join("")}</tbody>
      </table>
      <hr>
      ${s ? `
        <div class="row between"><span>Jumlah perlu dibayar</span><b class="lg">${rm(s.due)}</b></div>
        <div class="row between small muted no-print"><span>Untung bersih anda</span><b>${rm(s.net)}</b></div>`
      : `<div class="row between"><span>Nilai jualan (jika semua laku)</span><b class="lg">${rm(d.totals.expectedRevenue)}</b></div>`}
      ${d.note ? `<p class="small muted">Nota: ${esc(d.note)}</p>` : ""}
      ${isPro() ? "" : `<p class="tiny muted center brand-foot">Dibuat dengan MY VENDOR · saas-vendor-sistem.vercel.app</p>`}
    </article>
    <div class="grid-2 tight no-print">
      <button type="button" class="btn btn-ghost" id="print">${icon("print", 18)} Cetak / PDF</button>
      ${v?.phone ? `<a class="btn btn-primary" target="_blank" rel="noopener" href="${waLink(v.phone, text)}">${icon("wa", 18, "#F6F4EE")} Hantar WhatsApp</a>` : `<span class="btn btn-ghost dim">Tiada no. vendor</span>`}
    </div>
    <div class="grid-2 tight no-print">
      ${s ? `<a class="btn btn-gold" href="#/payment/${esc(d.vendorId)}">Rekod bayaran</a>` : `<a class="btn btn-gold" href="#/settle/${esc(d.id)}">Kutip &amp; kira baki</a>`}
      <a class="btn btn-ghost" href="#/deliver">Hantaran baru</a>
    </div>`;
  root.querySelector("#print").addEventListener("click", () => window.print());
}
