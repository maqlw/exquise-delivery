# AnterAja API — catatan & rencana integrasi

Sumber: https://developer.anteraja.id (API v2.1.0, dibaca 16/12/2026) + file dari AnterAja: Statuses, Stay Why Code, Coverage 05/12/2026.
Kredensial (SIT & Production) TIDAK disimpan di repo: masuk Supabase secrets `ANTERAJA_BASE`, `ANTERAJA_KEY_ID`, `ANTERAJA_SECRET`.

## Dasar
- Base path per akun: SIT `https://doit-sit.anteraja.id/EXQU`, Production `https://doit.anteraja.id/EXQU`.
- Auth: header `access-key-id` + `secret-access-key`, `Content-Type: application/json`. Semua endpoint POST.
- Respons: `{status, info, content}`; sukses `status: 200`. Karakter yang boleh: alfanumerik dan `/()[].,`. Angka tanpa desimal.
- Sudah dites (SIT): `/serviceRates` Kebayoran Baru → Cilegon berhasil (REG, 2–4 hari).

## Endpoint
| Endpoint | Guna |
|---|---|
| `/serviceRates` | Cek layanan & ongkir: `origin`, `destination` (kode kecamatan), `weight` gram (min 1000, maks 50000) |
| `/order` | Buat order + otomatis minta pickup → `waybill_no` (resi) + jendela pickup |
| `/preOrder` + `/requestPickup` | Buat order dulu, pickup diminta belakangan |
| `/cancelOrder` | Batal (`waybill_no`); baru bisa 5 menit setelah order; diabaikan kalau paket sudah di-pickup |
| `/tracking` | Riwayat status per resi + detail order (`actual_receiver`: nama & hubungan, `service_fee`) |
| `/insurance` | Hitung biaya asuransi |

## Isi order (`/order`)
- `booking_id` (maks 25): `[PREFIX]-[ID kita]`, **prefix diberi AnterAja** (belum ada → tanya). Dipakai lagi di webhook.
- `service_code`: SD (same day), ND (next day), REG, ICE (frozen), BIG (kargo).
- `shipper` / `receiver`: `name`, `phone` (maks 16), `district` (**kode kecamatan Kemendagri**, mis. `31.74.07`), `address` (maks 256), opsional `postcode`, `geoloc`.
- `items[]` (maks 30): `item_name`, `item_quantity`, `declared_value` (min 1000), `weight` gram per item (min 100). Plus `declared_value` total, opsional `use_insurance`, `cod`.

## Status (tracking_code)
| Kode | Arti | Di sistem kita |
|---|---|---|
| 100, 150, 160 | Pickup diminta / kurir ditugaskan | tetap Menunggu |
| 200 | Paket sudah di-pickup | **Dalam perjalanan** |
| 210–240, 330–334 | Perjalanan antar hub / kurir antar | Dalam perjalanan |
| 400, 42x | Pickup tertunda / dijadwal ulang | catatan |
| 450, 47x | Antar tertunda / dijadwal ulang (alasan di Stay Why Code) | catatan |
| 500 | Tertahan di hub | catatan, perlu dicek |
| **250** | **Terkirim**, diterima `actual_receiver` | **Sampai** + nama penerima |
| 480, 225–247, 455 | Proses retur | catatan |
| 255 | Retur selesai | **Gagal** |
| 430 | Order dibatalkan | lepas resi |

## Webhook
AnterAja mem-POST ke endpoint kita tiap status berubah: `{waybill, booking_id, message, tracking_code, timestamp}`, dengan API key di header (kita yang tentukan, didaftarkan lewat tim AnterAja). Dokumentasi menyarankan tetap digabung polling `/tracking` berkala.

## Coverage
7.496 kecamatan. Semua bisa jadi tujuan; asal & layanan terbatas (asal SD hanya 291 kecamatan, ICE 151, ND 861, REG 2.288). Data wilayah aplikasi kita hanya Jabodetabek dan tanpa kode Kemendagri → perlu tabel `kecamatan → kode` dari file coverage.

## Yang TIDAK ada di dokumentasi
- **Foto bukti terima (POD)**: tidak ada field foto. Yang ada nama penerima + hubungan.
- Cetak label/resi.
- Apakah `/tracking` bisa membaca resi yang dibuat di luar API (dashboard AnterAja).

## Rencana
1. **Tahap 1 — tempel resi**: admin tempel nomor resi (per pesanan atau massal), sistem cek `/tracking` tiap beberapa menit + webhook → status & nama penerima otomatis, WA sampai ke pemesan. Perlu konfirmasi butir terakhir di atas.
2. **Tahap 2 — order dari sistem**: tombol Pesan AnterAja (cek ongkir → `/order` → resi tersimpan). Perlu: prefix `booking_id`, alamat & kode kecamatan tiap outlet, berat & nilai barang default, pemetaan kecamatan tujuan.

## Perlu ditanyakan ke AnterAja
- Prefix `booking_id` untuk akun EXQU.
- Pendaftaran webhook: URL `…/functions/v1/anteraja` + API key header.
- Ada foto POD lewat API atau tidak.
- Resi dari dashboard bisa dilacak lewat API atau tidak; cara cetak label untuk order via API.
