import { state, shell, esc, rm, int, pct, icon, fmtDate, loading, num, monthRange, thisMonth, downloadCSV, toDate, isPro, hasPos, requirePro, proLock } from "../ui.js";
import { getDeliveriesBetween, getPaymentsBetween, getVendors, getSalesBetween, outstanding } from "../data.js";
import { methodLabel } from "./vendors.js";

let month = thisMonth();

export default async function reports(root) {
  root.innerHTML = shell({ title: "Laporan", tab: "reports", body: loading() });
  const pro = isPro();
  if (!pro) month = thisMonth(); // free plan: current month only
  const { start, end, label } = monthRange(month);
  const [dels, pays, vendors, sales] = await Promise.all([
    getDeliveriesBetween(start, end), getPaymentsBetween(start, end), getVendors(),
    pro ? getSalesBetween(start, end).catch(() => []) : Promise.resolve([])
  ]);
  const posRev = sales.reduce((a, s) => a + num(s.total), 0);
  const posCost = sales.reduce((a, s) => a + num(s.cost), 0);
  const posCash = sales.filter((s) => s.method === "tunai").reduce((a, s) => a + num(s.total), 0);

  let rev = 0, cogs = 0, loss = 0, units = 0, sold = 0, returned = 0;
  const byVendor = {}, byProduct = {};
  for (const d of dels) {
    units += num(d.totals?.units);
    const vRow = (byVendor[d.vendorId] ||= { name: d.vendorName, sent: 0, sold: 0, returned: 0, due: 0, net: 0 });
    vRow.sent += num(d.totals?.units);
    for (const i of d.items) {
      const pRow = (byProduct[i.productId] ||= { name: i.name, sent: 0, sold: 0, returned: 0, rev: 0, profit: 0 });
      pRow.sent += num(i.qty);
      if (d.settlement) {
        const left = num(i.left), s = num(i.qty) - left;
        pRow.sold += s; pRow.returned += left; pRow.rev += s * num(i.price);
        pRow.profit += s * (num(i.price) - num(i.cost)) - left * num(i.cost);
        cogs += s * num(i.cost);
      }
    }
    if (d.settlement) {
      const s = d.settlement;
      rev += num(s.due); loss += num(s.loss); sold += num(s.sold); returned += num(s.returned);
      vRow.sold += num(s.sold); vRow.returned += num(s.returned); vRow.due += num(s.due); vRow.net += num(s.net);
    }
  }
  const net = rev - cogs - loss;
  const vendorRows = Object.values(byVendor).sort((a, b) => b.net - a.net);
  const productRows = Object.values(byProduct).sort((a, b) => b.profit - a.profit);
  const owing = vendors.filter((v) => outstanding(v) > 0).sort((a, b) => outstanding(b) - outstanding(a));
  const collected = pays.reduce((a, p) => a + num(p.amount), 0);
  const file = (n) => `myvendor-${n}-${month}.csv`;

  root.querySelector(".content").innerHTML = `
    <div class="filters no-print">
      <label class="sr" for="r-month">Bulan</label>
      <input type="month" id="r-month" class="chip-input" value="${esc(month)}" ${pro ? "" : 'disabled title="Bulan lepas ialah ciri Pro"'}>
      <button type="button" class="btn btn-ghost btn-sm" id="print">${icon("print", 18)} Cetak / PDF ${pro ? "" : proLock()}</button>
    </div>
    <div class="print-only"><h1>${esc(state.biz?.name || "")} — Laporan ${esc(label)}</h1></div>

    <section class="card card-dark stack-xs">
      <div class="row between"><span class="gold strong">Untung rugi · ${esc(label)}</span><span class="small">${int(sold)} terjual / ${int(units)} dihantar</span></div>
      <div class="row between"><span>Hasil jualan (unit terjual)</span><b>${rm(rev)}</b></div>
      <div class="row between"><span>Kos barang terjual</span><b>−${rm(cogs)}</b></div>
      <div class="row between"><span>Rugi stok pulang/rosak</span><b class="salmon">−${rm(loss)}</b></div>
      <hr>
      <div class="row between"><span class="strong">Untung bersih</span><b class="xl" data-count="${net}" data-fmt="rm">${rm(net)}</b></div>
      <div class="row between small"><span>Bayaran diterima bulan ini</span><b>${rm(collected)}</b></div>
    </section>
    ${pro ? "" : `<a href="#/subscribe" class="card teaser"><span class="row between"><b>Laporan bulan-bulan lepas &amp; eksport</b>${proLock()}</span><span class="muted small">Pelan Percuma menunjukkan bulan semasa sahaja. Naik taraf untuk lihat sejarah dan muat turun CSV / PDF.</span></a>`}
    <p class="hint">Untung hanya dikira dari unit yang <b>sudah dikira terjual</b>. Hantaran yang belum dikutip tidak dimasukkan.</p>

    ${hasPos() || sales.length ? `<section class="card stack-xs">
      <div class="row between"><h2 class="h2">Jualan POS</h2><button type="button" class="btn btn-ghost btn-sm no-print" data-csv="pos">${icon("download", 16)} CSV</button></div>
      <div class="row between small"><span>Hasil jualan POS (${sales.length} transaksi)</span><b>${rm(posRev)}</b></div>
      <div class="row between small"><span>Kos barang</span><b>−${rm(posCost)}</b></div>
      <div class="row between"><span class="strong">Untung POS</span><b class="lg good">${rm(posRev - posCost)}</b></div>
      <div class="row between small muted"><span>Tunai ${rm(posCash)} · QR ${rm(posRev - posCash)}</span></div>
    </section>` : ""}
    ${table("Prestasi vendor", ["Vendor", "Dihantar", "Terjual", "Pulang", "% laku", "Jualan", "Untung bersih"],
      vendorRows.map((r) => [r.name, int(r.sent), int(r.sold), int(r.returned), pct(r.sold, r.sold + r.returned) + "%", rm(r.due), rm(r.net)]), "vendor")}
    ${table("Prestasi produk", ["Produk", "Dihantar", "Terjual", "Pulang", "% laku", "Hasil", "Untung bersih"],
      productRows.map((r) => [r.name, int(r.sent), int(r.sold), int(r.returned), pct(r.sold, r.sold + r.returned) + "%", rm(r.rev), rm(r.profit)]), "produk")}
    ${table("Pergerakan stok (hantaran)", ["No.", "Tarikh", "Vendor", "Unit", "Status", "Jualan"],
      dels.map((d) => [d.code, fmtDate(d.deliveredAt), d.vendorName, int(d.totals?.units), d.status === "open" ? "Belum kutip" : "Dikira", d.settlement ? rm(d.settlement.due) : "—"]), "stok")}
    ${table("Bayaran diterima", ["Tarikh", "Vendor", "Kaedah", "Jumlah"],
      pays.map((p) => [fmtDate(p.date), p.vendorName, methodLabel(p.method), rm(p.amount)]), "bayaran")}
    ${table("Bayaran tertunggak (semasa)", ["Vendor", "Jumlah jualan", "Sudah dibayar", "Tertunggak"],
      owing.map((v) => [v.name, rm(v.totalDue), rm(v.totalPaid), rm(outstanding(v))]), "tunggakan")}
  `;

  const csv = {
    vendor: () => downloadCSV(file("vendor"), [["Vendor", "Dihantar", "Terjual", "Pulang", "Jualan (RM)", "Untung bersih (RM)"], ...vendorRows.map((r) => [r.name, r.sent, r.sold, r.returned, r.due.toFixed(2), r.net.toFixed(2)])]),
    produk: () => downloadCSV(file("produk"), [["Produk", "Dihantar", "Terjual", "Pulang", "Hasil (RM)", "Untung bersih (RM)"], ...productRows.map((r) => [r.name, r.sent, r.sold, r.returned, r.rev.toFixed(2), r.profit.toFixed(2)])]),
    stok: () => downloadCSV(file("stok"), [["No.", "Tarikh", "Vendor", "Produk", "Hantar", "Baki", "Terjual", "Harga (RM)", "Kos (RM)"],
      ...dels.flatMap((d) => d.items.map((i) => [d.code, dateStr(d.deliveredAt), d.vendorName, i.name, i.qty, d.settlement ? i.left : "", d.settlement ? i.qty - i.left : "", num(i.price).toFixed(2), num(i.cost).toFixed(2)]))]),
    bayaran: () => downloadCSV(file("bayaran"), [["Tarikh", "Vendor", "Kaedah", "Jumlah (RM)", "Nota"], ...pays.map((p) => [dateStr(p.date), p.vendorName, methodLabel(p.method), num(p.amount).toFixed(2), p.note || ""])]),
    pos: () => downloadCSV(file("pos"), [["No.", "Tarikh", "Produk", "Unit", "Jumlah (RM)", "Kos (RM)", "Kaedah"], ...sales.map((s) => [s.code, dateStr(s.createdAt), s.items.map((i) => `${i.name} x${i.qty}`).join("; "), s.units, num(s.total).toFixed(2), num(s.cost).toFixed(2), s.method === "qr" ? "QR" : "Tunai"])]),
    tunggakan: () => downloadCSV(file("tunggakan"), [["Vendor", "Telefon", "Jumlah jualan (RM)", "Sudah dibayar (RM)", "Tertunggak (RM)"], ...owing.map((v) => [v.name, v.phone || "", num(v.totalDue).toFixed(2), num(v.totalPaid).toFixed(2), outstanding(v).toFixed(2)])])
  };
  root.querySelectorAll("[data-csv]").forEach((b) => b.addEventListener("click", () => { if (requirePro("Eksport CSV")) csv[b.dataset.csv](); }));
  root.querySelector("#print").addEventListener("click", () => { if (requirePro("Cetak / PDF laporan")) window.print(); });
  root.querySelector("#r-month").addEventListener("change", (e) => { if (e.target.value) { month = e.target.value; reports(root); } });
}

function dateStr(v) {
  const d = toDate(v);
  return d ? d.toISOString().slice(0, 10) : "";
}

function table(title, head, rows, key) {
  return `
  <section class="card">
    <div class="row between"><h2 class="h2">${esc(title)}</h2><button type="button" class="btn btn-ghost btn-sm no-print" data-csv="${key}">${icon("download", 16)} CSV${isPro() ? "" : " " + proLock()}</button></div>
    ${rows.length ? `<div class="tbl-wrap"><table class="tbl">
      <thead><tr>${head.map((h, i) => `<th class="${i ? "num" : ""}">${esc(h)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? "num" : ""}">${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody>
    </table></div>` : `<p class="muted small">Tiada data untuk tempoh ini.</p>`}
  </section>`;
}
