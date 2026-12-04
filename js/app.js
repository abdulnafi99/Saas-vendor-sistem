// App entry: auth state, route guard and a tiny hash router.
import { auth, db, onAuthStateChanged, doc, getDoc } from "./firebase.js";
import { state, loading, esc, animateCounts } from "./ui.js";
import { loadBusiness } from "./data.js";

const root = document.getElementById("app");

const PUBLIC = ["home", "login", "register", "forgot"];

const routes = {
  home: () => import("./views/landing.js").then((m) => m.landing),
  login: () => import("./views/auth.js").then((m) => m.login),
  register: () => import("./views/auth.js").then((m) => m.register),
  forgot: () => import("./views/auth.js").then((m) => m.forgot),
  onboard: () => import("./views/auth.js").then((m) => m.onboard),
  dashboard: () => import("./views/dashboard.js").then((m) => m.default),
  vendors: () => import("./views/vendors.js").then((m) => m.list),
  vendor: () => import("./views/vendors.js").then((m) => m.detail),
  products: () => import("./views/products.js").then((m) => m.default),
  deliver: () => import("./views/stock.js").then((m) => m.deliver),
  settle: () => import("./views/stock.js").then((m) => m.settle),
  receipt: () => import("./views/stock.js").then((m) => m.receipt),
  payment: () => import("./views/payments.js").then((m) => m.default),
  reports: () => import("./views/reports.js").then((m) => m.default),
  pos: () => import("./views/pos.js").then((m) => m.default),
  settings: () => import("./views/settings.js").then((m) => m.settings),
  subscribe: () => import("./views/settings.js").then((m) => m.subscribe),
  admin: () => import("./views/admin.js").then((m) => m.list),
  "admin-biz": () => import("./views/admin.js").then((m) => m.detail),
  "admin-help": () => import("./views/admin.js").then((m) => m.help)
};

// Short address: /admin opens the admin panel
if (location.pathname.replace(/\/+$/, "") === "/admin" && !location.hash) {
  history.replaceState(null, "", "/#/admin");
}

function parse() {
  const parts = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  let name = parts[0] || "";
  let params = parts.slice(1);
  if (name === "admin" && parts[1] === "biz") { name = "admin-biz"; params = parts.slice(2); }
  return { name, params };
}

let authReady = false;
let renderSeq = 0;

export function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

export async function refreshBusiness() {
  if (state.user) state.biz = await loadBusiness(state.user.uid);
  return state.biz;
}

async function render() {
  if (!authReady) return;
  const seq = ++renderSeq;
  let { name, params } = parse();
  const signedIn = !!state.user;
  if (!signedIn && !name) name = "home"; // visitors land on the landing page

  if (!signedIn && !PUBLIC.includes(name)) return go(name.startsWith("admin") ? "#/login/admin" : "#/login");
  if (signedIn) {
    if (PUBLIC.includes(name) || !name) {
      // Signed in from the admin login → go to the admin panel
      let after = null;
      try { after = sessionStorage.getItem("mv_after_login"); sessionStorage.removeItem("mv_after_login"); } catch { /* storage unavailable */ }
      if (after === "#/admin") return go("#/admin");
      return go(state.isAdmin && !state.biz ? "#/admin" : state.biz ? "#/dashboard" : "#/onboard");
    }
    if (name.startsWith("admin") && !state.isAdmin) name = "admin-help";
    if (!name.startsWith("admin") && name !== "onboard" && !state.biz) {
      if (state.bizError) return showError(state.bizError);
      return go(state.isAdmin ? "#/admin" : "#/onboard");
    }
    if (name === "onboard" && state.biz) return go("#/dashboard");
  }

  const loader = routes[name];
  if (!loader) return go(signedIn ? "#/dashboard" : "#/login");
  try {
    const view = await loader();
    if (seq !== renderSeq) return;
    await view(root, params);
    window.scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    if (seq !== renderSeq) return;
    const denied = e?.code === "permission-denied";
    root.innerHTML = `<div class="fatal"><h2>Ada masalah</h2><p>${esc(denied ? "Tiada kebenaran untuk data ini. Pastikan langganan aktif, atau log masuk semula." : (e?.message || "Ralat tidak diketahui."))}</p><a class="btn btn-primary" href="#/dashboard">Kembali</a></div>`;
  }
}

function showError(e) {
  const denied = e?.code === "permission-denied";
  root.innerHTML = `<div class="fatal"><h2>Tidak dapat memuatkan akaun</h2>
    <p>${esc(denied ? "Firestore menolak akses. Pastikan Firestore Database sudah dicipta dan firestore.rules sudah di-Publish dalam Firebase Console." : (e?.message || "Ralat tidak diketahui."))}</p>
    <button type="button" class="btn btn-primary" onclick="location.reload()">Cuba lagi</button></div>`;
}

window.addEventListener("hashchange", render);

// Animate numbers on any screen as soon as it is drawn (covers in-view re-renders too)
new MutationObserver(() => animateCounts(root)).observe(root, { childList: true, subtree: true });

root.innerHTML = loading();

onAuthStateChanged(auth, async (user) => {
  if (state.holdAuth) { state.user = user; return; }
  state.user = user;
  state.biz = null;
  state.isAdmin = false;
  state.adminError = null;
  state.bizError = null;
  if (user) {
    // Load the business profile and the admin flag independently, so one failing
    // (e.g. rules not yet published) does not hide the other.
    const [bizRes, adminRes] = await Promise.allSettled([
      loadBusiness(user.uid),
      getDoc(doc(db, "admins", user.uid))
    ]);
    if (bizRes.status === "fulfilled") state.biz = bizRes.value;
    else { state.bizError = bizRes.reason; console.error(bizRes.reason); }
    if (adminRes.status === "fulfilled") state.isAdmin = adminRes.value.exists();
    else { state.adminError = adminRes.reason; console.error(adminRes.reason); }
  }
  authReady = true;
  render();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
