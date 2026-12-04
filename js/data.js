// Data access for the signed-in business. All paths live under businesses/{uid}.
import {
  db, bizDoc, bizCol, bizSub, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc, doc, collection,
  query, where, orderBy, limit, serverTimestamp, Timestamp, increment, runTransaction, writeBatch
} from "./firebase.js";
import { state, num, monthKey } from "./ui.js";

const uid = () => state.user.uid;
const list = (snap) => snap.docs.map((d) => ({ id: d.id, ...d.data() }));

// ---------- business ----------
export async function loadBusiness(id = uid()) {
  const s = await getDoc(bizDoc(id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

export async function createBusiness({ name, ownerName, phone, email }) {
  const code = "MV-" + (name || "BIZ").replace(/[^A-Za-z ]/g, "").split(/\s+/).filter(Boolean).map((w) => w[0]).join("").slice(0, 3).toUpperCase().padEnd(3, "X")
    + String(Math.floor(100 + Math.random() * 900));
  const data = {
    name: name.trim(), ownerName: ownerName.trim(), phone: phone.trim(), email: email.trim().toLowerCase(),
    refCode: code, plan: "monthly", status: "pending", activeUntil: null,
    stats: { vendors: 0, products: 0, deliveries: 0, month: monthKey(), monthDeliveries: 0 },
    createdAt: serverTimestamp()
  };
  await setDoc(bizDoc(uid()), data);
  return { id: uid(), ...data };
}

export async function updateBusinessProfile(patch) {
  await updateDoc(bizDoc(uid()), patch);
  Object.assign(state.biz, patch);
}

// Keep the in-memory business counters in step so limits and banners update at once
function bumpLocal(field, by) {
  if (!state.biz) return;
  state.biz.stats = { ...(state.biz.stats || {}) };
  state.biz.stats[field] = num(state.biz.stats[field]) + by;
}

// ---------- vendors ----------
export async function getVendors() {
  return list(await getDocs(query(bizCol(uid(), "vendors"), orderBy("name"))));
}
export async function getVendor(id) {
  const s = await getDoc(bizSub(uid(), "vendors", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}
export async function saveVendor(id, v) {
  const data = { name: v.name.trim(), phone: (v.phone || "").trim(), address: (v.address || "").trim(), notes: (v.notes || "").trim() };
  if (id) return updateDoc(bizSub(uid(), "vendors", id), data);
  // Vendor + counter in one batch: firestore.rules checks the counter to enforce plan limits
  const batch = writeBatch(db);
  batch.set(doc(bizCol(uid(), "vendors")), { ...data, active: true, totalDue: 0, totalPaid: 0, createdAt: serverTimestamp() });
  batch.update(bizDoc(uid()), { "stats.vendors": increment(1) });
  await batch.commit();
  bumpLocal("vendors", 1);
}
export const setVendorActive = (id, active) => updateDoc(bizSub(uid(), "vendors", id), { active });

// ---------- products ----------
export async function getProducts() {
  return list(await getDocs(query(bizCol(uid(), "products"), orderBy("name"))));
}
export async function saveProduct(id, p) {
  const data = {
    name: p.name.trim(), category: (p.category || "").trim(),
    cost: num(p.cost), price: num(p.price), retail: num(p.retail)
  };
  if (id) return updateDoc(bizSub(uid(), "products", id), data);
  const batch = writeBatch(db);
  batch.set(doc(bizCol(uid(), "products")), { ...data, available: true, createdAt: serverTimestamp() });
  batch.update(bizDoc(uid()), { "stats.products": increment(1) });
  await batch.commit();
  bumpLocal("products", 1);
}
export const setProductAvailable = (id, available) => updateDoc(bizSub(uid(), "products", id), { available });
export async function deleteProduct(id) {
  const batch = writeBatch(db);
  batch.delete(bizSub(uid(), "products", id));
  batch.update(bizDoc(uid()), { "stats.products": increment(-1) });
  await batch.commit();
  bumpLocal("products", -1);
}

// ---------- deliveries ----------
// items: [{ productId, name, qty, cost, price }]
export async function createDelivery({ vendor, items, deliveredAt, expectedAt, note }) {
  const counterRef = bizSub(uid(), "meta", "counters");
  const delRef = doc(bizCol(uid(), "deliveries"));
  const clean = items.filter((i) => num(i.qty) > 0).map((i) => ({
    productId: i.productId, name: i.name, qty: num(i.qty), cost: num(i.cost), price: num(i.price), left: null
  }));
  const totals = {
    units: clean.reduce((a, i) => a + i.qty, 0),
    costValue: clean.reduce((a, i) => a + i.qty * i.cost, 0),
    expectedRevenue: clean.reduce((a, i) => a + i.qty * i.price, 0)
  };
  let code = "";
  const key = monthKey();
  await runTransaction(db, async (tx) => {
    const bizSnap = await tx.get(bizDoc(uid()));
    const st = (bizSnap.exists() && bizSnap.data().stats) || {};
    const monthCount = (num(st.month) === key ? num(st.monthDeliveries) : 0) + 1;
    const c = await tx.get(counterRef);
    const seq = (c.exists() ? num(c.data().delivery) : 1000) + 1;
    code = "MV-" + seq;
    tx.set(counterRef, { delivery: seq }, { merge: true });
    tx.set(delRef, {
      code, vendorId: vendor.id, vendorName: vendor.name, vendorPhone: vendor.phone || "",
      items: clean, totals, note: (note || "").trim(),
      deliveredAt: Timestamp.fromDate(deliveredAt),
      expectedAt: expectedAt ? Timestamp.fromDate(expectedAt) : null,
      status: "open", createdAt: serverTimestamp()
    });
    // Monthly counter is checked by firestore.rules for the free-plan limit
    tx.update(bizDoc(uid()), { "stats.deliveries": increment(1), "stats.month": key, "stats.monthDeliveries": monthCount });
    state._monthCount = monthCount;
  });
  if (state.biz) {
    state.biz.stats = { ...(state.biz.stats || {}), month: key, monthDeliveries: state._monthCount, deliveries: num(state.biz.stats?.deliveries) + 1 };
  }
  return { id: delRef.id, code, totals };
}

export async function getDelivery(id) {
  const s = await getDoc(bizSub(uid(), "deliveries", id));
  return s.exists() ? { id: s.id, ...s.data() } : null;
}

export async function getDeliveriesBetween(start, end) {
  const q = query(bizCol(uid(), "deliveries"),
    where("deliveredAt", ">=", Timestamp.fromDate(start)),
    where("deliveredAt", "<", Timestamp.fromDate(end)),
    orderBy("deliveredAt", "desc"));
  return list(await getDocs(q));
}

export async function getOpenDeliveries() {
  return list(await getDocs(query(bizCol(uid(), "deliveries"), where("status", "==", "open"))))
    .sort((a, b) => (b.deliveredAt?.seconds || 0) - (a.deliveredAt?.seconds || 0));
}

export async function getRecentDeliveries(n = 5) {
  return list(await getDocs(query(bizCol(uid(), "deliveries"), orderBy("deliveredAt", "desc"), limit(n))));
}

export async function getVendorDeliveries(vendorId) {
  return list(await getDocs(query(bizCol(uid(), "deliveries"), where("vendorId", "==", vendorId))))
    .sort((a, b) => (b.deliveredAt?.seconds || 0) - (a.deliveredAt?.seconds || 0));
}

// Settlement math. Remaining = Delivered - Sold - Returned; here "left" is what was
// counted at the shop and taken back, so sold = qty - left. Profit only counts sold units,
// and the cost of returned/unsold stock is a loss.
export function settleMath(items) {
  let sold = 0, returned = 0, due = 0, gross = 0, loss = 0;
  for (const i of items) {
    const left = Math.min(num(i.qty), Math.max(0, num(i.left)));
    const s = num(i.qty) - left;
    sold += s; returned += left;
    due += s * num(i.price);
    gross += s * (num(i.price) - num(i.cost));
    loss += left * num(i.cost);
  }
  return { sold, returned, due, gross, loss, net: gross - loss };
}

export async function settleDelivery(delivery, leftById) {
  const items = delivery.items.map((i) => ({ ...i, left: Math.min(i.qty, Math.max(0, num(leftById[i.productId]))) }));
  const s = settleMath(items);
  const batch = writeBatch(db);
  batch.update(bizSub(uid(), "deliveries", delivery.id), {
    items, status: "settled", settlement: { ...s, settledAt: serverTimestamp() }
  });
  batch.update(bizSub(uid(), "vendors", delivery.vendorId), { totalDue: increment(s.due) });
  await batch.commit();
  return s;
}

// ---------- vendor payments ----------
export async function addPayment({ vendor, amount, method, date, note }) {
  const batch = writeBatch(db);
  const ref = doc(bizCol(uid(), "payments"));
  batch.set(ref, {
    vendorId: vendor.id, vendorName: vendor.name, amount: num(amount), method,
    date: Timestamp.fromDate(date), note: (note || "").trim(), createdAt: serverTimestamp()
  });
  batch.update(bizSub(uid(), "vendors", vendor.id), { totalPaid: increment(num(amount)) });
  await batch.commit();
}
export async function getVendorPayments(vendorId) {
  return list(await getDocs(query(bizCol(uid(), "payments"), where("vendorId", "==", vendorId))))
    .sort((a, b) => (b.date?.seconds || 0) - (a.date?.seconds || 0));
}
export async function getPaymentsBetween(start, end) {
  const q = query(bizCol(uid(), "payments"),
    where("date", ">=", Timestamp.fromDate(start)), where("date", "<", Timestamp.fromDate(end)), orderBy("date", "desc"));
  return list(await getDocs(q));
}

export const outstanding = (v) => Math.max(0, num(v.totalDue) - num(v.totalPaid));

// ---------- POS sales (Pro) ----------
// items: [{ productId, name, qty, cost, price }]; method: "tunai" | "qr"
export async function createSale({ items, method, cash }) {
  const counterRef = bizSub(uid(), "meta", "counters");
  const ref = doc(bizCol(uid(), "sales"));
  const clean = items.filter((i) => num(i.qty) > 0).map((i) => ({
    productId: i.productId, name: i.name, qty: num(i.qty), cost: num(i.cost), price: num(i.price)
  }));
  const total = clean.reduce((a, i) => a + i.qty * i.price, 0);
  const cost = clean.reduce((a, i) => a + i.qty * i.cost, 0);
  const paid = method === "tunai" ? num(cash) : total;
  let code = "";
  await runTransaction(db, async (tx) => {
    const c = await tx.get(counterRef);
    const seq = (c.exists() ? num(c.data().sale) : 1000) + 1;
    code = "POS-" + seq;
    tx.set(counterRef, { sale: seq }, { merge: true });
    tx.set(ref, {
      code, items: clean, total, cost, profit: total - cost, method,
      cash: paid, change: Math.max(0, paid - total),
      units: clean.reduce((a, i) => a + i.qty, 0), createdAt: serverTimestamp()
    });
  });
  return { id: ref.id, code, items: clean, total, cost, method, cash: paid, change: Math.max(0, paid - total), createdAt: new Date() };
}

export async function getSalesBetween(start, end) {
  const q = query(bizCol(uid(), "sales"),
    where("createdAt", ">=", Timestamp.fromDate(start)),
    where("createdAt", "<", Timestamp.fromDate(end)),
    orderBy("createdAt", "desc"));
  return list(await getDocs(q));
}

// ---------- subscription payments (top-level, reviewed by admin) ----------
export async function submitSubPayment({ method, ref, plan = "pro" }) {
  const b = state.biz;
  const amount = { pro: 20, pro_pos: 30, pos: 10 }[plan];
  if (!amount) throw new Error("Pakej tidak sah.");
  await addDoc(collection(db, "subPayments"), {
    bizId: uid(), bizName: b.name, refCode: b.refCode, email: b.email,
    method, ref: ref.trim(), plan, amount, status: "pending", createdAt: serverTimestamp()
  });
}
export async function myPendingSubPayment() {
  const snap = await getDocs(query(collection(db, "subPayments"), where("bizId", "==", uid()), where("status", "==", "pending")));
  return snap.empty ? null : { id: snap.docs[0].id, ...snap.docs[0].data() };
}
