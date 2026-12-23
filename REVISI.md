# Daftar Revisi · Exquise Delivery

Setiap revisi diberi nomor **v001, v002, …**. Untuk kembali ke salah satu versi, cukup bilang ke Claude:
> "restore ke v00X"

Semua versi tersimpan permanen di GitHub (private): https://github.com/maqlw/exquise-delivery
- Versi terbaru: branch `main`
- Tiap versi: branch `versi/v001`, `versi/v002`, … (pilih di menu branch GitHub untuk melihat isinya)

Yang dikembalikan oleh restore: **tampilan web** (delivery.exquisepatisserie.space) dan **fungsi server** (WhatsApp, Lalamove, login kurir).
Yang **tidak** ikut mundur: **data** (pesanan, kurir, pengaturan, template WA) dan struktur database.
Perubahan database selalu dibuat menambah (tidak menghapus kolom), jadi versi lama tetap bisa jalan di database yang baru.

| Versi | Tanggal | Isi perubahan |
|---|---|---|
| **v089** | 23/12/2026 | Dispatch, kotak "Resi AnterAja belum nyambung": daftar cuma tampil 5 baris dulu, ada tombol "Lihat semua (N)" buat buka semuanya dan "Tampilkan 5 saja" buat nutup lagi. Jumlah di judul tetap total. |
| **v088** | 22/12/2026 | Laporan, panel "Jenis kiriman": tabel rincian voucher MAP per barang yang dibarengi (voucher saja, + cake, + hampers, + hampers dan cake, dan seterusnya) dengan jumlah pengiriman, sampai, gagal, belum selesai, dan pick up. |
| **v087** | 22/12/2026 | Laporan, panel "Jenis kiriman": baris baru "Cookies" dan "Voucher MAP" (isinya voucher saja), tadinya masuk "Lainnya", dan keterangan total pengiriman yang membawa voucher MAP, termasuk yang ikut barang lain. |
| **v086** | 22/12/2026 | Laporan: panel "Jenis kiriman" (Hampers, Cake, Hampers + cake, Invoice, Lainnya) dengan jumlah pengiriman, sampai, gagal, belum selesai, dan pick up. Mengikuti filter tanggal yang ada; ditambah pilihan cepat "Tahun ini". Data laporan sekarang diambil bertahap per 1000 baris supaya rentang bulanan/tahunan tidak terpotong, dan grafik per hari jadi per bulan kalau rentangnya lebih dari 62 hari kirim. |
| **v085** | 21/12/2026 | Link invoice (/invoice/…) yang dibagikan di WhatsApp sekarang punya kartu preview sendiri: logo & nama Kreasi Digital Nusantara, nomor invoice, nominal, dan status (Lunas / Belum dibayar), bukan "Lacak pesanan · Exquise Patisserie". Hanya lacak.php & .htaccess. |
| **v084** | 21/12/2026 | Lalamove: kalau Order ID gagal disambungkan, pesan error sekarang menampilkan alasan asli dari Lalamove (mis. order tidak ada di akun yang tersambung / dipesan dari akun Lalamove lain / nomor salah), bukan pesan umum. Pesan pemberitahuan yang panjang tampil lebih lama (maks 12 detik). |
| **v083** | 20/12/2026 | WhatsApp: saklar "Pesanan grup" (bawaan ON) di Pengaturan > "Kirim WhatsApp otomatis" > "Jenis notifikasi". Mengatur 2 WA grup ke pengirim ("kiriman mulai diantar" dan "semua kiriman selesai"), terpisah dari saklar berangkat/sampai. OFF: pengirim pesanan grup hanya dapat WA gagal; tidak kembali ke WA per pesanan. |
| **v082** | 20/12/2026 | WhatsApp: saklar per jenis notifikasi. Pengaturan > "Kirim WhatsApp otomatis" > "Jenis notifikasi": Pesanan berangkat (bawaan ON), Pesanan sampai (bawaan OFF), Pesanan gagal (bawaan ON). Berlaku untuk semua jasa kirim, di atas saklar per jasa kirim (v081). Pesanan grup: WA "kiriman mulai diantar" ikut saklar berangkat, WA "semua kiriman selesai" ikut saklar sampai. |
| **v081** | 20/12/2026 | WhatsApp: saklar kirim WA sekarang per jasa kirim. Pengaturan > "Kirim WhatsApp otomatis" punya saklar utama (matikan semua WA) dan, untuk tiap jasa kirim (Kurir internal, Lalamove, GoSend, Grab, Borzo, NCS, ANTER AJA, dan jasa baru yang ditambah nanti), dua saklar: WA ke pengirim (bawaan ON) dan WA ke penerima (bawaan OFF). Tambahan "Jam tenang": WA yang terpicu di luar 08.00-20.00 WIB ditahan dan dikirim mulai 08.00, tetap berjeda. Saklar lama pengirim/penerima (v077) diganti ini. |
| **v080** | 20/12/2026 | AnterAja: kalau resi AnterAja masuk untuk pesanan yang sudah terlanjur di-dispatch ke kurir internal, pesanan itu otomatis ditarik dari rute kurir (hilang dari HP kurir) dan pindah ke ANTER AJA. Tidak disentuh: pesanan di rute yang sudah ditandai sampai/gagal oleh kurir, dan pesanan yang sudah dipesankan Lalamove. Hanya database. |
| **v079** | 20/12/2026 | AnterAja: pesanan yang sudah dapat resi AnterAja otomatis berlabel **ANTER AJA** (Excel harian tetap di-upload seperti biasa, tidak perlu file/tombol khusus AnterAja). Tahan upload ulang Excel. Tidak mengubah pesanan yang sudah dipesankan Lalamove atau sudah masuk rute kurir. 266 pesanan 16–20/12 yang terlanjur berlabel Kurir internal/Lalamove dibetulkan (status tetap, tanpa WA). Hanya database, tampilan tidak berubah. |
| **v078** | 18/12/2026 | AnterAja Production aktif. Resi dari AnterAja yang kode pesanannya belum ada di sistem tidak lagi hilang: otomatis tersambung begitu pesanannya di-upload (dicek tiap 10 menit & saat Dispatch dibuka, foto penerima ikut, WA tetap aturan 12 jam). Dispatch menampilkan kotak "Resi AnterAja belum nyambung" (salin resi / sembunyikan / cocokkan ulang). |
| **v077** | 18/12/2026 | Pengaturan: saklar baru "Kirim WhatsApp otomatis" (WA ke pengirim & WA ke penerima, default ON). Kalau OFF, peran itu tidak dikirimi WA apa pun (kurir, Lalamove, AnterAja). Setiap kategori Pengaturan sekarang bisa dibuka/tutup (tertutup dulu, posisi diingat di browser). |
| **v076** | 18/12/2026 | AnterAja: foto bukti terima (POD) dari webhook diunduh ke penyimpanan kita dan tampil sebagai "Foto penerima" di halaman lacak (link POD AnterAja hangus 7 hari). Berlaku juga untuk pesanan yang sudah ditandai Sampai manual, tanpa WA. Isi setiap webhook dicatat di tabel `anteraja_hooks`. |
| **v075** | 17/12/2026 | Tempel resi AnterAja massal lebih longgar: urutan kode GD dan resi bebas, boleh dipisah `|`, dan boleh menempel link dashboard AnterAja (resinya diambil dari link). Contoh `11004830983115 | GD202612140069`. |
| **v074** | 17/12/2026 | AnterAja: kalau admin menempel link dashboard AnterAja (`bisnis.anteraja.id/order-details/<resi>`) di kolom link tracking, nomor resinya ikut dipasang otomatis, jadi statusnya bisa ikut diperbarui sistem. Sebelumnya hanya linknya yang tersimpan dan status tetap manual. |
| **v073** | 17/12/2026 | AnterAja: resi menempel otomatis. Kalau tim AnterAja mengisi booking ID `EXQU-<kode GD>` (mis. `EXQU-GD202612160005`), webhook pertama untuk resi itu langsung memasangkannya ke pesanan GD tersebut, tanpa tempel manual. Hanya untuk pesanan yang belum punya resi; kalau kode tidak ketemu, admin tetap bisa tempel manual. |
| **v072** | 17/12/2026 | Webhook AnterAja pakai domain sendiri: `https://delivery.exquiseasia.group/anteraja/webhook` (file `anteraja-hook.php` di Hostinger meneruskan kiriman + kunci `x-api-key` ke fungsi server `anteraja`). Alamat Supabase lama tetap jalan. |
| **v071** | 16/12/2026 | AnterAja webhook: AnterAja bisa mengirim kabar status langsung ke sistem (`…/functions/v1/anteraja?hook=1`, kunci statis di header `x-api-key`, disimpan di `app_secrets.anteraja_hook_key`). Status jadi berubah seketika; pengecekan tiap 10 menit tetap jalan sebagai cadangan. Tes SIT: resi tes berubah jadi Sampai dengan nama penerima terisi. |
| **v070** | 16/12/2026 | AnterAja: kalau alamat API Production belum diaktifkan AnterAja (balasan 404 kosong), pesan di layar sekarang jelas ("Alamat API AnterAja belum aktif… resi tetap tersimpan") dan bukan lagi "AnterAja 404". Hanya fungsi server `anteraja`. |
| **v069** | 16/12/2026 | AnterAja tahap 1 (tempel resi): di Susun rute, pesanan AnterAja punya kolom **nomor resi** (Hubungkan / Cek status / Lepas) dan ada **Tempel resi AnterAja massal** (satu baris = kode pesanan + resi). Sistem mengecek AnterAja tiap 10 menit: paket dijemput → Dalam perjalanan, diterima → Sampai + nama & hubungan penerima, diretur → Gagal kirim. WhatsApp hanya untuk kejadian yang masih baru (< 12 jam). Resi tampil di Lacak. Server: fungsi `anteraja`, kolom `orders.ext_awb/ext_code/ext_msg`, secret `ANTERAJA_SECRET`. AnterAja tidak mengirim foto bukti. |
| **v068** | 16/12/2026 | Catatan studi API AnterAja (`docs/ANTERAJA.md`): endpoint, isi order, arti kode status, webhook, coverage, dan rencana integrasi 2 tahap. Koneksi ke server uji (SIT) sudah dites. Belum ada perubahan di aplikasi. |
| **v067** | 10/12/2026 | Perbaikan "duplicate key … route_stops_order_id_key" saat Kirim alamat tambahan: pesanan gagal yang tanggalnya diganti lewat **Edit** masih nyangkut di rute tanggal lama. Sekarang ganti tanggal lewat Edit otomatis melepas pesanan dari rute lama (pesanan gagal dicatat seperti Jadwalkan ulang), dan sebelum mengirim rute sistem memberi tahu pesanan mana yang masih ada di rute lain. Data GD202611280207 (Sutanto) sudah dirapikan. |
| **v066** | 10/12/2026 | Menu **Update → "Selesai langsung · tanpa WhatsApp"**: admin upload foto + nama penerima, pesanan langsung Sampai tanpa perlu Kirim dulu (untuk kurir yang lupa menandai atau sudah jalan sebelum di-dispatch). Link lacak ikut ter-update, tidak ada WhatsApp ke pemesan/penerima. Untuk pesanan yang sudah Sampai pilihannya jadi **"Ganti foto & penerima"**. |
| **v065** | 09/12/2026 | **Banyak nomor WhatsApp (bebas ditambah, maks. 30).** Pengaturan → WhatsApp Gateway → Nomor lain (antrean): tambah/hapus nomor, tombol **Pakai sekarang** per nomor, pilihan **Ganti nomor otomatis** (mati / tiap 1, 2, 3, 5, 7 hari), dan centang pindah otomatis kalau nomor aktif terputus. Nomor yang terputus dilewati; nomor yang terlewati pindah ke belakang antrean. |
| **v064** | 09/12/2026 | WhatsApp Gateway: tombol **⇄ Tukar** untuk langsung memakai nomor cadangan sebagai nomor utama (nomor lama jadi cadangan), dan centang **Pindah otomatis** (ON/OFF) kalau nomor utama terputus. Catatan "nomer ini hanya untuk informasi pengiriman" ditambahkan juga ke template grup mulai, grup selesai, dan gagal kirim. |
| **v063** | 08/12/2026 | **Nomor WhatsApp cadangan.** Di Pengaturan → WhatsApp Gateway bisa diisi token perangkat kedua. Kalau nomor utama terputus/diblokir dan cadangannya tersambung, sistem otomatis pindah ke cadangan (nomor lama jadi cadangan). |
| **v062** | 08/12/2026 | Tombol konfirmasi beranimasi mobil box (diadaptasi dari Depot, Code and Chill) di: konfirmasi upload Excel (sekarang ada jendela ringkasan dulu sebelum disimpan: file, sheet, tanggal, jumlah pesanan & driver), Tambah manual, dan Kirim rute ke kurir. |
| **v061** | 08/12/2026 | **WhatsApp tidak dikirim sekaligus.** Pesan pertama langsung, pesan berikutnya antre dengan jeda (default 30 detik + acak sampai 50%) lewat jadwal Fonnte, supaya nomor tidak diblokir. Jeda bisa diatur di Pengaturan → Jeda antar WhatsApp. Jendela hasil WhatsApp menampilkan perkiraan jam terkirim. |
| **v060** | 07/12/2026 | Data pengiriman: pencarian (min. 3 huruf) mencari di **semua tanggal**, termasuk alamat. Saringan baru **"Belum selesai · semua tanggal"**: kiriman pihak ketiga (AnterAja, NCS, Borzo, dll.) yang tidak terhubung ke Lalamove dan belum sampai. Admin bisa klik **Sampai** per baris (isi penerima/foto, WhatsApp terkirim) atau centang banyak lalu **Tandai sampai** sekaligus (tanpa WhatsApp). |
| **v059** | 02/12/2026 | Alasan gagal kirim ditambah: **Kue rusak** dan **Salah alamat / alamat tidak lengkap**. Bisa diberi keterangan; "Lainnya" wajib diisi keterangannya. Admin sekarang punya tombol **Gagal kirim** di menu Update (mis. untuk Lalamove / pihak ketiga yang gagal): WhatsApp ke pemesan, lalu bisa dijadwalkan ulang. |
| **v058** | 01/12/2026 | **Riwayat kirim gagal & biaya kirim ulang.** Setiap "Jadwalkan ulang" mencatat percobaan yang gagal (tanggal, kurir/jasa kirim, alasan, alamat lama, Order ID Lalamove) dan biayanya (isi di form; otomatis dari ongkir Lalamove bila ada). Terlihat di detail pesanan (menu Lacak) beserta totalnya, dan di Laporan ada kotak "Kirim ulang · biaya" per periode. |
| **v057** | 01/12/2026 | Fitur **Jadwalkan ulang** untuk pesanan gagal (ditolak, salah alamat, kue rusak): Update → "3 · Jadwalkan ulang", pilih tanggal kirim baru dan ganti alamat bila perlu. Pesanan kembali ke daftar kirim di tanggal itu, link lacak customer tetap sama, alasan gagal & tanggal lama dicatat di pesanan, perubahan alamat masuk riwayat alamat. Order Lalamove/pihak ketiga lama dilepas supaya bisa dipesan ulang. |
| **v056** | 01/12/2026 | Kolom driver Excel berisi nama jasa kirim pihak ketiga yang ada di Pengaturan (mis. "ANTERAJA" untuk "ANTER AJA") sekarang langsung masuk ke jasa kirim itu, tidak lagi dibilang "bukan nama kurir". Penulisan dengan/tanpa spasi atau tanda dianggap sama. 82 alamat ANTERAJA tanggal 03/12 yang terlanjur ter-upload sudah dipindah ke AnterAja. |
| **v055** | 01/12/2026 | Perbaikan: WhatsApp otomatis untuk pesanan **Lalamove** (status diambil/sampai dari Lalamove) tidak terkirim sejak ±26/11 karena fungsi WA menolak panggilan dari server. Sekarang panggilan server dibaca langsung. WA dari kurir internal tidak terdampak. |
| **v054** | 01/12/2026 | Link pantau internal (tanpa login) juga bisa mencari di **semua tanggal**, sama seperti menu Lacak admin. No HP tetap disamarkan. Klik hasil dari tanggal lain otomatis pindah ke tanggal itu. |
| **v053** | 01/12/2026 | Menu Lacak: pencarian (minimal 3 huruf) sekarang mencari di **semua tanggal**, bukan hanya tanggal yang sedang dipilih. Tanggal kirim tampil di bawah kode pesanan. Klik hasil dari tanggal lain otomatis pindah ke tanggal itu supaya rute dan posisi kurirnya ikut tampil. |
| **v052** | 30/11/2026 | Foto bukti saat sampai kembali jadi **1 foto: foto penerima** (kamera atau galeri), wajib untuk kurir. Foto "sebelum diserahkan" dari pesanan lama tetap bisa dilihat. |
| **v051** | 29/11/2026 | Cek pengiriman tanpa login sekarang pakai **nama pemesan + nama penerima** (dulu No HP + nama; sebagian besar pesanan tidak punya No HP pemesan). Cukup satu kata dari tiap nama. Dibatasi 10 pencarian per 15 menit per jaringan. Halaman depan `track.exquiseasia.group` langsung ke cek pengiriman. |
| **v050** | 29/11/2026 | **Domain baru.** Aplikasi (admin & kurir) di `delivery.exquiseasia.group`; link yang dibagikan (lacak customer, grup, pantau internal) di `track.exquiseasia.group`, yang hanya menampilkan halaman publik (tanpa login). Link WA ke customer dan link invoice ikut pindah. Link pantau internal jadi pendek: `/p/<10 karakter>` (dulu `/pantau/<32 karakter>`), berlaku setelah klik "Buat link baru". Domain lama tetap jalan, link lama tetap bisa dibuka. |
| **v049** | 26/11/2026 | Kolom driver Excel berisi nama wilayah (mis. "SERPONG") tidak lagi dibilang "tidak ada di menu Kurir": pesannya jadi "bukan nama kurir, pilih driver yang bisa ke sana". Alamatnya tetap masuk "Belum ada kurir" untuk dipilihkan admin. |
| **v048** | 25/11/2026 | No HP dari Excel dirapikan ke format 628… untuk Fonnte (spasi, "-", kurung, "+62", tanpa 0 di depan). Nomor luar negeri yang ditulis dengan "+" (mis. +1 613…) tetap pakai kode negaranya. Telepon rumah/kantor (021…) tetap disimpan untuk ditelepon tapi tidak dikirimi WA, dan muncul keterangan di pesanan. No HP pemesan (NO PENGIRIM) yang salah tulis diberi peringatan. |
| **v047** | 25/11/2026 | Excel Matrix: kolom **NO PENGIRIM** (juga "NO HP/TELP/WA PENGIRIM") dibaca sebagai No HP pemesan, terpisah dari NO PENGIRIMAN (nomor pesanan). Kolom driver tetap terbaca walau ada kolom baru disisipkan setelah WORDING. |
| **v046** | 25/11/2026 | Upload Matrix: kolom nomor pesanan juga dikenali dari ISINYA (kode GD2026…), apa pun judulnya — "NO PENGIRIMAN", "NO GD", atau salah tulis "NO PENGIRIM" tetap terbaca. Diuji ulang dengan file asli 19, 24, 25/11. |
| **v045** | 25/11/2026 | Upload Matrix: kolom nomor pesanan berjudul "NO GD" / "GD" / "KODE GD" juga dikenali (25/11 Sheet1 memakai "NO GD" sehingga yang terbaca sheet Report dan 22 pesanan Sheet1 tidak masuk). |
| **v044** | 24/11/2026 | Catatan & rencana integrasi Borzo Business API 1.8 (docs/BORZO.md): metode, isi order, status, callback ber-signature, langkah implementasi meniru Lalamove, dan yang perlu disiapkan (akun test, token, callback secret). Belum ada perubahan aplikasi. |
| **v043** | 24/11/2026 | Lacak pesanan: daftar 65% : detail 35%, tabel muat tanpa geser (kolom tombol "Lihat" dihapus, klik/Enter pada baris membuka detail). Dispatch → Pihak ketiga: tab saring per penyedia (Semua, Lalamove, GoSend, Grab, Borzo, dan penyedia baru dari Pengaturan) dengan jumlahnya; tetap 10 per halaman. |
| **v042** | 24/11/2026 | **Riwayat upload 7 hari** di Data pengiriman: waktu, siapa yang upload (diisi otomatis dari akun), nama file & sheet di dalamnya, sheet yang dibaca (Matrix / bukan), jumlah pesanan & yang dapat driver; "Lihat isi" membuka isi file per sheet + unduh. Riwayat & file terhapus otomatis setelah 7 hari (tiap 02.17 WIB). Peringatan file tanpa Sheet1 Matrix menyebut kemungkinan salah pilih file export ESB. |
| **v041** | 24/11/2026 | Upload Excel Matrix lebih tahan: judul kolom boleh bervariasi ("NAMA PENERIMA", "ALAMAT PENGIRIMAN"), salah ketik batch dikenali ("BACH 2"), label outlet "DEPOK" masuk outlet Depok (dan ke kurirnya kalau hanya 1). Kalau Sheet Matrix tidak ketemu, muncul konfirmasi sebelum menyimpan (tidak lagi diam-diam membaca sheet Report). Hasil upload menampilkan jumlah alamat yang langsung dapat driver. Penyebab 24/11: sheet "Report" terbaca, bukan Sheet1. |
| **v040** | 23/11/2026 | Perbaikan Lalamove 1 driver banyak alamat: detail order Lalamove tidak memberi ID per alamat, sehingga semua pesanan di order itu memakai foto alamat terakhir (mis. Echa & Ibu Najma). Sekarang alamat ditandai urutannya (#1, #2, …) saat hubungkan Order ID maupun pesan gabungan dari Dispatch. 3 order (6 pesanan) yang tertukar sudah diperbaiki: foto masing-masing diambil ulang dan ongkir dibagi rata; tanpa WA ulang. |
| **v039** | 23/11/2026 | Halaman login baru: 20 foto produk Exquise beranimasi (berserakan → berbaris → melingkari form login; laptop berputar pelan & ikut gerak mouse, HP berbentuk kipas di atas form; kartu membalik saat disorot). Gaya diambil dari "scroll morph hero" 21st.dev, dibuat dengan CSS tanpa library baru; tema & font tetap sama. Menghormati pengaturan "kurangi animasi". |
| **v038** | 23/11/2026 | Foto bukti saat Sampai jadi 2: **sebelum diserahkan** dan **sesudah diterima** (wajib untuk kurir; admin boleh tanpa foto untuk pihak ketiga). Tiap foto bisa dari **Kamera** atau **Galeri**, jadi kurir bisa memotret dulu saat sinyal jelek lalu upload nanti. Kedua foto tampil di halaman lacak customer, Lacak admin, dan pantau internal; arsip Google Drive (>30 hari) ikut memindahkan foto "sebelum" (nama file berakhiran _sebelum). |
| **v037** | 22/11/2026 | Bogor tidak lagi dianggap "di luar area kurir": alamat Bogor tetap kurir internal (tidak otomatis jadi Lalamove) dan dapat titik peta dari kelurahannya (mis. Tegallega–Bogor Tengah, Mulyaharja, Bantarjati, Rawapanjang). Kota jauh (Bandung, Surabaya, dst.) tetap disarankan Lalamove. |
| **v036** | 19/11/2026 | Menu samping bisa dilipat jadi ikon saja (tombol ‹ di atas menu, laptop; diingat per browser) supaya Data pengiriman/Dispatch/Lacak lebih lega. **Link pantau internal** tanpa login (/pantau/…): dibuat/diganti/dimatikan di Pengaturan oleh pemilik/admin, isinya halaman Lacak hanya-lihat per tanggal, diperbarui tiap 1 menit, No HP pelanggan disamarkan. |
| **v035** | 19/11/2026 | Pesanan Lalamove di Dispatch cukup 1 kolom: tempel **Order ID** → link tracking diambil sendiri dari Lalamove, status/foto/WA otomatis (tidak perlu tempel link lagi). Link share tetap bisa disimpan, tapi statusnya manual. Dicek: Lalamove tidak mengirim kabar untuk order dari aplikasi, jadi Order ID tidak bisa ditebak dari link share. |
| **v034** | 19/11/2026 | Lalamove dari aplikasi: di Dispatch ada kotak "Tempel Order ID". Setelah dihubungkan, status, driver, foto bukti & WA otomatis seperti pesanan dari tombol Dispatch (order berisi beberapa alamat: dicocokkan lewat No HP penerima atau admin pilih alamatnya). Pesanan yang sudah ditandai Sampai manual ikut dapat foto bukti tanpa WA ulang. Pengecekan otomatis tiap 3 menit sebagai cadangan kabar dari Lalamove. |
| **v033** | 19/11/2026 | Fungsi Lalamove: cek baca-saja Order ID (untuk memastikan order dari aplikasi Lalamove bisa dibaca API). Hasil: 2 order dari aplikasi terbaca → API terhubung ke akun Lalamove yang sama. |
| **v032** | 19/11/2026 | Dispatch: daftar Pihak ketiga ditampilkan per 10 (tombol Sebelumnya/Berikutnya), yang belum selesai di atas, judul menampilkan jumlah yang belum selesai. Data pengiriman sebelum 19/11 dihapus untuk uji coba penuh. |
| **v031** | 19/11/2026 | Saklar **Pembagian otomatis** di Pengaturan (default OFF). OFF: kurir & urutan alamat mengikuti Excel; alamat tanpa nama driver masuk kotak "Belum ada kurir" di Dispatch (tidak dibagi otomatis, tidak ikut dikirim sampai dipilih kurirnya). ON: perilaku lama (dibagi per arah & jarak). Ganti tanggal tidak lagi sempat menampilkan data tanggal sebelumnya. |
| **v030** | 19/11/2026 | Upload Excel Matrix: kolom di sebelah WORDING (nama driver yang di-merge per kelompok) sekarang dibaca. Nama driver → alamat langsung masuk ke kurir itu di Dispatch (nama mirip ikut cocok, mis. IRFAN = IRPAN); "BATCH 2" → batch 2; "PICK UP OUTLET / LALAMOVE" → pick up kalau alamatnya pickup, selain itu Lalamove. Nama driver yang tidak ada di menu Kurir diberi peringatan. |
| **v029** | 19/11/2026 | Ganti batch/outlet/tanggal di Data Pengiriman sekarang ikut memindahkan pesanan di Dispatch: pesanan yang belum dibawa kurir keluar dari rute lama dan muncul di batch baru; pilihan batch di form menang atas pindahan lama di Dispatch. Batch dikunci setelah pesanan dibawa kurir. Kurir tes AZIS (0877-9000-6465) & DELIVERY dihapus; alamat AZIS tes dipindah ke AZIS asli. |
| **v028** | 19/11/2026 | Dispatch: kurir berjejer ke samping (tombol ‹ ›, bisa diciutkan per kurir / semua, daftar digulir di dalam kolom); pencarian penerima/kode/alamat/No HP/item (tekan "/"), loncat ke batch/outlet lain bila hasil ada di sana; peta pindah ke bawah. |
| **v027** | 18/11/2026 | Form Sampai: pilih dulu siapa yang menerima; kalau bukan penerima langsung, nama yang menerima wajib diisi (tidak lagi otomatis nama di pesanan). WA "sudah diterima oleh" menyebut hubungannya, mis. "Aldi (Satpam / resepsionis)". |
| **v026** | 18/11/2026 | Kurir berhalangan: pindahkan alamat (satu-satu atau semua sisa) ke kurir lain setelah rute dikirim. Perbaikan: pesanan yang diganti ke pihak ketiga otomatis keluar dari rute kurir. HP kurir memperbarui rute tiap 30 detik. |
| **v025** | 18/11/2026 | Pengaturan → Jasa kirim pihak ketiga: tambah / ubah nama / hapus jasa kirim (Borzo sudah ditambahkan), ikut terbaca dari kolom kiriman Excel; database tidak lagi membatasi 5 jasa kirim. |
| **v024** | 18/11/2026 | Lalamove: opsi tambahan per kendaraan (tas thermal, pulang pergi, waktu tunggu, antar sampai pintu, tol dalam kota) ikut ongkir; catatan untuk driver (mis. lewat pintu belakang); tip prioritas saat masih mencari driver. Data uji dibersihkan untuk live. |
| **v023** | 18/11/2026 | Akun staf di Pengaturan → Akun: 3 level (Pemilik / Admin / CS lihat saja), tambah akun dengan password sementara (wajib ganti saat login pertama), ubah level, reset password, nonaktifkan. Token WhatsApp hanya Pemilik. Batasan dikunci di database. |
| **v022** | 18/11/2026 | Tombol "Cari di Google Maps" di bawah kolom alamat (gratis, salin link lalu tempel jadi titik tepat); Lalamove: LALAMOVE_ENV tidak peka huruf besar, peringatan jelas bila key sandbox/production tidak cocok dengan mode. |
| **v021** | 18/11/2026 | Halaman lacak customer pakai peta jalan OpenStreetMap (gratis): titik tujuan + posisi kurir saat diantar, keterangan untuk kiriman Lalamove/pihak ketiga. |
| **v020** | 17/11/2026 | Peta jalan sungguhan (OpenStreetMap): titik tujuan bisa digeser / ditempel link Google Maps di form pesanan; cek titik di kotak Lalamove; Lalamove 1 driver banyak alamat (urutan searah dari Lalamove, total ongkir, jarak, perkiraan waktu, peta urutan). |
| **v019** | 17/11/2026 | Halaman /cek tanpa login: pemesan isi No HP + nama → kiriman 30 hari terakhir per tanggal (salah 5x dikunci 15 menit). Daftar penerima grup bisa dibuka di tempat (status, perkiraan tiba, foto) tanpa pindah halaman. |
| **v018** | 17/11/2026 | Link lacak lebih pendek: /l/ + 8 karakter (tanpa huruf mirip). Link lama /lacak/… tetap bisa dibuka. |
| **v017** | 17/11/2026 | Link DOKU per paket top up (otomatis jadi tombol Bayar di invoice & form top up admin); kotak cek link DOKU di /penyedia (domain, format, link dobel, pengingat nominal); login penyedia pakai akun admin fahmi@exquiseindonesia.com. |
| **v016** | 17/11/2026 | Foto bukti dikompres maks 150 KB; foto > 30 hari otomatis dipindah ke Google Drive (folder tahun/bulan/hari) tiap pagi jam 08.00-09.55 WIB; link lacak lama menampilkan "foto sudah diarsipkan". |
| **v015** | 14/11/2026 | Tagihan langganan: panel penyedia (/penyedia), invoice online + unduh PDF dengan cap LUNAS, menu Tagihan admin, masa tenggang & kunci layanan saat nonaktif, kirim invoice via WA/email (bisa dinyalakan/dimatikan). Top up WhatsApp sekarang lewat invoice. |
| **v014** | 14/11/2026 | Form top up sendiri (paket & harga sendiri, bukti transfer, notifikasi WA ke penyedia jasa); nama penyedia disembunyikan jadi "WhatsApp Gateway". |
| **v013** | 14/11/2026 | Fonnte: ganti token dari Pengaturan, sisa kuota & kedaluwarsa + Top up di Dashboard, sambung ulang via QR/kode, peringatan otomatis. |
| **v012** | 13/11/2026 | No HP disamarkan (081xxx1234) di link publik; browser selalu ambil versi website terbaru. |
| **v011** | 13/11/2026 | Pesanan grup: 1 pemesan banyak penerima cukup 2 WhatsApp (awal & akhir) + 1 link pantau semua penerima. |
| **v010** | 13/11/2026 | Saklar cek GPS kembali ke outlet; kotak cari & filter tanggal baru; menu HP melayang di bawah ala Dynamic Island. |
| **v009** | 13/11/2026 | Radius kembali ke outlet 500 m; transisi liquid glass di semua menu, tab & filter admin; tombol mata di login. |
| **v008** | 13/11/2026 | Kurir wajib kembali ke outlet (cek GPS) atau minta izin pulang ke admin; tombol Kirim lebih jelas; transisi liquid glass antar batch. |
| **v007** | 13/11/2026 | Tampilan HP admin: tombol Keluar di header, menu ikon saja (nama muncul di menu yang dibuka). |
| **v006** | 13/11/2026 | Perbaikan bug: pesanan tambahan di batch yang sudah dikirim sekarang bisa di-dispatch. |
| **v005** | 13/11/2026 | Audit keamanan: tidak ada rahasia di website; data lokasi outlet ditutup dari akun asing. |
| **v004** | 13/11/2026 | Logo resmi Exquise (dengan croissant) di kartu preview & seluruh website, ikon tab croissant. |
| **v003** | 13/11/2026 | Kartu preview pakai logo Exquise (navy) di background krem + aksen terakota. |
| **v002** | 13/11/2026 | Kartu preview WhatsApp untuk link lacak (gambar Exquise + nama penerima & produk). |
| **v001** | 13/11/2026 | Titik awal riwayat versi. Berisi semua fitur sampai hari ini (rincian di bawah). |

## v014 · 14/11/2026 · top up versi sendiri
- Tombol **Top up** di Dashboard membuka form 3 langkah: **pilih paket** (nama, keterangan, harga diatur di Pengaturan) → **bayar** (instruksi rekening/QRIS dari Pengaturan + unggah foto bukti transfer, dikompres otomatis) → **diproses**.
- Setiap pengajuan baru & bukti transfer masuk dikabarkan lewat WhatsApp ke **No HP penyedia jasa** (diatur di Pengaturan → Top up WhatsApp), lengkap dengan link foto bukti.
- **Pengaturan → Top up WhatsApp:** atur paket & harga, instruksi pembayaran, No HP notifikasi, dan **riwayat top up** dengan tombol Tandai selesai / Batalkan.
- Kartu Dashboard menampilkan pengajuan yang masih menunggu pembayaran / sedang diproses (bisa diklik untuk melanjutkan).
- Semua tulisan & link penyedia di tampilan admin diganti netral: **"WhatsApp Gateway"**; fungsi server berganti nama jadi `wa-gateway`.

## v013 · 14/11/2026 · WhatsApp (Fonnte) di aplikasi
- **Dashboard:** kartu WhatsApp berisi status terhubung, **sisa kuota**, **tanggal kedaluwarsa** (+ "x hari lagi"), tombol **Top up** (form langkah-langkah + tombol ke halaman pembayaran Fonnte) dan **Cek ulang**.
- **Pengaturan → WhatsApp (Fonnte):** status, nomor terhubung (tersamar), ujung token yang dipakai; **ganti token** (dites ke Fonnte dulu, token lama tetap dipakai kalau ditolak; token tidak bisa dibaca lagi setelah disimpan); **sambung ulang** via **Scan QR** atau **Pakai kode**; batas **peringatan kuota** (default 100).
- **Peringatan otomatis** di atas semua halaman admin: WhatsApp terputus, kuota di bawah batas, atau paket kedaluwarsa ≤ 3 hari.
- Top up tidak memotong saldo dari aplikasi; pembayaran tetap di Fonnte.

## v012 · 13/11/2026 · privasi No HP & cache
- Halaman publik (link lacak & link grup) menampilkan No HP pengirim/penerima **tersamar**, mis. `087xxx6465`. Penyamaran dilakukan di server, nomor lengkap tidak pernah dikirim ke halaman publik. Admin & kurir tetap melihat nomor lengkap.
- Hosting sekarang memberi tahu browser untuk selalu mengambil halaman terbaru (index/lacak), jadi setelah update tidak ada lagi yang tertahan di versi lama (penyebab link grup sempat minta login).

## v011 · 13/11/2026 · pesanan grup
- Pemesan (No HP sama) dengan **≥ 3 penerima** di tanggal kirim yang sama otomatis jadi **pesanan grup** (angka bisa diubah di Pengaturan → Pesanan grup).
- WhatsApp ke pemesan grup cuma **2x**: "grup mulai" saat kiriman pertama berangkat & "grup selesai" saat semua sampai/gagal (berisi jumlah sampai & gagal). **Gagal kirim tetap langsung dikabarkan.** Penerima tetap dapat WhatsApp masing-masing. Berlaku juga untuk kiriman Lalamove.
- Link grup **/g/…**: progres, jumlah per status, daftar semua penerima (cari nama/alamat), tiap baris bisa diklik ke halaman lacak penerima. Kartu preview WhatsApp: "N kiriman dari {pemesan}".
- Template baru di Pengaturan: **Grup mulai** & **Grup selesai** dengan kata otomatis {jumlah}, {sampai}, {gagal}, {link}.
- Admin: detail Lacak pesanan menampilkan **link grup** (bisa disalin) kalau pemesannya pesanan grup.
- Kalau WhatsApp grup gagal terkirim (Fonnte gangguan), tandanya dibatalkan supaya dicoba lagi di kejadian berikutnya.

## v010 · 13/11/2026 · saklar GPS, kotak cari, filter tanggal, menu melayang
- **Pengaturan → Cek GPS saat kurir kembali ke outlet** (saklar ON/OFF, default ON). OFF: tombol "Saya sudah kembali di outlet" langsung diterima tanpa cek jarak (untuk HP dengan GPS kurang akurat). Hanya berlaku untuk langkah kembali ke outlet.
- **Kotak cari baru** (Data pengiriman & Lacak pesanan): ikon kaca pembesar, sorotan hijau saat diketik, jumlah hasil, tombol hapus.
- **Filter tanggal Laporan** jadi kartu "Dari → Sampai" bergaya kaca.
- **HP admin:** menu (Dashboard, Pengiriman, Dispatch, …) melayang di bawah layar ala Dynamic Island, pil kaca di menu aktif; logo, lokasi asal & Keluar tetap di atas.

## v009 · 13/11/2026 · radius 500 m, liquid glass di admin, mata password
- "Saya sudah kembali di outlet" diterima kalau GPS kurir **maks. 500 m** dari titik outlet (sebelumnya 1 km).
- Pil kaca meluncur & memantul otomatis di **semua** grup tombol: menu samping (laptop & HP), tab Batch, pilihan lokasi asal, filter Data pengiriman, rentang & tingkat Laporan, pilihan Admin/Kurir di login (`src/lib/glass.js`).
- Pindah halaman admin, pindah batch/lokasi di Dispatch, dan ganti Admin/Kurir di login: isi masuk meluncur + memudar sesuai arah.
- Login: tombol **mata** untuk menampilkan/menyembunyikan password (admin) dan PIN (kurir).

## v008 · 13/11/2026 · kembali ke outlet & izin pulang
- **Rute kurir internal baru selesai setelah kembali ke outlet.** Setelah alamat terakhir, HP kurir menampilkan kartu "Kembali ke CK/Depok": tombol **"Saya sudah kembali di …"** mengecek GPS (harus ≤ 1 km dari titik outlet). GPS tetap terkirim selama perjalanan balik, jadi leader bisa memantau.
- **Langsung pulang perlu izin admin:** kurir tekan "Langsung pulang (perlu izin admin)" + alasan opsional. Di semua halaman admin muncul panel "Minta izin langsung pulang" dengan tombol **Setujui** (rute selesai) / **Tolak, kembali ke outlet** (kurir wajib kembali). HP kurir cek keputusan otomatis tiap 20 detik.
- Status kurir di Dispatch & Dashboard: Menuju outlet / Minta izin pulang / Sudah kembali / Pulang (disetujui).
- Tombol **Kirim · kabari pemesan & penerima** jadi hijau terang (sebelumnya menyatu dengan kartu gelap).
- Pilihan batch di HP kurir bergaya **liquid glass**: pil kaca meluncur & memantul, isi rute masuk meluncur + memudar sesuai arah.

## v007 · 13/11/2026 · header HP admin
- Tombol **Keluar** sekarang ada di kanan atas header saat dibuka di HP (sebelumnya tersembunyi).
- Menu di HP tampil sebagai ikon saja; nama menu muncul hanya di menu yang sedang dibuka. Di laptop tetap ikon + nama seperti biasa.

## v006 · 13/11/2026 · bug tambahan batch
- **Bug:** setelah rute satu batch dikirim ke kurir, pesanan baru yang masuk ke batch itu terhitung tapi tidak muncul di rute dan tidak ada tombol kirimnya. Pesanan tanpa jam request juga bisa otomatis masuk ke batch yang sudah dikirim.
- **Perbaikan:** di Dispatch muncul bagian **"Tambahan Batch X"** (kotak garis putus oranye) + tanda **"+N tambahan"** di tab batch. Tombol **"Kirim N alamat tambahan ke kurir"** menyambung alamat ke rute kurir yang sudah ada (kalau rutenya sudah selesai, dibuka lagi). Pesanan tanpa jam request tidak lagi dimasukkan ke batch yang sudah dikirim.
- **Supaya tidak terulang:** 2 tes otomatis baru (`src/lib/logic.test.js`) memastikan setiap pesanan selalu ada di rute terkirim, rencana, atau tambahan, tanpa hilang atau dobel. Tes dijalankan sebelum setiap rilis.

## v005 · 13/11/2026 · audit keamanan
- Dicek: file website (JS, HTML, PHP) tidak memuat token Fonnte, key Lalamove, kunci admin Supabase, email, password, atau No HP. Yang ada hanya alamat Supabase + kunci publik (memang harus publik).
- Dicek: tanpa login, semua tabel kosong, foto bukti tidak bisa didaftar, fungsi internal ditolak. Customer tetap bisa buka link lacak tanpa login.
- Diperbaiki: tabel lokasi outlet (nama, koordinat, No HP outlet) sebelumnya bisa dibaca akun login mana pun; sekarang hanya admin & kurir (`supabase/migrations/20261113_origins_admin_courier_only.sql`).

## v004 · 13/11/2026 · logo resmi di seluruh website
- Logo dari file resmi (navy #0D3144 + croissant terakota #BC5539), dibuat 3 versi transparan: warna (`logo-exquise.png`), terang untuk background gelap (`logo-exquise-light.png`), ikon croissant (`icon-croissant.png`).
- Dipasang di: kartu preview WhatsApp (`og-exquise-logo.jpg`), halaman login, sidebar admin (HP & laptop), header kurir, header halaman lacak customer (background krem + garis terakota), ikon tab browser.

## v003 · 13/11/2026 · logo Exquise di kartu preview
- Gambar kartu diganti `public/og-exquise.jpg`: logo EXQUISE PATISSERIE warna navy (diambil dari logo website, diwarnai ulang), background krem, garis & truk terakota mengikuti warna logo.
- Ornamen pita oranye di atas logo belum ada (file logo lengkapnya belum tersedia di sesi).

## v002 · 13/11/2026 · kartu preview WhatsApp
- Link lacak yang dikirim lewat WhatsApp tampil sebagai kartu: gambar hijau Exquise "Lacak pesananmu", judul "Pesanan untuk {penerima} · Exquise Patisserie", keterangan produk & pemesan, dan domain delivery.exquisepatisserie.space.
- Dibuat oleh `public/lacak.php` (judul per pesanan) + gambar `public/og.jpg`. Link yang salah tetap tampil kartu umum "Lacak pesanan · Exquise Patisserie".
- Isi kartu tidak memuat status pengiriman, karena WhatsApp menyimpan kartu lama dan status bisa berubah.

## v001 · 13/11/2026 · titik awal
Semua yang sudah dibuat sebelum riwayat versi dimulai:
- **Dasar aplikasi:** React + Vite + Tailwind, Supabase, login Admin (email) dan Kurir (No HP + PIN), upload Excel Matrix Delivery (Sheet1), tambah/edit/hapus manual dengan riwayat alamat, Dispatch per lokasi asal & batch, Lacak, halaman lacak customer, WhatsApp Fonnte.
- **Alamat:** data 1.502 kelurahan + kode pos Jabodetabek, kotak cari kelurahan/kode pos, "Alamat dikenal", tombol cek ulang alamat.
- **Data pengiriman:** kotak cari, pilih banyak sekaligus (ubah kiriman/asal/batch).
- **Dispatch:** detail penerima, pengirim, alamat, produk per nomor; tombol Edit sebelum rute dikirim; panel Lalamove (ongkir, pesan, status, batal).
- **Kurir:** edit/hapus kurir; di HP kurir WhatsApp dikirim per alamat (tombol Kirim), bisa pilih alamat lain, foto bukti otomatis dikompres maks 500 KB.
- **Pengaturan:** lokasi asal (+ No HP outlet), kata-kata WhatsApp (dengan {alamat}), perkiraan waktu tempuh, alamat dikenal.
- **Laporan & Dashboard:** filter hari/bulan/custom, daerah tujuan terbanyak, peta sebaran, ringkasan & rincian per cara kirim, ongkir Lalamove.
- **Lalamove:** API v3 (sandbox), status otomatis lewat webhook (diambil → Dalam perjalanan + WA, selesai → Sampai + foto + WA).
- **Halaman lacak customer:** detail pengirim/penerima/alamat, animasi, perkiraan tiba dari GPS kurir.
