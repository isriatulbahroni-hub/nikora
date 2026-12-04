# Roadmap Implementasi NIKORA Real Life World

**Status:** urutan kerja yang direkomendasikan setelah audit; tidak menetapkan tanggal/biaya dan tidak mengizinkan implementasi otomatis.

Dokumen ini memecah visi global menjadi gerbang yang dapat diuji. Roadmap fase lama untuk produk ORBIT ada di [DETAILED_EXECUTION_ROADMAP.md](./DETAILED_EXECUTION_ROADMAP.md); roadmap ini fokus pada sasaran dunia kehidupan NIKORA dan kondisi repository saat ini.

## Tahap 0 - Persetujuan fondasi

**Pekerjaan:** tinjau [audit saat ini](./EXISTING_PROJECT_AUDIT.md), pilih satu vertical slice pertama, tetapkan pemilik keputusan, pengguna awal, batas umur/privasi, lisensi data/aset, target perangkat dan kriteria sukses.

**Gate:** persetujuan eksplisit untuk lingkup tahap pertama; Three.js dan halaman web yang sudah berjalan tetap menjadi dasar. Godot tidak menjadi jalur migrasi.

## Tahap 1 - Stabilkan produk dan bukti

**Pekerjaan:** tindaklanjuti advisori dependency secara terpisah; koreksi script tes server F1 bila masih dipertahankan; pastikan CI/E2E konsisten; rekonsiliasi dokumentasi dan label data; ukur browser dan perangkat rendah. Tidak perlu fitur gameplay baru.

**Gate:** tes/build dan E2E dapat diulang di Node CI; tidak ada regresi halaman yang ada; risiko prioritas punya pemilik dan rencana.

## Tahap 2 - Satu wilayah Nusantara yang dapat dipertanggungjawabkan

**Pekerjaan:** gunakan halaman Nusantara yang ada; tetapkan snapshot/coverage sumber, pisahkan fakta resmi/OSM/estimasi/artistik, ukur peta/performanya, dan perbaiki pengalaman visual yang diprioritaskan. Pertahankan koordinat dan footprint data sumber yang disetujui. Detail tanpa tag tetap diberi label estimasi. Pilih satu area terukur, bukan seluruh Indonesia sekaligus. Gunakan [rencana cakupan wilayah Indonesia](./INDONESIA_REGION_PLAN.md) dan [register sumber data Jakarta](./DATA_SOURCE_REGISTER.md) sebagai rancangan perencanaan, bukan izin implementasi otomatis.

**Gate:** sumber, lisensi, timestamp, coverage dan batas data terlihat; kontrol, kamera, collision dan perangkat sasaran diuji; performa memiliki baseline. Integrasi avatar manusia ditunda dan bukan bagian tahap ini.

## Tahap 3 - Identitas, persistence, dan satu wilayah online

**Pekerjaan:** rancang kontrak identitas/karakter, privacy, moderation, server authority, persistence, reconnect, deployment dan observability. Terapkan satu wilayah/instance kecil dengan pengujian load dan pemulihan. Reuse integrasi yang sudah ada hanya setelah batas ownership dan migration diverifikasi.

**Gate:** state penting bertahan restart; command tervalidasi server; akses lintas akun ditolak; rollback dan backup diuji; pengukuran kapasitas dipublikasikan.

## Tahap 4 - Rumah dan kehidupan sosial minimum

**Pekerjaan:** profil karakter, interaksi dengan consent, block/report, rumah virtual dan status hunian sederhana pada wilayah yang sama. Tambahkan sekolah/skill atau pekerjaan virtual hanya setelah data lifecycle/authorization dan moderation tersedia.

**Gate:** karakter/properti tidak dapat dipalsukan klien; privasi, ownership, penghapusan dan recovery data teruji.

## Tahap 5 - Usaha dan ekonomi simulasi

**Pekerjaan:** mulai dari satu loop ekonomi tertutup (produksi, stok, penjualan simulasi) dengan ledger server-authoritative, harga bertanggal dan audit. Setelah itu baru pertimbangkan lintas region. Pisahkan simulasi dari pembayaran uang nyata.

**Gate:** idempotensi, transaksi atomik, audit, reconciliation dan batas anti-abuse lulus pengujian; label virtual jelas.

## Tahap 6 - Pertanian, transportasi dan perjalanan lintas wilayah

**Pekerjaan:** tambah siklus tanaman/ternak berbasis elapsed-time, transportasi dan satu perjalanan antarwilayah. Perluas data map per negara secara berlisensi dengan provenance dan fallback coverage.

**Gate:** offline progression dapat dipulihkan tanpa simulasi semua objek real-time; route, koordinat, data coverage dan biaya region terukur; satu dunia logis tetap konsisten.

## Tahap 7 - Pemerintahan virtual dan ekspansi

**Pekerjaan:** hanya setelah identitas dan ekonomi stabil, rancang pemilu/kebijakan dalam yurisdiksi game dengan audit, banding, privasi suara dan penegasan bahwa jabatan tidak resmi. Tambahkan wilayah/negara lain berdasarkan kesiapan data dan kapasitas, bukan daftar negara sebagai klaim coverage.

**Gate:** aturan, keamanan, fairness, moderasi dan legal review disetujui; hasil tidak menyiratkan kewenangan dunia nyata.

## Tahap 8 - Ekspansi platform dan operasi skala

**Pekerjaan:** adaptasi quality tiers, LOD/streaming, native shell bila kebutuhan disetujui, monitoring, backup, incident response dan capacity planning lintas region.

**Gate:** target FPS/memori/waktu muat ditentukan dan dibuktikan per perangkat; restore/rollback diuji; biaya dan SLO memiliki baseline.

## Aturan pelaksanaan

- Satu cabang dan PR untuk satu perubahan terukur; jangan menimpa cabang sesi lain.
- Jalankan suite/test/build paling kecil yang mencakup perubahan dan CI sebelum merge.
- Perubahan schema/auth/transaksi memerlukan migration plan, threat review dan rollback.
- Setiap milestone memisahkan data verified, estimate, artistic dan simulated.
- Tidak ada tanggal rilis/biaya yang dicantumkan sampai tim, target, perangkat, provider dan beban diketahui.
- Setelah Tahap 0, minta persetujuan pemilik untuk satu tahap berikutnya. Audit ini berhenti pada dokumentasi.
