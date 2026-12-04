# Ekonomi dan Bisnis Virtual

**Status:** target desain saja. Tidak ada ekonomi pemain global di repository.

## Kondisi as-built

Tidak ditemukan wallet karakter, mata uang global, inventaris usaha yang terhubung ke pemain, ledger transaksi dunia, harga pasar atau sistem pembayaran pemain-ke-pemain. Fitur hadiah/registrasi premium pada produk undangan adalah bagian produk undangan, bukan bukti ekonomi simulasi NIKORA.

Dengan demikian belum ada klaim yang dapat dibuat bahwa pemain dapat memperoleh penghasilan, membeli properti, menjalankan bisnis atau berdagang antarnegara.

## Domain target

Bisnis (toko, restoran, hotel, pertanian, pabrik dan jasa) perlu memodelkan pemilik, izin/jenis usaha virtual, staf, kontrak kerja, stok, produksi, penjualan, biaya dan pajak simulasi. Pasar perlu memiliki sumber harga, aturan perubahan, wilayah, timestamp dan mekanisme pencegah manipulasi.

Model konseptual, bukan skema:

```text
Business(id, owner_character_id, region_id, type, status, version)
Employment(id, business_id, character_id, role, wage_rule, status)
InventoryLot(id, business_id, item_id, quantity, unit, version)
LedgerEntry(id, account_id, debit, credit, currency, idempotency_key, event_id, created_at)
MarketQuote(region_id, item_id, price, source, valid_from, valid_until)
```

Semua debit/kredit, kontrak, stok dan payout harus disahkan backend. Ledger sebaiknya append-only/auditable; saldo merupakan proyeksi ledger, bukan nilai yang dipercaya dari klien.

## Keamanan, fairness dan batas dunia nyata

- Tidak menerima saldo, harga, kepemilikan, pajak, atau hasil pembayaran dari klien sebagai fakta.
- Gunakan transaksi atomik, idempotensi, validasi kuantitas/harga, audit log, rekonsiliasi dan kontrol abuse.
- Tentukan apakah ekonomi hanya simulasi atau kelak menyentuh pembayaran sungguhan. Jangan menghubungkan uang nyata sebelum review hukum, pajak, fraud, payment provider dan dukungan sengketa.
- Labeli nilai ekonomi sebagai virtual; jangan memberi kesan aset dapat ditarik/ditukar kecuali produk, legal dan sistem pembayaran secara eksplisit mendukungnya.
- Bedakan estimasi biaya produksi/harga game dari data ekonomi dunia nyata yang bersumber, bertanggal dan berlisensi.

## Dependensi dan tahapan

Ekonomi bergantung pada identitas/ownership, authority server, persistence, inventory yang konsisten, dan moderation. Implementasi menunggu [multiplayer persisten](./PERSISTENT_MULTIPLAYER.md), [simulasi kehidupan](./LIFE_SIMULATION.md), penilaian privasi/keamanan dan keputusan pemilik. Tidak ada perubahan database atau transaksi yang dilakukan dalam audit ini.
