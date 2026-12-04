// POS (Pro): sell directly to walk-in customers, pay by cash or QR.
import { state, shell, esc, rm, int, icon, loading, num, toast, modal, busy, authError, empty, hasPos, posInfo, posUpsell, proLock, fmtDate, PRICE, POS_PRICE } from "../ui.js";
import { getProducts, createSale, getSalesBetween } from "../data.js";

let cart = {}; // productId -> qty (kept while moving between screens)

export default async function pos(root) {
  if (!hasPos()) return teaser(root);
  root.innerHTML = shell({ title: "POS", sub: "Jualan terus", tab: "pos", body: loading() });
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const end = new Date(start.getTime() + 86400000);
  const [products, today] = await Promise.all([getProducts(), getSalesBetween(start, end)]);
  const avail = products.filter((p) => p.available !== false);
  const byId = Object.fromEntries(avail.map((p) => [p.id, p]));
  for (const id of Object.keys(cart)) if (!byId[id]) delete cart[id];

  const tot = today.reduce((a, s) => a + num(s.total), 0);
  const cashT = today.filter((s) => s.method === "tunai").reduce((a, s) => a + num(s.total), 0);
  const qrT = tot - cashT;

  root.querySelector(".content").innerHTML = `
    <section class="grid-3 tight pos-today">
      <div class="stat stat-dark"><span class="label">Jualan hari ini</span><b data-count="${tot}" data-fmt="rm">${rm(tot)}</b><span class="small">${today.length} transaksi</span></div>
      <div class="stat"><span class="label">${icon("cash", 14)} Tunai</span><b>${rm(cashT)}</b></div>
      <div class="stat"><span class="label">${icon("qr", 14)} QR</span><b>${rm(qrT)}</b></div>
    </section>
    ${avail.length ? `
    <section class="pos-grid" aria-label="Produk">
      ${avail.map((p) => `
        <button type="button" class="pos-item" data-add="${esc(p.id)}">
          <span class="pos-qty" data-badge="${esc(p.id)}" hidden></span>
          <span class="avatar">${icon("box", 22, "#6B4E0E", 1.8)}</span>
          <b>${esc(p.name)}</b>
          <span class="forest strong">${rm(p.retail || p.price)}</span>
        </button>`).join("")}
    </section>` : empty("Tambah produk dahulu untuk mula menjual.", `<a class="btn btn-primary" href="#/products">Tambah produk</a>`)}
    <section class="card list" id="cart" aria-live="polite"></section>
    <h2 class="h2">Transaksi hari ini</h2>
    <div class="card list">
      ${today.length ? today.slice(0, 10).map((s) => `
        <div class="list-row">
          <span class="avatar avatar-sm">${icon(s.method === "qr" ? "qr" : "cash", 18, "#6B4E0E")}</span>
          <span class="grow"><b>${esc(s.code)} · ${rm(s.total)}</b><span class="muted small block">${int(s.units)} unit · ${s.method === "qr" ? "QR" : "Tunai"} · ${fmtDate(s.createdAt, true).split(", ")[1] || ""}</span></span>
        </div>`).join("") : `<p class="muted small pad">Belum ada jualan hari ini.</p>`}
    </div>
    <div class="pos-bar" id="paybar" hidden>
      <span class="grow"><span class="small">Jumlah · <span id="pb-units">0</span> unit</span><b class="lg block" id="pb-total">RM0.00</b></span>
      <button type="button" class="btn btn-gold" id="pay">Bayar ${icon("chev", 18, "#1F3D2B", 2.4)}</button>
    </div>`;

  // POS sells at the retail price (falls back to the vendor price if retail is empty)
  const sellPrice = (p) => num(p.retail) || num(p.price);
  const lines = () => Object.entries(cart).filter(([, q]) => q > 0).map(([id, qty]) => ({ p: byId[id], qty }));
  const total = () => lines().reduce((a, l) => a + l.qty * sellPrice(l.p), 0);

  const draw = () => {
    const ls = lines();
    root.querySelectorAll("[data-badge]").forEach((b) => {
      const q = cart[b.dataset.badge] || 0;
      b.hidden = !q; b.textContent = q;
    });
    root.querySelector("#cart").innerHTML = ls.length ? ls.map((l) => `
      <div class="list-row">
        <span class="grow"><b>${esc(l.p.name)}</b><span class="muted small block">${rm(sellPrice(l.p))} × ${l.qty} = ${rm(sellPrice(l.p) * l.qty)}</span></span>
        <button type="button" class="step" data-dec="${esc(l.p.id)}" aria-label="Kurang ${esc(l.p.name)}">−</button>
        <span class="qty-label">${l.qty}</span>
        <button type="button" class="step step-dark" data-inc="${esc(l.p.id)}" aria-label="Tambah ${esc(l.p.name)}">+</button>
      </div>`).join("") + `<button type="button" class="list-row link-btn small" id="clear">Kosongkan troli</button>`
      : `<p class="muted small pad">Tekan produk untuk tambah ke troli.</p>`;
    const bar = root.querySelector("#paybar");
    bar.hidden = !ls.length;
    root.querySelector("#pb-total").textContent = rm(total());
    root.querySelector("#pb-units").textContent = int(ls.reduce((a, l) => a + l.qty, 0));
    root.querySelectorAll("[data-inc]").forEach((b) => b.addEventListener("click", () => { cart[b.dataset.inc] = (cart[b.dataset.inc] || 0) + 1; draw(); }));
    root.querySelectorAll("[data-dec]").forEach((b) => b.addEventListener("click", () => { cart[b.dataset.dec] = Math.max(0, (cart[b.dataset.dec] || 0) - 1); draw(); }));
    root.querySelector("#clear")?.addEventListener("click", () => { cart = {}; draw(); });
  };
  root.querySelectorAll("[data-add]").forEach((b) => b.addEventListener("click", () => {
    cart[b.dataset.add] = (cart[b.dataset.add] || 0) + 1;
    b.classList.remove("bump"); void b.offsetWidth; b.classList.add("bump");
    draw();
  }));
  root.querySelector("#pay")?.addEventListener("click", () => checkout(root, lines(), total(), sellPrice));
  draw();
}

function checkout(root, ls, total, sellPrice) {
  let method = "tunai";
  const qr = state.biz?.posQr;
  const quick = [...new Set([total, Math.ceil(total / 5) * 5, Math.ceil(total / 10) * 10, Math.ceil(total / 50) * 50, 100])]
    .filter((v) => v >= total).slice(0, 4);
  modal(`
    <h2 class="card-title">Bayaran</h2>
    <div class="pay-total"><span class="small muted">Jumlah perlu dibayar</span><b>${rm(total)}</b></div>
    <div class="seg" role="tablist" aria-label="Kaedah bayaran">
      <button type="button" class="on" data-m="tunai" role="tab" aria-selected="true">${icon("cash", 18)} Tunai</button>
      <button type="button" data-m="qr" role="tab" aria-selected="false">${icon("qr", 18)} QR</button>
    </div>
    <div id="m-tunai" class="stack-sm pay-pane">
      <div class="field"><label for="cash">Wang diterima</label>
        <div class="money money-lg"><span>RM</span><input id="cash" type="number" inputmode="decimal" min="0" step="0.10" value="${total.toFixed(2)}"></div>
      </div>
      <div class="chips">${quick.map((v) => `<button type="button" class="chip" data-cash="${v}">${v === total ? "Tepat" : rm(v)}</button>`).join("")}</div>
      <div class="result result-ok" id="change"></div>
    </div>
    <div id="m-qr" class="stack-sm pay-pane center" hidden>
      ${qr ? `<img src="${esc(qr)}" alt="QR bayaran ${esc(state.biz?.name || "")}" class="qr">
              <span class="small muted">Minta pelanggan imbas &amp; bayar <b>${rm(total)}</b>, kemudian semak notifikasi bayaran anda.</span>`
           : `<p class="modal-text">Belum ada QR bayaran. Muat naik QR DuitNow / TNG kedai anda dalam Tetapan.</p>
              <a class="btn btn-ghost" href="#/settings" data-close>Muat naik QR</a>`}
    </div>
    <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Batal</button><button type="button" class="btn btn-primary grow" id="done">Selesai jualan</button></div>`, {
    onMount: (m, close) => {
      const cash = m.querySelector("#cash");
      const showChange = () => {
        const c = num(cash.value) - total;
        const el = m.querySelector("#change");
        el.className = "result " + (c >= 0 ? "result-ok" : "result-warn");
        el.innerHTML = c >= 0 ? `<span>Baki kepada pelanggan</span><b class="xl">${rm(c)}</b>` : `<span>Kurang</span><b class="xl">${rm(-c)}</b>`;
      };
      cash.addEventListener("input", showChange);
      m.querySelectorAll("[data-cash]").forEach((b) => b.addEventListener("click", () => { cash.value = num(b.dataset.cash).toFixed(2); showChange(); }));
      m.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
        method = b.dataset.m;
        m.querySelectorAll("[data-m]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b); });
        m.querySelector("#m-tunai").hidden = method !== "tunai";
        m.querySelector("#m-qr").hidden = method !== "qr";
        m.querySelector("#done").textContent = method === "qr" ? "Sudah terima bayaran" : "Selesai jualan";
      }));
      showChange();
      m.querySelector("#done").addEventListener("click", async (e) => {
        if (method === "tunai" && num(cash.value) < total) return toast("Wang diterima kurang daripada jumlah.", "bad");
        busy(e.currentTarget, true, "Menyimpan…");
        try {
          const sale = await createSale({
            items: ls.map((l) => ({ productId: l.p.id, name: l.p.name, qty: l.qty, cost: l.p.cost, price: sellPrice(l.p) })),
            method, cash: method === "tunai" ? num(cash.value) : total
          });
          cart = {};
          close();
          receipt(sale, () => pos(root));
        } catch (err) { toast(authError(err), "bad"); busy(e.currentTarget, false); }
      });
    }
  });
}

function receipt(s, onDone) {
  const biz = state.biz || {};
  modal(`
    <div class="receipt printable stack-xs">
      <div class="center stack-xs"><span class="ok-badge">${icon("check", 28, "#1F5A35", 2.6)}</span><b class="lg">Jualan berjaya</b></div>
      <hr>
      <div class="row between"><b>${esc(biz.name || "")}</b><span class="small muted">${esc(s.code)}</span></div>
      <span class="small muted">${fmtDate(s.createdAt, true)}</span>
      <table class="tbl"><tbody>${s.items.map((i) => `<tr><td>${esc(i.name)} × ${i.qty}</td><td class="num">${rm(i.qty * i.price)}</td></tr>`).join("")}</tbody></table>
      <div class="row between"><span>Jumlah</span><b class="lg">${rm(s.total)}</b></div>
      <div class="row between small"><span>${s.method === "qr" ? "Dibayar (QR)" : "Tunai diterima"}</span><b>${rm(s.cash)}</b></div>
      ${s.method === "tunai" ? `<div class="row between small"><span>Baki</span><b>${rm(s.change)}</b></div>` : ""}
    </div>
    <div class="row gap no-print"><button type="button" class="btn btn-ghost grow" id="pr">${icon("print", 18)} Cetak</button><button type="button" class="btn btn-gold grow" data-close>Jualan baru</button></div>`, {
    onMount: (m) => m.querySelector("#pr").addEventListener("click", () => window.print()),
    onClose: onDone
  });
}

function teaser(root) {
  root.innerHTML = shell({ title: "POS", sub: "Jualan terus", tab: "pos", body: `
    <section class="card stack center pos-teaser">
      <span class="pro-badge">ADD-ON POS</span>
      <span class="ok-badge gold-soft">${icon("pos", 30, "#1F3D2B")}</span>
      <h2 class="card-title">Sistem POS untuk jualan terus</h2>
      <p class="modal-text">Jual di gerai, bazar atau kedai sendiri. Tekan produk, terima bayaran <b>tunai</b> (baki dikira automatik) atau <b>QR</b>, dan semua jualan masuk ke laporan.</p>
      <ul class="ticks left self-stretch">
        <li>Troli pantas — tekan produk untuk tambah</li>
        <li>Tunai: kira baki kepada pelanggan</li>
        <li>QR: papar QR DuitNow / TNG kedai anda</li>
        <li>Resit &amp; ringkasan jualan harian</li>
      </ul>
      ${posInfo().need === "pro"
        ? `<p class="muted small">POS ialah add-on untuk Pro: ${rm(PRICE)} + ${rm(POS_PRICE)} = <b>${rm(PRICE + POS_PRICE)} sebulan</b></p>
           <a href="#/subscribe/pos" class="btn btn-gold btn-block">Ambil Pro + POS ${rm(PRICE + POS_PRICE)}</a>`
        : `<p class="muted small">Anda sudah Pro. Tambah POS dengan ${rm(POS_PRICE)} sebulan sahaja.</p>
           <a href="#/subscribe/pos" class="btn btn-gold btn-block">Tambah POS ${rm(POS_PRICE)} sebulan</a>`}
    </section>` });
}
