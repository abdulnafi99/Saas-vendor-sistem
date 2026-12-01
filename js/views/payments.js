import { state, shell, esc, rm, icon, fmtDate, loading, num, toast, busy, authError, empty, initials, waLink, dateInput, brandLine } from "../ui.js";
import { getVendors, getVendor, addPayment, getVendorPayments, outstanding } from "../data.js";
import { methodLabel } from "./vendors.js";

export default async function payment(root, [vendorId] = []) {
  if (!vendorId) return pickVendor(root);
  root.innerHTML = shell({ title: "Rekod bayaran", tab: "vendors", back: `#/vendor/${esc(vendorId)}`, body: loading() });
  const [v, history] = await Promise.all([getVendor(vendorId), getVendorPayments(vendorId)]);
  if (!v) { root.querySelector(".content").innerHTML = empty("Vendor tidak dijumpai."); return; }
  const owed = outstanding(v);
  let amount = owed > 0 ? owed : 0;
  let method = "tunai";

  root.querySelector(".content").innerHTML = `
    <section class="card row gap-sm">
      <span class="avatar">${esc(initials(v.name))}</span>
      <span class="grow"><b class="block">${esc(v.name)}</b><span class="muted small">Tertunggak sekarang</span></span>
      <b class="lg ${owed > 0 ? "bad" : "good"}">${rm(owed)}</b>
    </section>
    <form id="pf" class="stack" novalidate>
      <div class="field"><label for="p-amt">Jumlah diterima</label>
        <div class="money money-lg"><span>RM</span><input id="p-amt" name="amount" type="number" inputmode="decimal" min="0" step="0.01" value="${amount ? amount.toFixed(2) : ""}" placeholder="0.00" required></div>
        <div class="chips">
          ${owed > 0 ? `<button type="button" class="chip" data-amt="${owed}">Penuh ${rm(owed)}</button><button type="button" class="chip" data-amt="${(owed / 2).toFixed(2)}">Separuh</button>` : ""}
        </div>
      </div>
      <fieldset class="field"><legend>Kaedah bayaran</legend>
        <div class="chips">${["tunai", "bank", "qr", "tng"].map((m) => `<button type="button" class="chip ${m === method ? "on" : ""}" data-m="${m}" aria-pressed="${m === method}">${methodLabel(m)}</button>`).join("")}</div>
      </fieldset>
      <div class="grid-2 tight">
        <div class="field"><label for="p-date">Tarikh bayaran</label><input id="p-date" name="date" type="date" value="${dateInput()}" required></div>
        <div class="field"><label for="p-note">Nota</label><input id="p-note" name="note" placeholder="cth. No. rujukan"></div>
      </div>
      <section class="result" id="res" aria-live="polite"></section>
      <button class="btn btn-primary btn-block btn-lg" type="submit">Simpan bayaran</button>
    </form>
    <h2 class="h2">Sejarah bayaran</h2>
    <div class="card list">
      ${history.length ? history.map((p) => `<div class="list-row"><span class="grow"><b>${rm(p.amount)}</b><span class="muted small block">${fmtDate(p.date)} · ${esc(methodLabel(p.method))}${p.note ? " · " + esc(p.note) : ""}</span></span></div>`).join("") : `<p class="muted small pad">Belum ada bayaran.</p>`}
    </div>`;

  const amtInput = root.querySelector("#p-amt");
  const res = root.querySelector("#res");
  const draw = () => {
    amount = num(amtInput.value);
    const after = owed - amount;
    res.className = "result " + (after <= 0 ? "result-ok" : "result-warn");
    res.innerHTML = `<span><span class="small block">Baki tertunggak selepas ini</span><b class="lg">${rm(Math.max(0, after))}</b></span><span class="tag">${after <= 0 ? "Selesai" : "Separa bayar"}</span>`;
    if (after < 0) res.innerHTML += `<span class="small block">Lebihan ${rm(-after)} akan dikira sebagai bayaran awal.</span>`;
  };
  amtInput.addEventListener("input", draw);
  root.querySelectorAll("[data-amt]").forEach((b) => b.addEventListener("click", () => { amtInput.value = num(b.dataset.amt).toFixed(2); draw(); }));
  root.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => {
    method = b.dataset.m;
    root.querySelectorAll("[data-m]").forEach((x) => { x.classList.toggle("on", x === b); x.setAttribute("aria-pressed", x === b); });
  }));
  draw();

  root.querySelector("#pf").addEventListener("submit", async (e) => {
    e.preventDefault();
    const amt = num(amtInput.value);
    if (amt <= 0) return toast("Masukkan jumlah bayaran.", "bad");
    const f = e.target;
    const btn = f.querySelector("[type=submit]");
    busy(btn, true, "Menyimpan…");
    try {
      const date = new Date(f.date.value + "T12:00");
      await addPayment({ vendor: v, amount: amt, method, date, note: f.note.value });
      const left = Math.max(0, owed - amt);
      const text = `${state.biz?.name || ""}: Terima kasih ${v.name}. Bayaran ${rm(amt)} (${methodLabel(method)}) pada ${fmtDate(date)} telah diterima. Baki tertunggak: ${rm(left)}.${brandLine()}`;
      toast("Bayaran disimpan.");
      root.querySelector(".content").innerHTML = `
        <section class="card stack center">
          <span class="ok-badge">${icon("check", 28, "#1F5A35", 2.6)}</span>
          <b class="lg">Bayaran ${rm(amt)} disimpan</b>
          <span class="muted">${esc(v.name)} · baki tertunggak ${rm(left)}</span>
          ${v.phone ? `<a class="btn btn-primary btn-block" target="_blank" rel="noopener" href="${waLink(v.phone, text)}">${icon("wa", 18, "#F6F4EE")} Hantar resit WhatsApp</a>` : ""}
          <a class="btn btn-ghost btn-block" href="#/vendor/${esc(v.id)}">Kembali ke profil vendor</a>
        </section>`;
    } catch (err) { toast(authError(err), "bad"); busy(btn, false); }
  });
}

async function pickVendor(root) {
  root.innerHTML = shell({ title: "Rekod bayaran", tab: "vendors", back: "#/vendors", body: loading() });
  const vendors = (await getVendors()).filter((v) => outstanding(v) > 0);
  root.querySelector(".content").innerHTML = vendors.length ? `<div class="card list">${vendors.map((v) => `
    <a class="list-row" href="#/payment/${esc(v.id)}"><span class="avatar avatar-sm">${esc(initials(v.name))}</span><span class="grow"><b>${esc(v.name)}</b></span><b class="bad">${rm(outstanding(v))}</b></a>`).join("")}</div>`
    : empty("Tiada vendor yang tertunggak.");
}
