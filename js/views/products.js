import { shell, esc, rm, icon, loading, num, modal, toast, formData, busy, authError, empty, confirmBox, checkLimit } from "../ui.js";
import { getProducts, saveProduct, setProductAvailable, deleteProduct } from "../data.js";

function form(p = {}) {
  const money = (id, name, label, val, hint) => `
    <div class="field"><label for="${id}">${label}</label>
      <div class="money"><span>RM</span><input id="${id}" name="${name}" type="number" inputmode="decimal" step="0.01" min="0" required value="${val ?? ""}" placeholder="0.00"></div>
      ${hint ? `<span class="hint">${hint}</span>` : ""}</div>`;
  return `
    <h2 class="card-title">${p.id ? "Edit produk" : "Tambah produk"}</h2>
    <form id="pf" class="stack" novalidate>
      <div class="field"><label for="p-name">Nama produk</label><input id="p-name" name="name" required value="${esc(p.name)}" placeholder="cth. Donut Gebu"></div>
      <div class="field"><label for="p-cat">Kategori</label><input id="p-cat" name="category" value="${esc(p.category)}" placeholder="cth. Kuih goreng"></div>
      <div class="grid-3 tight">
        ${money("p-cost", "cost", "Kos", p.cost, "")}
        ${money("p-price", "price", "Harga vendor", p.price, "")}
        ${money("p-retail", "retail", "Runcit", p.retail, "")}
      </div>
      <p class="hint">Kos = modal anda seunit. Harga vendor = harga anda jual kepada kedai. Runcit = harga cadangan kedai jual kepada pelanggan.</p>
      <div class="row gap"><button type="button" class="btn btn-ghost grow" data-close>Batal</button><button class="btn btn-primary grow" type="submit">Simpan</button></div>
    </form>`;
}

function openForm(p, onSaved) {
  modal(form(p || {}), {
    onMount: (m, close) => m.querySelector("#pf").addEventListener("submit", async (e) => {
      e.preventDefault();
      const d = formData(e.target);
      if (!d.name.trim()) return toast("Nama produk diperlukan.", "bad");
      if (num(d.price) < num(d.cost)) toast("Perhatian: harga vendor lebih rendah daripada kos.", "warn");
      const btn = e.target.querySelector("[type=submit]");
      busy(btn, true);
      try { await saveProduct(p?.id, d); toast("Produk disimpan."); close(); onSaved(); }
      catch (err) { toast(authError(err), "bad"); busy(btn, false); }
    })
  });
}

export default async function products(root) {
  const addBtn = `<button type="button" class="btn btn-gold btn-sm" id="add">${icon("plus", 18, "#1F3D2B", 2.4)} Tambah</button>`;
  root.innerHTML = shell({ title: "Produk", tab: "products", action: addBtn, body: loading() });
  const items = await getProducts();
  const reload = () => products(root);

  root.querySelector(".content").innerHTML = items.length ? items.map((p) => `
    <article class="card stack-sm ${p.available === false ? "dim" : ""}">
      <div class="row gap-sm">
        <span class="avatar">${icon("box", 22, "#6B4E0E", 1.8)}</span>
        <div class="grow"><b class="block">${esc(p.name)}</b><span class="muted small">${esc(p.category || "Tiada kategori")}</span></div>
        <button type="button" class="tag-btn ${p.available === false ? "tag-neutral" : "tag-ok"}" data-toggle="${esc(p.id)}" aria-pressed="${p.available !== false}" aria-label="${esc(p.name)}: ${p.available === false ? "habis, tekan untuk tandakan tersedia" : "tersedia, tekan untuk tandakan habis"}">${p.available === false ? "Habis" : "Tersedia"}</button>
      </div>
      <div class="grid-3 tight">
        <div class="mini"><span>Kos</span><b>${rm(p.cost)}</b></div>
        <div class="mini"><span>Harga vendor</span><b class="forest">${rm(p.price)}</b></div>
        <div class="mini"><span>Runcit cadangan</span><b>${rm(p.retail)}</b></div>
      </div>
      <div class="row between">
        <span class="small strong ${num(p.price) - num(p.cost) >= 0 ? "good" : "bad"}">Untung anda ${rm(num(p.price) - num(p.cost))} seunit · vendor ${rm(num(p.retail) - num(p.price))}</span>
        <span class="row gap-xs">
          <button type="button" class="icon-btn-light" data-edit="${esc(p.id)}" aria-label="Edit ${esc(p.name)}">${icon("edit", 18)}</button>
          <button type="button" class="icon-btn-light" data-del="${esc(p.id)}" aria-label="Padam ${esc(p.name)}">${icon("trash", 18, "#8A2F1E")}</button>
        </span>
      </div>
    </article>`).join("") : empty("Belum ada produk. Tambah produk pertama anda — cth. Donut, kos RM2.00, harga vendor RM3.00.");

  root.querySelector("#add").addEventListener("click", () => { if (checkLimit("products")) openForm(null, reload); });
  root.querySelectorAll("[data-edit]").forEach((b) => b.addEventListener("click", () => openForm(items.find((p) => p.id === b.dataset.edit), reload)));
  root.querySelectorAll("[data-toggle]").forEach((b) => b.addEventListener("click", async () => {
    const p = items.find((x) => x.id === b.dataset.toggle);
    try { await setProductAvailable(p.id, p.available === false); reload(); } catch (err) { toast(authError(err), "bad"); }
  }));
  root.querySelectorAll("[data-del]").forEach((b) => b.addEventListener("click", async () => {
    const p = items.find((x) => x.id === b.dataset.del);
    if (!(await confirmBox(`Padam produk "${p.name}"? Rekod hantaran lama tidak terjejas.`, { okLabel: "Padam", danger: true }))) return;
    try { await deleteProduct(p.id); toast("Produk dipadam."); reload(); } catch (err) { toast(authError(err), "bad"); }
  }));
}
