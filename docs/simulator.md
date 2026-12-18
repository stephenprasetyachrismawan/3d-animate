# Panduan Luna Studio

## Memulai

Jalankan `npm ci` sekali setelah mengunduh proyek lalu `npm run studio`.
Buka [dashboard](http://127.0.0.1:5180/studio). Gunakan kamera Panggung untuk
melihat Luna dan Momo, Luna untuk tampilan dekat, atau Penonton untuk melihat tribun.
Jeda menghentikan waktu simulasi dan menolak perubahan sampai dilanjutkan.

## Penonton dan transaksi

1. Gunakan nama simulasi seperti Andi dengan perintah `!join`. Ulangi untuk Sinta.
   Nama terdiri dari 1 sampai 20 karakter, dimulai dengan huruf Latin, lalu
   huruf, angka atau garis bawah. Nama Tamu diikuti angka dipakai simulator.
2. Coba `halo`, `tolong menari dong`, `lompat`, `jalan`, `tidur`, `bangun`,
   `pergi ke danau`, `!go pasar` atau `!go taman`. Tunggu 300 ms antarperintah
   dari identitas yang sama. Pengurai hanya memahami pola yang didaftarkan.
3. Setiap profil mulai dengan dua apel. Kirim `beri apel ke Sinta` atau
   `!give @Sinta apple`, lalu cek `!inventory`. Penerima harus aktif.
   `!leave` menonaktifkan profil. `!join` mengaktifkan kembali tanpa menambah apel.
4. Pilih `!vote 1` untuk Pagi, `!vote 2` untuk Senja atau `!vote 3` untuk Malam.
   Suara terbaru menggantikan suara sebelumnya. Tekan Terapkan hasil.
   Hasil seri menunggu suara baru. Voting tidak menggerakkan episode.

Tambah tamu dengan tombol jumlah. Batas basis data simulasi adalah 1.000 identitas
termasuk yang sedang tidak aktif. Daftarkan identitas manual sebelum memenuhi
kapasitas. Istirahatkan tamu dan Panggil kembali hanya mengubah status tamu
buatan. Sampai 200 avatar terakhir yang aktif ditampilkan dengan tiga tingkat
detail (10, 40, 150). Jumlah per zona tetap mencakup semua peserta aktif.

## Alur dan siaran lokal

Susun 1 sampai 8 aksi lalu pilih Simpan. Mainkan berikutnya menjalankan satu
aksi. Setelah aksi terakhir, penghitung episode bertambah. Ikuti penonton
memilih aksi terbanyak dari sapaan, tarian dan lompatan terakhir pemain aktif.
Pengarah ini memakai aturan lokal. Tombol Suara membaca peristiwa terbaru
jika browser menyediakan suara bahasa Indonesia lokal. Peristiwa baru dilewati
saat suara sebelumnya masih dibaca.

Gunakan [Output OBS](http://127.0.0.1:5180/output) sebagai Browser Source
berukuran 1280 x 720 atau 1920 x 1080. Ini halaman baca untuk komputer yang
sama. Jangan mengekspos server ke internet. Tidak ada akun atau streaming
eksternal. Untuk uji lokal pilih Rekam, jalankan aksi, lalu Stop rekam.
Rekaman WebM hanya memuat gambar canvas tanpa audio. Rekaman berhenti otomatis
pada lima menit. Unduh sebelum menutup tab atau merekam ulang.

Jurnal SQLite di `.local/simulator.sqlite` menyimpan perintah simulator, termasuk
nama dan komentar. Gunakan data fiktif. Jurnal diputar ulang saat server hidup
kembali. Identitas, inventaris, pilihan kamera dan progres episode dipulihkan.
Jurnal lokal belum memiliki kebijakan penghapusan otomatis. Profil simulator
terpisah dari penyimpanan browser di ruangan Luna.

## Simulator terisolasi (`/simulator`)

Buka [Simulator](http://127.0.0.1:5180/simulator) (atau `/simulator` pada server
Vite `npm run dev`) untuk menguji skenario, replay, dan beban tanpa mengubah
jurnal SQLite milik Studio.

### Panel dan kontrol

- **Panggung & bilah kontrol**: pilih kamera, suasana langit, `Jeda`, `+1 detik`
  untuk memajukan waktu simulasi secara diskret, dan tombol `Ringan` untuk mode
  grafis hemat render. Metrik FPS dan waktu render ditampilkan terpisah dari
  waktu pemrosesan perintah.
- **Tab Pemain**: tambahkan populasi preset (1, 10, 100, 1.000), gabung/keluar
  pemain manual, picu peristiwa acak, kirim komentar atau perintah (termasuk
  profesi, inventaris, serah terima apel, tim, undangan, dan voting), serta
  periksa profil aktif.
- **Tab Dunia**:
  - **Kamar Luna (`Lihat kamar`)**: menguji perintah kamar Luna secara terpisah
    dari avatar penonton, termasuk pemindahan cangkir/air dan makanan tanpa
    duplikasi aksi.
  - **Desa dan cuaca**: memantau stok desa, rumah yang dibangun, dan efek cuaca.
  - **Keputusan penonton & Petualangan Willow**: menjalankan polling, ringkasan
    chat (jumlah pesan & akun unik per perintah, pesan bebas dikelompokkan sebagai
    `saran`), langkah cerita (stok kayu & tali, rekap bebas spoiler sebelum peti
    terbuka, serta validasi `outcome` episode), dan tombol `Uji tiga jalur cerita`
    dari titik simpan yang sama tanpa menimpa sesi aktif.
- **Tab Uji beban**: menjalankan 4 pengujian populasi (1, 10, 100, 1.000) dengan
  10.000 komentar deterministik per ukuran menggunakan seed dan kamera awal yang
  sama di Web Worker terpisah.
- **Tab Sesi**:
  - **Rekam dan putar ulang**: putar ulang sesi dengan kecepatan `1×`, `4×`,
    atau `16×`, geser slider posisi perintah, lalu pakai `Salin posisi ke sesi
    baru` untuk membuat cabang uji tanpa mengubah sesi asal.
  - **Ekspor & impor**: simpan/muat sesi lokal dengan seed tertentu, ekspor JSON
    atau hasil trace, dan impor salinan JSON. Entri rekaman yang rusak, tidak
    berurutan, atau duplikat ditolak sehingga transfer tidak diterapkan ulang.

### Batas cakupan simulator

- Tidak terhubung ke YouTube Live atau layanan chat eksternal; seluruh input
  bersifat lokal dan deterministik.
- Pengurai bahasa alami hanya mengenali pola perintah dan isyarat kamar yang
  terdaftar; tidak ada model AI generatif.
- Maksimal 200 avatar aktif dirender bersamaan di panggung 3D dengan tiga tingkat
  detail (10, 40, 150); populasi hingga 1.000 tetap dihitung pada simulasi dan
  statistik zona.
- Pengukuran p95 pada Uji beban mencatat waktu pemrosesan perintah per kelompok
  di memori (worker), terpisah dari FPS dan waktu render GPU browser.

## Verifikasi

- `npm test` menjalankan tes gerak, perilaku, transaksi, kapasitas, pemulihan,
  penolakan origin asing dan penyambungan ulang.
- `npm run soak` menyimulasikan 24 jam CPU dengan 1.000 profil, 60 langkah
  perilaku Luna per detik, 10.000 komentar awal dan 1 komentar per detik.
  Perubahan suasana terjadi setiap 30 detik simulasi. Waktu injeksi awal
  bersifat sintetis. Berkas `.local/chat-trace.json` mencatat waktu simulasi,
  pengirim, perintah dan lama pemrosesan dalam milidetik.
- `node tests/soak.mjs --realtime` menjalankan beban yang sama dengan waktu
  nyata. Jalankan satu kali saja saat pengujian lain sudah selesai. Komputer
  harus tetap menyala. Jangan menggunakan mode tidur selama pengukuran.
- Panel Uji ketahanan CPU membaca `.local/accelerated.jsonl` dan
  `.local/realtime.jsonl` setiap menit. Entri ditulis saat mulai dan setiap
  jam selesai. Periksa baris jam 8 dan 24. Angka 0/24 berarti belum ada satu
  jam penuh. Jika laporan terlambat, periksa proses dan log kesalahan.
- p95 perintah mengukur waktu pemrosesan di memori. FPS dan p95 di dekat
  panggung mengukur interval frame browser selama dua detik terakhir.
  Pengujian CPU tidak mencakup GPU, jaringan publik, OBS atau performa model AI.
