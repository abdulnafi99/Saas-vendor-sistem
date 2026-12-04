import { state, shell, esc, rm, int, pct, icon, fmtDate, toDate, monthRange, thisMonth, loading, num, initials, isPro, hasPos, proLock, upgradeModal } from "../ui.js";
import { getVendors, getDeliveriesBetween, getOpenDeliveries, getSalesBetween, outstanding } from "../data.js";

let filter = { month: thisMonth(), vendor: "" };

export default async function dashboard(root) {
  root.innerHTML = shell({ title: state.biz?.name || "Dashboard", sub: "Dashboard", tab: "dashboard", body: loading() });
  const pro = isPro();
  if (!pro) filter.month = thisMonth(); // free plan: current month only
  const { start, end, label } = monthRange(filter.month);
  const [vendors, deliveriesAll, openAll, posSales] = await Promise.all([
    getVendors(), getDeliveriesBetween(start, end),
    pro ? getOpenDeliveries() : Promise.resolve([]),
    pro ? getSalesBetween(start, end).catch(() => []) : Promise.resolve([])
  ]);
  const posTotal = posSales.reduce((a, s) => a + num(s.total), 0);
  const deliveries = filter.vendor ? deliveriesAll.filter((d) => d.vendorId === filter.vendor) : deliveriesAll;
  const vSel = filter.vendor ? vendors.filter((v) => v.id === filter.vendor) : vendors;

  let units = 0, sold = 0, returned = 0, sales = 0, gross = 0, loss = 0, openUnits = 0;
  const perVendor = {};
  const daily = {};
  for (const d of deliveries) {
    units += num(d.totals?.units);
    if (d.status === "settled" && d.settlement) {
      const s = d.settlement;
      sold += num(s.sold); returned += num(s.returned); sales += num(s.due); gross += num(s.gross); loss += num(s.loss);
      const pv = (perVendor[d.vendorId] ||= { sold: 0, returned: 0, sent: 0, name: d.vendorName });
      pv.sold += num(s.sold); pv.returned += num(s.returned); pv.due = (pv.due || 0) + num(s.due);
      const day = toDate(d.deliveredAt).getDate();
      daily[day] = (daily[day] || 0) + num(s.due);
    } else {
      openUnits += num(d.totals?.units);
    }
    const pv = (perVendor[d.vendorId] ||= { sold: 0, returned: 0, sent: 0, name: d.vendorName });
    pv.sent += num(d.totals?.units);
  }
  const owed = vSel.reduce((a, v) => a + outstanding(v), 0);
  const owingCount = vSel.filter((v) => outstanding(v) > 0).length;
  const activeVendors = vendors.filter((v) => v.active !== false).length;
  const rate = pct(sold, sold + returned);

  const ranking = Object.entries(perVendor)
    .map(([id, p]) => ({ id, ...p, rate: pct(p.sold, p.sold + p.returned), owe: outstanding(vendors.find((v) => v.id === id) || {}) }))
    .sort((a, b) => b.rate - a.rate || b.sold - a.sold);

  const daysInMonth = new Date(end - 1).getDate();
  const maxDay = Math.max(1, ...Object.values(daily));
  const bars = Array.from({ length: daysInMonth }, (_, i) => {
    const v = daily[i + 1] || 0;
    return `<div class="bar" title="${i + 1} hb: ${rm(v)}"><span style="height:${Math.round((v / maxDay) * 100)}%"></span></div>`;
  }).join("");

  const vendorOpts = vendors.map((v) => `<option value="${esc(v.id)}" ${v.id === filter.vendor ? "selected" : ""}>${esc(v.name)}</option>`).join("");
  const recent = deliveries.slice(0, 6);

  const body = `
    <div class="filters">
      <label class="sr" for="f-month">Bulan</label>
      <input type="month" id="f-month" class="chip-input" value="${esc(filter.month)}" ${pro ? "" : 'disabled title="Bulan lepas ialah ciri Pro"'}>
      <label class="sr" for="f-vendor">Vendor</label>
      <select id="f-vendor" class="chip-input"><option value="">Semua vendor</option>${vendorOpts}</select>
    </div>

    <section class="glass hero-card">
      <div class="row between"><span class="label">Kadar laku · ${esc(label)}</span><span class="pill">${int(activeVendors)} vendor aktif</span></div>
      <div class="big" data-count="${rate}" data-fmt="pct">${rate}%</div>
      <div class="meter"><span style="width:${rate}%"></span></div>
      <span class="muted small">${int(sold)} daripada ${int(sold + returned)} unit yang sudah dikira telah terjual</span>
    </section>

    <section class="grid-2 stats">
      <div class="stat"><span class="label">Dihantar</span><b data-count="${units}" data-fmt="int">${int(units)}</b><span class="muted small">unit · ${deliveries.length} hantaran</span></div>
      <div class="stat"><span class="label">Terjual</span><b class="good" data-count="${sold}" data-fmt="int">${int(sold)}</b><span class="muted small">unit</span></div>
      <div class="stat"><span class="label">Dipulangkan</span><b data-count="${returned}" data-fmt="int">${int(returned)}</b><span class="muted small">unit tidak laku</span></div>
      <div class="stat"><span class="label">Masih di kedai</span><b data-count="${openUnits}" data-fmt="int">${int(openUnits)}</b><span class="muted small">belum dikira</span></div>
      <div class="stat"><span class="label">Jualan</span><b data-count="${sales}" data-fmt="rm">${rm(sales)}</b><span class="muted small">hasil dari unit terjual</span></div>
      <div class="stat"><span class="label">Untung bersih</span><b class="${gross - loss >= 0 ? "good" : "bad"}" data-count="${gross - loss}" data-fmt="rm">${rm(gross - loss)}</b><span class="muted small">untung kasar ${rm(gross)} − rugi ${rm(loss)}</span></div>
      ${hasPos() || posSales.length ? `<a href="#/pos" class="stat stat-gold span-2 stat-link"><span class="label">${icon("pos", 14)} Jualan POS bulan ini</span><b data-count="${posTotal}" data-fmt="rm">${rm(posTotal)}</b><span class="small">${posSales.length} transaksi tunai &amp; QR</span></a>` : ""}
      <div class="stat stat-dark span-2"><span class="label">Tertunggak (semua masa)</span><b data-count="${owed}" data-fmt="rm">${rm(owed)}</b><span class="small">${owingCount} vendor belum bayar penuh</span></div>
    </section>

    <a href="#/deliver" class="btn btn-gold btn-block btn-lg">${icon("plus", 20, "#1F3D2B", 2.4)} Hantar Stok Baru</a>

    <section class="card">
      <div class="row between"><h2 class="h2">Jualan harian</h2><span class="muted small">${esc(label)}</span></div>
      <div class="bars" role="img" aria-label="Carta jualan harian bagi ${esc(label)}">${bars}</div>
      <div class="row between muted tiny"><span>1</span><span>${daysInMonth}</span></div>
    </section>

    ${vendorChart(perVendor, vendors, label)}

    ${remindersBlock(pro, openAll, vendors)}

    <section class="stack-sm">
      <div class="row between"><h2 class="h2">Prestasi vendor</h2><a href="#/vendors" class="link">Lihat semua</a></div>
      ${ranking.length ? ranking.map((r, i) => `
        <a href="#/vendor/${esc(r.id)}" class="card card-link">
          <div class="row gap-sm">
            <span class="rank">${i + 1}</span>
            <span class="grow strong">${esc(r.name)}</span>
            <span class="strong forest">${r.sold + r.returned ? r.rate + "%" : "—"}</span>
          </div>
          <div class="meter meter-sm"><span style="width:${r.rate}%"></span></div>
          <div class="row between small muted">
            <span>${int(r.sold)} terjual · ${int(r.sent)} dihantar</span>
            <span class="${r.owe > 0 ? "bad" : "good"} strong">${r.owe > 0 ? "Tertunggak " + rm(r.owe) : "Tiada tunggakan"}</span>
          </div>
        </a>`).join("") : `<div class="card muted small">Belum ada hantaran bulan ini.</div>`}
    </section>

    <section class="stack-sm">
      <h2 class="h2">Hantaran terkini</h2>
      <div class="card list">
        ${recent.length ? recent.map((d) => `
          <a class="list-row" href="${d.status === "open" ? "#/settle/" + esc(d.id) : "#/receipt/" + esc(d.id)}">
            <span class="avatar avatar-sm">${esc(initials(d.vendorName))}</span>
            <span class="grow"><b>${esc(d.vendorName)}</b><span class="muted small block">${esc(d.code)} · ${int(d.totals?.units)} unit · ${fmtDate(d.deliveredAt)}</span></span>
            ${d.status === "open" ? `<span class="tag tag-warn">Belum kutip</span>` : `<span class="tag tag-ok">Dikira</span>`}
          </a>`).join("") : `<p class="muted small pad">Tiada hantaran lagi.</p>`}
      </div>
    </section>`;

  root.innerHTML = shell({ title: state.biz?.name || "Dashboard", sub: "Dashboard", tab: "dashboard", body });
  root.querySelector("#pro-teaser")?.addEventListener("click", () => upgradeModal("Senarai peringatan kutipan dan tunggakan"));
  root.querySelector("#f-month").addEventListener("change", (e) => { if (e.target.value) { filter.month = e.target.value; dashboard(root); } });
  root.querySelector("#f-vendor").addEventListener("change", (e) => { filter.vendor = e.target.value; dashboard(root); });
}

// Pro: what needs attention today — overdue pick-ups and the biggest debts
function remindersBlock(pro, open, vendors) {
  if (!pro) {
    return `<button type="button" class="card teaser" id="pro-teaser">
      <span class="row between"><b>Perlu tindakan hari ini</b>${proLock()}</span>
      <span class="muted small">Senarai hantaran yang sudah lewat dikutip dan vendor paling banyak tertunggak.</span>
    </button>`;
  }
  const now = new Date();
  const late = open.filter((d) => d.expectedAt && toDate(d.expectedAt) <= now).slice(0, 5);
  const owing = vendors.filter((v) => outstanding(v) > 0).sort((a, b) => outstanding(b) - outstanding(a)).slice(0, 3);
  if (!late.length && !owing.length) return "";
  return `
    <section class="stack-sm">
      <h2 class="h2">Perlu tindakan hari ini</h2>
      <div class="card list">
        ${late.map((d) => `<a class="list-row" href="#/settle/${esc(d.id)}">${icon("clock", 20, "#6B4E0E")}<span class="grow"><b>Kutip baki: ${esc(d.vendorName)}</b><span class="muted small block">${esc(d.code)} · jangka kutip ${fmtDate(d.expectedAt)}</span></span><span class="tag tag-warn">Kutip</span></a>`).join("")}
        ${owing.map((v) => `<a class="list-row" href="#/payment/${esc(v.id)}">${icon("card", 20, "#8A2F1E")}<span class="grow"><b>Tuntut bayaran: ${esc(v.name)}</b><span class="muted small block">Tertunggak ${rm(outstanding(v))}</span></span><span class="tag tag-bad">${rm(outstanding(v))}</span></a>`).join("")}
      </div>
    </section>`;
}

// Sales (RM of settled deliveries) per vendor for the month, as animated horizontal bars
function vendorChart(perVendor, vendors, label) {
  const sales = {};
  for (const [id, p] of Object.entries(perVendor)) sales[id] = { name: p.name, due: 0, sold: p.sold, sent: p.sent };
  return `<section class="card" id="vchart">
    <div class="row between"><h2 class="h2">Jualan ikut vendor</h2><span class="muted small">${esc(label)}</span></div>
    ${vchartRows(perVendor)}
  </section>`;
}
function vchartRows(perVendor) {
  const rows = Object.entries(perVendor).map(([id, p]) => ({ id, name: p.name, due: p.due || 0, sold: p.sold })).sort((a, b) => b.due - a.due);
  if (!rows.length || rows.every((r) => !r.due)) return `<p class="muted small">Jualan akan dipaparkan selepas hantaran dikira (Kutip &amp; kira baki).</p>`;
  const max = Math.max(...rows.map((r) => r.due), 1);
  const total = rows.reduce((a, r) => a + r.due, 0);
  return `<div class="hbars" role="img" aria-label="Graf jualan ikut vendor">
    ${rows.map((r, i) => `
      <a class="hbar" href="#/vendor/${esc(r.id)}" style="--w:${Math.max(2, Math.round((r.due / max) * 100))}%;--d:${i * 70}ms">
        <span class="hbar-top"><span class="hbar-name">${esc(r.name)}</span><b>${rm(r.due)}</b></span>
        <span class="hbar-track"><span class="hbar-fill ${i === 0 ? "top" : ""}"></span></span>
        <span class="tiny muted">${int(r.sold)} unit · ${Math.round((r.due / total) * 100)}% daripada jualan</span>
      </a>`).join("")}
  </div>`;
}
