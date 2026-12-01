import { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendPasswordResetEmail } from "../firebase.js";
import { state, esc, icon, LOGO, toast, formData, busy, authError } from "../ui.js";
import { createBusiness } from "../data.js";
import { go, refreshBusiness } from "../app.js";

function frame(title, sub, form, foot) {
  return `
  <div class="auth">
    <div class="auth-hero">
      <span class="blob blob-a" aria-hidden="true"></span><span class="blob blob-b" aria-hidden="true"></span>
      <a href="#/" class="brand" aria-label="MY VENDOR, laman utama"><span class="brand-mark">${LOGO}</span><span class="brand-name">MY VENDOR</span></a>
      <div class="auth-copy">
        <h1>${esc(title)}</h1>
        <p>${esc(sub)}</p>
      </div>
      <ul class="auth-points">
        <li>${icon("box", 18, "#E3CB8A")} Rekod hantaran stok ke setiap vendor</li>
        <li>${icon("chart", 18, "#E3CB8A")} Kira baki dan jualan secara automatik</li>
        <li>${icon("card", 18, "#E3CB8A")} Pantau bayaran vendor yang tertunggak</li>
      </ul>
    </div>
    <div class="auth-panel">
      <div class="glass auth-card">${form}</div>
      <div class="auth-foot">${foot}</div>
    </div>
  </div>`;
}

const field = (id, label, type, extra = "") => `
  <div class="field">
    <label for="${id}">${label}</label>
    <input id="${id}" name="${id}" type="${type}" ${extra}>
  </div>`;

export async function login(root, params = []) {
  const admin = params[0] === "admin";
  const foot = admin
    ? `<a href="#/login" class="link">← Log masuk peniaga</a>`
    : `<span>Belum ada akaun? <a href="#/register" class="link">Daftar sekarang</a></span>
       <a href="#/login/admin" class="admin-login">${icon("shield", 16)} Log masuk admin</a>`;
  root.innerHTML = frame(admin ? "Panel Admin" : "Selamat kembali", admin ? "Log masuk untuk urus pelanggan dan langganan MY VENDOR." : "Track Your Stock. Monitor Your Sales. Know Your Profit.", `
    ${admin ? `<span class="pro-badge">ADMIN</span>` : ""}
    <h2 class="card-title">${admin ? "Log masuk admin" : "Log masuk akaun bisnes"}</h2>
    <form id="f" class="stack" novalidate>
      ${field("email", "Emel", "email", 'autocomplete="email" required placeholder="nama@bisnes.com"')}
      <div class="field">
        <label for="password">Kata laluan</label>
        <div class="pw">
          <input id="password" name="password" type="password" autocomplete="current-password" required placeholder="Masukkan kata laluan">
          <button type="button" class="pw-toggle" aria-label="Tunjuk kata laluan">${icon("eye", 18)}</button>
        </div>
      </div>
      <div class="row between"><span></span><a href="#/forgot" class="link">Lupa kata laluan?</a></div>
      <button class="btn btn-primary btn-block" type="submit">Log Masuk</button>
    </form>`, foot);

  const pw = root.querySelector("#password");
  root.querySelector(".pw-toggle").addEventListener("click", (e) => {
    const show = pw.type === "password";
    pw.type = show ? "text" : "password";
    e.currentTarget.setAttribute("aria-label", show ? "Sembunyi kata laluan" : "Tunjuk kata laluan");
  });
  root.querySelector("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email, password } = formData(e.target);
    if (!email || !password) return toast("Isi emel dan kata laluan.", "bad");
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true);
    try { if (admin) sessionStorage.setItem("mv_after_login", "#/admin"); } catch { /* storage unavailable */ }
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      toast(authError(err), "bad");
      busy(btn, false);
    }
  });
}

const bizFields = (email = "") => `
  ${field("name", "Nama bisnes", "text", 'autocomplete="organization" required placeholder="cth. Kuih Mak Ani"')}
  ${field("ownerName", "Nama pemilik", "text", 'autocomplete="name" required placeholder="Nama penuh"')}
  ${field("phone", "No. telefon (WhatsApp)", "tel", 'autocomplete="tel" required placeholder="01X-XXX XXXX"')}
  ${email ? "" : field("email", "Emel", "email", 'autocomplete="email" required placeholder="nama@bisnes.com"')}`;

export async function register(root) {
  root.innerHTML = frame("Daftar bisnes anda", "Percuma untuk mula · 14 hari Pro percuma · Pro RM20 sebulan", `
    <h2 class="card-title">Cipta akaun</h2>
    <form id="f" class="stack" novalidate>
      ${bizFields()}
      ${field("password", "Kata laluan", "password", 'autocomplete="new-password" required minlength="6" placeholder="Minimum 6 aksara"')}
      <label class="check"><input type="checkbox" name="agree" required> <span>Saya setuju dengan Terma Perkhidmatan dan Polisi Privasi</span></label>
      <button class="btn btn-primary btn-block" type="submit">Daftar percuma</button>
    </form>`, `Sudah ada akaun? <a href="#/login" class="link">Log masuk</a>`);

  root.querySelector("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (!d.name || !d.ownerName || !d.phone || !d.email || !d.password) return toast("Sila isi semua maklumat.", "bad");
    if (!d.agree) return toast("Sila tanda persetujuan terma.", "bad");
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true);
    state.holdAuth = true; // keep the auth listener from routing until the profile exists
    try {
      const cred = await createUserWithEmailAndPassword(auth, d.email.trim(), d.password);
      state.user = cred.user;
      state.biz = await createBusiness(d);
      state.holdAuth = false;
      toast("Akaun dicipta. Anda dapat 14 hari Pro percuma!");
      go("#/dashboard");
    } catch (err) {
      state.holdAuth = false;
      toast(authError(err), "bad");
      busy(btn, false);
      if (state.user && !state.biz) go("#/onboard");
    }
  });
}

export async function forgot(root) {
  root.innerHTML = frame("Lupa kata laluan", "Kami akan hantar pautan tetapan semula ke emel anda.", `
    <h2 class="card-title">Tetapkan semula kata laluan</h2>
    <form id="f" class="stack" novalidate>
      ${field("email", "Emel akaun", "email", 'autocomplete="email" required placeholder="nama@bisnes.com"')}
      <button class="btn btn-primary btn-block" type="submit">Hantar pautan</button>
    </form>`, `<a href="#/login" class="link">Kembali ke log masuk</a>`);
  root.querySelector("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    const { email } = formData(e.target);
    if (!email) return toast("Isi emel anda.", "bad");
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true);
    try {
      await sendPasswordResetEmail(auth, email.trim());
      toast("Pautan dihantar. Semak emel anda.");
    } catch (err) {
      toast(authError(err), "bad");
    }
    busy(btn, false);
  });
}

// Signed in but no business profile yet (e.g. sign-up was interrupted)
export async function onboard(root) {
  const email = state.user?.email || "";
  root.innerHTML = frame("Lengkapkan profil bisnes", "Satu langkah lagi sebelum mula.", `
    <h2 class="card-title">Maklumat bisnes</h2>
    <form id="f" class="stack" novalidate>
      ${bizFields(email)}
      <p class="muted small">Emel akaun: ${esc(email)}</p>
      <button class="btn btn-primary btn-block" type="submit">Simpan &amp; teruskan</button>
    </form>`, `<button type="button" class="link link-btn" id="out">Log keluar</button>`);
  root.querySelector("#out").addEventListener("click", () => auth.signOut());
  root.querySelector("#f").addEventListener("submit", async (e) => {
    e.preventDefault();
    const d = formData(e.target);
    if (!d.name || !d.ownerName || !d.phone) return toast("Sila isi semua maklumat.", "bad");
    const btn = e.target.querySelector("[type=submit]");
    busy(btn, true);
    try {
      state.biz = await createBusiness({ ...d, email });
      await refreshBusiness();
      toast("Selamat datang! 14 hari Pro percuma bermula sekarang.");
      go("#/dashboard");
    } catch (err) {
      toast(authError(err), "bad");
      busy(btn, false);
    }
  });
}
