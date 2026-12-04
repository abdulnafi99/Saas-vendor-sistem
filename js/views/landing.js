// Public landing page (shown to visitors who are not signed in).
import { esc, icon, LOGO, rm, PRICE, TRIAL_DAYS, LIMITS, POS_PRICE } from "../ui.js";

const features = [
  ["home", "Dashboard jelas", "Kadar laku, jualan, untung bersih dan tunggakan setiap vendor dalam satu skrin."],
  ["box", "Rekod hantaran", "Pilih vendor, tekan kuantiti, siap. Setiap hantaran dapat no. resit sendiri."],
  ["chart", "Kira baki automatik", "Isi baki yang tinggal di kedai. App kira terjual, patut dapat dan rugi stok pulang."],
  ["wa", "Resit & penyata WhatsApp", "Hantar resit hantaran dan penyata tunggakan terus ke WhatsApp vendor."],
  ["card", "Pantau bayaran", "Rekod bayaran penuh atau separa. Tahu siapa belum bayar dan berapa."],
  ["doc", "Laporan untung rugi", "Prestasi vendor, prestasi produk dan untung bersih bulanan. Eksport CSV / PDF."]
];

const faqs = [
  ["Perlu muat turun app?", "Tidak. MY VENDOR berjalan dalam browser telefon atau komputer. Anda boleh tekan “Add to Home Screen” supaya ia terbuka macam app biasa."],
  ["Data saya selamat?", "Setiap bisnes ada ruang data sendiri. Peniaga lain tidak boleh melihat data anda, dan admin MY VENDOR hanya nampak maklumat langganan — bukan jualan atau vendor anda."],
  ["Bagaimana cara bayar Pro?", "Bayar RM20 melalui Touch ’n Go eWallet atau imbas DuitNow QR dalam app, kemudian hantar no. rujukan. Pro diaktifkan sebaik bayaran disahkan."],
  [`Apa jadi selepas ${TRIAL_DAYS} hari percubaan?`, `Akaun anda terus guna pelan Percuma — tiada caj automatik. Semua data kekal. Naik taraf ke Pro bila-bila masa anda perlukan lebih daripada ${LIMITS.vendors} vendor.`],
  ["Boleh berhenti langganan?", "Boleh. Langganan dibayar bulan ke bulan. Jika tidak bayar bulan seterusnya, akaun kembali ke pelan Percuma dan data tidak dipadam."]
];

export async function landing(root) {
  const tick = (t, on = true) => `<li class="${on ? "" : "off"}">${icon(on ? "check" : "lock", 16, on ? "#1F5A35" : "#8A918B", 2.4)}<span>${t}</span></li>`;
  root.innerHTML = `
  <div class="lp">
    <header class="lp-nav">
      <div class="lp-wrap row between">
        <a href="#/" class="brand brand-dark" aria-label="MY VENDOR, laman utama"><span class="brand-mark">${LOGO}</span><span class="brand-name">MY VENDOR</span></a>
        <nav class="lp-links" aria-label="Bahagian halaman">
          <button type="button" data-scroll="fungsi">Fungsi</button>
          <button type="button" data-scroll="harga">Harga</button>
          <button type="button" data-scroll="soalan">Soalan</button>
        </nav>
        <div class="row gap-sm">
          <a href="#/login" class="btn btn-ghost btn-sm lp-hide-sm">Log masuk</a>
          <a href="#/register" class="btn btn-gold btn-sm">Daftar percuma</a>
        </div>
      </div>
    </header>

    <section class="lp-hero">
      <span class="blob blob-a" aria-hidden="true"></span><span class="blob blob-b" aria-hidden="true"></span>
      <div class="lp-wrap lp-hero-grid">
        <div class="lp-hero-copy">
          <span class="lp-eyebrow">Sistem konsainan untuk peniaga makanan</span>
          <h1>Tahu setiap stok yang anda hantar ke vendor.</h1>
          <p class="lp-tag">Track Your Stock. Monitor Your Sales. Know Your Profit.</p>
          <p class="lp-lead">Untuk pembekal kuih, bakeri, frozen food dan kafe yang hantar stok ke banyak kedai. Rekod hantaran, kira baki, kutip bayaran dan lihat untung sebenar — terus dari telefon.</p>
          <div class="lp-cta">
            <a href="#/register" class="btn btn-gold btn-lg">Mula percuma — ${TRIAL_DAYS} hari Pro</a>
            <a href="#/login" class="btn btn-outline-light btn-lg">Log masuk</a>
          </div>
          <p class="lp-note">Tiada kad kredit. Tiada caj automatik.</p>
        </div>
        <div class="lp-phone" aria-hidden="true">
          <div class="lp-phone-screen">
            <div class="lp-ph-top"><span class="avatar avatar-sm gold-bg">KM</span><span><b>Kuih Mak Ani</b><small>Dashboard</small></span></div>
            <div class="lp-ph-card">
              <small>Kadar laku bulan ini</small>
              <b class="lp-ph-big">86%</b>
              <span class="meter meter-sm"><span style="width:86%"></span></span>
            </div>
            <div class="lp-ph-grid">
              <div><small>Dihantar</small><b>1,240</b></div>
              <div><small>Terjual</small><b class="good">1,068</b></div>
              <div><small>Dipulangkan</small><b>172</b></div>
              <div class="dark"><small>Tertunggak</small><b>RM486</b></div>
            </div>
            <div class="lp-ph-btn">+ Hantar Stok Baru</div>
            <div class="lp-ph-row"><span>Kafe Seri Pagi</span><em class="tag tag-warn">Belum kutip</em></div>
            <div class="lp-ph-row"><span>Kedai Pak Mat</span><em class="tag tag-ok">Dikira</em></div>
          </div>
        </div>
      </div>
    </section>

    <section class="lp-sec">
      <div class="lp-wrap">
        <div class="lp-head reveal">
          <h2>Masih guna buku 555?</h2>
          <p>Bila hantar stok ke 5, 10, 20 kedai, catatan tangan cepat jadi kucar-kacir.</p>
        </div>
        <div class="lp-grid-3">
          <div class="lp-pain reveal"><b>"Minggu lepas hantar berapa ke Kafe tu?"</b><span>Rekod hantaran bertaburan di buku, WhatsApp dan ingatan.</span></div>
          <div class="lp-pain reveal"><b>"Kedai ni dah bayar ke belum?"</b><span>Bayaran separuh dan tunggakan susah dijejak bila vendor banyak.</span></div>
          <div class="lp-pain reveal"><b>"Untung sebenarnya berapa?"</b><span>Kuih yang dipulangkan atau basi ialah kos — tapi jarang dikira.</span></div>
        </div>
      </div>
    </section>

    <section class="lp-sec lp-sec-tint">
      <div class="lp-wrap">
        <div class="lp-head reveal">
          <h2>Tiga langkah setiap hari</h2>
          <p>Direka mengikut cara peniaga konsainan sebenar bekerja.</p>
        </div>
        <ol class="lp-steps">
          <li class="reveal"><span class="lp-num">1</span><b>Hantar stok</b><span>Pilih vendor dan kuantiti setiap produk. Resit dijana dan boleh terus dihantar ke WhatsApp kedai.</span></li>
          <li class="reveal"><span class="lp-num">2</span><b>Kira baki</b><span>Bila kutip, isi berapa yang tinggal. App kira yang terjual, jumlah patut dibayar dan rugi stok pulang.</span></li>
          <li class="reveal"><span class="lp-num">3</span><b>Kutip bayaran</b><span>Rekod bayaran penuh atau separa. Baki tertunggak setiap vendor dikemas kini serta-merta.</span></li>
        </ol>
      </div>
    </section>

    <section class="lp-sec" id="fungsi">
      <div class="lp-wrap">
        <div class="lp-head reveal">
          <h2>Semua yang anda perlukan</h2>
          <p>Tanpa spreadsheet. Tanpa kira manual.</p>
        </div>
        <div class="lp-grid-3">
          ${features.map(([ic, t, d]) => `
            <div class="lp-feat reveal">
              <span class="lp-feat-ico">${icon(ic, 22, "#1F3D2B")}</span>
              <b>${esc(t)}</b><span>${esc(d)}</span>
            </div>`).join("")}
        </div>
        <div class="lp-formula reveal">
          <span class="gold strong small tracking">FORMULA YANG BETUL</span>
          <p><b>Untung bersih</b> = (harga vendor − kos) × unit <u>terjual</u> − kos stok yang dipulangkan</p>
          <span class="small">Untung hanya dikira dari unit yang disahkan terjual — bukan dari stok yang baru dihantar.</span>
        </div>
      </div>
    </section>

    <section class="lp-sec lp-sec-tint">
      <div class="lp-wrap lp-who reveal">
        <h2>Sesuai untuk</h2>
        <div class="chips lp-chips">
          ${["Kuih-muih", "Bakeri & kek", "Frozen food", "Kafe & minuman", "Katering", "Produk rumah"].map((c) => `<span class="chip">${c}</span>`).join("")}
        </div>
      </div>
    </section>

    <section class="lp-sec" id="harga">
      <div class="lp-wrap">
        <div class="lp-head reveal">
          <h2>Harga yang mudah</h2>
          <p>Mula percuma. Naik taraf bila bisnes berkembang.</p>
        </div>
        <div class="lp-plans">
          <div class="lp-plan reveal">
            <span class="lp-plan-name">Percuma</span>
            <div class="lp-price"><b>RM0</b><span>selamanya</span></div>
            <ul class="lp-ticks">
              ${tick(`${LIMITS.vendors} vendor`)}${tick(`${LIMITS.products} produk`)}${tick(`${LIMITS.deliveriesPerMonth} hantaran sebulan`)}
              ${tick("Dashboard & laporan bulan semasa")}${tick("Resit WhatsApp")}
              ${tick("Laporan bulan lepas & eksport", false)}${tick("Sistem POS tunai & QR", false)}
            </ul>
            <a href="#/register" class="btn btn-ghost btn-block">Daftar percuma</a>
          </div>
          <div class="lp-plan lp-plan-pro reveal">
            <span class="lp-badge">${TRIAL_DAYS} HARI PERCUMA</span>
            <span class="lp-plan-name">Pro</span>
            <div class="lp-price"><b>${rm(PRICE).replace(".00", "")}</b><span>sebulan</span></div>
            <ul class="lp-ticks">
              ${tick("Vendor, produk & hantaran tanpa had")}${tick("Laporan bulan lepas + CSV / PDF")}
              ${tick("Resit tanpa jenama MY VENDOR")}${tick("Penyata WhatsApp ke semua vendor")}
              ${tick("Senarai perlu kutip & tertunggak")}${tick(`Add-on POS +${rm(POS_PRICE)} — tunai & QR`)}
            </ul>
            <a href="#/register" class="btn btn-gold btn-block">Cuba Pro ${TRIAL_DAYS} hari</a>
            <span class="lp-pay">Bayar melalui Touch 'n Go eWallet atau DuitNow QR</span>
          </div>
        </div>
      </div>
    </section>

    <section class="lp-sec lp-sec-tint" id="soalan">
      <div class="lp-wrap lp-narrow">
        <div class="lp-head reveal"><h2>Soalan lazim</h2></div>
        ${faqs.map(([q, a]) => `<details class="lp-faq reveal"><summary>${esc(q)}${icon("chev", 18)}</summary><p>${esc(a)}</p></details>`).join("")}
      </div>
    </section>

    <section class="lp-final">
      <span class="blob blob-a" aria-hidden="true"></span>
      <div class="lp-wrap center reveal">
        <h2>Berhenti meneka. Mula tahu untung sebenar.</h2>
        <p>Daftar dalam 1 minit. ${TRIAL_DAYS} hari Pro percuma, kemudian kekal Percuma atau naik taraf ${rm(PRICE).replace(".00", "")} sebulan.</p>
        <a href="#/register" class="btn btn-gold btn-lg">Daftar percuma sekarang</a>
      </div>
    </section>

    <footer class="lp-foot">
      <div class="lp-wrap row between wrap gap">
        <span class="brand brand-dark"><span class="brand-mark">${LOGO}</span><span class="brand-name">MY VENDOR</span></span>
        <span class="small muted">© ${new Date().getFullYear()} MY VENDOR · Sistem pengurusan vendor & konsainan</span>
        <span class="row gap"><a href="#/login" class="link small">Log masuk</a><a href="#/register" class="link small">Daftar</a></span>
      </div>
    </footer>
  </div>`;

  // In-page links scroll instead of changing the hash (the hash is the app router)
  root.querySelectorAll("[data-scroll]").forEach((b) => b.addEventListener("click", () => {
    document.getElementById(b.dataset.scroll)?.scrollIntoView({ behavior: "smooth", block: "start" });
  }));

  // Reveal sections as they scroll into view
  const els = root.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window)) { els.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const sibs = [...en.target.parentElement.querySelectorAll(":scope > .reveal")];
      en.target.style.transitionDelay = `${Math.max(0, sibs.indexOf(en.target)) * 70}ms`;
      en.target.classList.add("in");
      io.unobserve(en.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  els.forEach((e) => io.observe(e));
}
