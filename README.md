# MY VENDOR — Smart Vendor Management System

**Track Your Stock. Monitor Your Sales. Know Your Profit.**

SaaS konsainan untuk pembekal makanan (kuih, bakeri, frozen food, kafe) yang hantar stok ke banyak kedai/vendor. Percuma untuk mula, Pro RM20 sebulan, setiap bisnes ada ruang data sendiri.

## Pelan

| | Percuma | Pro (RM20/bulan) |
|---|---|---|
| Vendor | 3 | Tanpa had |
| Produk | 10 | Tanpa had |
| Hantaran sebulan | 30 | Tanpa had |
| Laporan bulan lepas, eksport CSV/PDF | — | ✓ |
| Resit & penyata tanpa jenama MY VENDOR | — | ✓ |
| Penyata WhatsApp ke semua vendor tertunggak | — | ✓ |
| Senarai "perlu tindakan" (lewat kutip, tertunggak) | — | ✓ |

- Akaun baru dapat **14 hari Pro percuma** (dikira dari `createdAt` bisnes), kemudian turun ke Percuma secara automatik. Data kekal.
- Had vendor dan hantaran bulanan dikuatkuasa dalam `firestore.rules` melalui kiraan `stats` yang hanya boleh naik. Had produk dikuatkuasa dalam app sahaja.
- Akaun yang dikunci admin tidak boleh menulis apa-apa data.

Dibina dengan HTML, CSS dan JavaScript biasa (tiada React/Vue/Tailwind, tiada build step), Firebase Authentication (emel + kata laluan) + Cloud Firestore, dan dihoskan di Vercel sebagai PWA.

## Fungsi

**Peniaga**
- Daftar / log masuk dengan emel dan kata laluan, lupa kata laluan
- Dashboard: kadar laku, dihantar, terjual, dipulangkan, masih di kedai, jualan, untung bersih, tertunggak, carta jualan harian, ranking vendor, hantaran terkini — tapis ikut bulan dan vendor
- Vendor: tambah, edit, nyahaktif; profil vendor dengan sejarah hantaran, bayaran dan pulangan; penyata WhatsApp
- Produk: kos, harga vendor, harga runcit cadangan, untung seunit, status tersedia/habis
- Hantar stok: pilih vendor + kuantiti, nilai kos dan jangkaan hasil dikira terus, no. resit unik (MV-1001…), resit boleh dicetak/PDF atau dihantar WhatsApp
- Kutip & kira baki: isi baki di kedai → app kira terjual, patut dapat, rugi stok pulang dan untung bersih
  - `Baki = Dihantar − Terjual − Dipulangkan`; pulangan tidak dikira sebagai jualan; untung hanya dari unit yang sudah disahkan terjual
- Rekod bayaran vendor: penuh atau separa, Tunai / Pindahan / DuitNow QR / TNG
- Laporan bulanan: untung rugi, prestasi vendor, prestasi produk, pergerakan stok, bayaran, tertunggak — eksport CSV dan Cetak/PDF
- Tetapan: profil, langganan, tukar kata laluan, eksport data

**Naik taraf ke Pro (RM20/bulan)**
- Peniaga bayar melalui link TNG eWallet atau DuitNow QR, tulis kod rujukan (cth. `MV-KMA123`) dalam nota, kemudian hantar no. rujukan transaksi dalam app
- Admin semak dalam app TNG/bank dan tekan **Sahkan & lanjut** → +30 hari

**Admin**
- MRR, Pro berbayar, dalam percubaan, pelan Percuma, kadar naik taraf
- Senarai pelanggan, sahkan/tolak bayaran, lanjut 30 hari, kunci/buka akaun, peringatan WhatsApp
- Admin **tidak boleh** baca data jualan/vendor pelanggan (dikuatkuasa oleh Firestore Rules)

## Struktur

```
index.html            app shell (SPA, hash routing)
css/style.css         gaya (hijau hutan, off-white, emas)
js/firebase.js        config + Firebase SDK dari CDN
js/app.js             router + kawalan akses (log masuk, langganan, admin)
js/data.js            semua baca/tulis Firestore + formula untung
js/ui.js              helper UI (format RM, modal, toast, CSV, WhatsApp)
js/views/*.js         skrin: auth, dashboard, vendors, products, stock, payments, reports, settings, admin
firestore.rules       peraturan keselamatan multi-tenant (Firestore)
database.rules.json   Realtime Database ditutup (tidak digunakan)
sw.js, manifest       PWA (boleh "Add to Home Screen")
img/duitnow-qr.png    QR bayaran langganan
```

Data Firestore:

```
businesses/{uid}                profil bisnes + activeUntil (langganan)
  vendors/{id}                  totalDue, totalPaid → tertunggak
  products/{id}
  deliveries/{id}               items[], totals, settlement
  payments/{id}                 bayaran vendor
  meta/counters                 nombor resit berturutan
subPayments/{id}                tuntutan bayaran langganan (disemak admin)
admins/{uid}                    senarai admin (cipta manual di console)
```

## Setup (sekali sahaja)

1. **Firebase Console → Authentication → Sign-in method**: hidupkan **Email/Password**.
2. **Firestore Database**: cipta database (mod production, lokasi `asia-southeast1`).
3. **Pasang Rules**: Firestore → Rules → salin kandungan `firestore.rules` → Publish.
   Realtime Database tidak digunakan; kalau ia wujud dalam projek, tampal `database.rules.json` (tutup semua akses) → Publish.
   (Atau dengan CLI: `npm i -g firebase-tools && firebase deploy --only firestore:rules,database`)
4. **Jadikan diri anda admin**: daftar akaun dalam app dahulu, salin UID anda dari Authentication → Users, kemudian di Firestore cipta dokumen `admins/{UID anda}` (boleh kosong, cth. field `name: "Admin"`).
5. **Authentication → Settings → Authorized domains**: tambah domain Vercel anda (cth. `saas-vendor-sistem.vercel.app`).
6. **Vercel**: Import repo ini → Framework preset **Other** → tiada build command → Deploy.

### Keselamatan

- Config Firebase dalam `js/firebase.js` memang selamat didedahkan; perlindungan sebenar ialah `firestore.rules`.
- Disyorkan: Google Cloud Console → APIs & Services → Credentials → hadkan API key kepada domain Vercel anda (HTTP referrers).
- Pelan Vercel Hobby hanya untuk kegunaan bukan komersial; tukar ke Pro bila mula caj pelanggan.

## Jalankan secara lokal

```bash
python3 -m http.server 8080
# buka http://localhost:8080
```
(`localhost` sudah dibenarkan dalam Firebase Auth secara lalai.)
