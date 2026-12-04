# Multiplayer Persisten

**Status:** rancangan target; infrastruktur dunia persisten global belum tersedia.

## Kondisi as-built

`server/` menjalankan WebSocket server untuk ruang virtual dengan state pemain di memori. Server menghitung gerakan dan memvalidasi interaksi; snapshot dikirim pada 20 Hz. Ruang default dibatasi 50 pemain, konfigurasi villa dapat menaikkan batas menjadi 100. Ada validasi urutan input, clamp gerak, batas payload/rate, chat, interaksi berpasangan, lift/kunci kamar untuk dunia yang mendukungnya, dan penerbitan token LiveKit opsional.

Ini adalah otoritas sesi/ruang, bukan dunia global:

- Tidak ada database persistence untuk state pemain/dunia di server tersebut.
- Belum ada identitas akun/reconnect, regional routing, world-cell interest management atau worker elapsed-time yang mendukung dunia global.
- Halaman Nusantara tidak mengimpor klien jaringan ini; peta/POI dan pergerakan di halaman itu berjalan secara lokal.
- LiveKit adalah jalur suara terpisah dan opsional, bukan penyimpanan atau authority dunia. Beberapa batas privasi suara masih ditegakkan klien.
- Creator Studio memiliki jalur cloud dan migrasi yang tercatat, tetapi migrasi belum diterapkan menurut dokumentasi yang ada; deployment database nyata belum diverifikasi.

Rujukan implementasi: [server README](../server/README.md), [server runtime](../server/src/server.js), [aturan ruang](../server/src/room.js), [world cloud](../game/src/world-cloud.js), dan [kontrak integrasi](./INTEGRATION.md).

## Target desain satu dunia

“Satu dunia” berarti satu identitas geografi/karakter/properti dan aturan konsisten; koneksi dapat ditempatkan di server regional/cell yang berbeda tanpa membuat progres dunia terpisah. Pemisahan kapasitas harus transparan bagi pengguna selama desain produk mengizinkannya.

Pembagian tanggung jawab yang disarankan:

1. **World data:** tile geografis berversi dan objek statis dengan provenance.
2. **Session/region authority:** menerima command, memvalidasi movement/interaksi, menerbitkan state ringkas ke klien yang berlangganan area relevan.
3. **Persistence:** simpan perubahan penting secara transaksional; jangan mengandalkan proses WebSocket sebagai satu-satunya sumber state.
4. **Simulation workers:** kemajuan tanaman, bisnis, NPC dan waktu dihitung dari `elapsed_time`/event, bukan mensimulasikan semua objek pada setiap frame.
5. **Account/access:** identitas, kepemilikan, izin, blokir dan moderasi lintas dunia.
6. **Observability:** audit log, metrik latensi/kapasitas, alert, backup dan prosedur pemulihan.

Contoh pesan berikut adalah kontrak konseptual, bukan endpoint/protokol yang sudah ada:

```json
{"t":"world.subscribe","region":"id-jakarta","cell":"...","version":1}
{"t":"world.command","seq":42,"kind":"move","input":{"x":0.2,"z":0.8}}
{"t":"world.snapshot","region":"id-jakarta","tick":120,"entities":[]}
```

## Entitas/event konseptual

```text
WorldRegion(id, geometry_version, source_version)
WorldCell(region_id, cell_id, instance_id, server_region)
PlayerPresence(account_id, character_id, cell_id, expires_at)
WorldObject(id, owner_id, cell_id, type, state_version)
WorldEvent(event_id, aggregate_id, sequence, occurred_at, schema_version, payload)
```

Ini bukan skema SQL dan tidak boleh langsung diterapkan sebagai migrasi. Sebelum mengimplementasikan, definisikan lifecycle object, consistency, ownership, retention, privacy, batas ukuran dan strategi migrasi/backfill.

## Persyaratan correctness dan keamanan

- Server menetapkan posisi dan state yang bernilai; validasi input numerik, sequence, kecepatan, jarak, kapasitas, izin dan rate.
- Command bernilai memiliki idempotency key serta audit trail; retry tidak boleh menggandakan efek.
- Reconnect, timeout, server restart, packet loss, clock skew dan pergantian region harus punya perilaku yang diuji.
- Publikasi state memakai interest management dan batas visibilitas, bukan menyiarkan profil semua pengguna ke semua pemain.
- Pencatatan jaringan tidak boleh menyimpan secret atau payload pribadi yang tidak diperlukan.
- Uji load pada skenario dan perangkat nyata sebelum menjanjikan pemain serentak atau cakupan global.

## Gerbang sebelum pembangunan

Mulai dari satu region kecil setelah pemilik menyetujui model identitas, kapasitas, privasi, authority dan persistence. Jangan menggabungkan ledger ekonomi atau properti ke protokol lama tanpa desain transaksi, versi protokol dan rencana rollback.
