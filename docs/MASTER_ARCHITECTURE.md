# NIKORA Real Life World - Arsitektur Induk

- **Status dokumen:** arah arsitektur dan ringkasan kondisi saat ini, 4 Desember 2026.
- **Batas audit:** dokumentasi saja; tidak ada migrasi engine, perubahan skema, atau fitur gameplay yang dibuat.

Dokumen ini menerjemahkan visi dunia global menjadi batas sistem yang dapat dibangun bertahap. Ini bukan klaim bahwa sistem global sudah tersedia. Blueprint historis yang lebih luas ada di [README utama](../README.md); kondisi faktual repository dicatat di [audit proyek](./EXISTING_PROJECT_AUDIT.md).

## Prinsip yang dipertahankan

1. `game/` dan halaman dunia Three.js yang ada tetap menjadi produk web utama.
2. Satu dunia logis global adalah sasaran produk; server regional adalah pilihan infrastruktur untuk menjaga latensi dan kapasitas, bukan dunia game yang terpisah.
3. Pertahankan halaman, modul, kontrak undangan, peta, kontrol, dan fitur yang sudah berjalan. Perluasan harus bertahap dan diuji.
4. Untuk pengembangan tiap wilayah, data resmi pemerintah negara yang berwenang menjadi sumber utama nama, kode, batas, dan tema yang tersedia. OSM hanya pelengkap detail; estimasi dan aset artistik mengisi celah saja serta harus diberi label. Ini prinsip target; halaman Nusantara web saat ini masih menggunakan OSM dan belum memiliki layer resmi yang terverifikasi.
5. Status resmi tidak otomatis memberi hak pakai. Setiap dataset perlu provenance, tanggal, versi, lisensi, syarat distribusi publik/lintas negara, dan persetujuan yang diwajibkan.
6. Integrasi avatar manusia ke Nusantara ditunda atas arahan pemilik proyek; jangan dikerjakan sebelum ada persetujuan baru.
7. Istilah "mendekati GTA 6" hanya aspirasi kualitas visual. Itu bukan klaim kesetaraan teknis, dan bukan izin untuk menyalin aset atau desain.
8. Saldo, kepemilikan, jabatan virtual, dan hasil simulasi kelak ditetapkan server. UI browser bukan sumber otoritas.

## Legenda status

- **Ada dan terverifikasi:** ditemukan dalam kode/data dan perintah pengujian yang disebut di audit.
- **Parsial/prototipe:** ada implementasi yang cakupan atau bukti operasionalnya terbatas.
- **Target/desain:** keputusan atau rancangan masa depan; belum dibangun kecuali disebut secara eksplisit.
- **Belum diverifikasi:** perlu uji perangkat, deployment, provider, atau persetujuan pemilik.

## Peta sistem yang ada

```mermaid
flowchart LR
  Browser["Browser"]
  Web["game/: Three.js, Nusantara, dunia acara/editor"]
  OSM["OpenFreeMap / data OSM"]
  POI["Snapshot POI Jakarta"]
  WS["server/: WebSocket ruang terbatas, state dalam memori"]
  LK["LiveKit: suara opsional"]
  Invite["invitation/: undangan dan studio"]
  Supabase["Supabase Auth, database, RLS"]
  Vercel["Fungsi API/deployment yang dikonfigurasi"]
  Godot["godot/: prototipe pembanding terpisah"]
  CarSim["car-simulator/: simulator F1 mandiri"]

  Browser --> Web
  Web --> OSM
  Web --> POI
  Web -. "fitur ruang tertentu" .-> WS
  WS -. "token/voice opsional" .-> LK
  Browser --> Invite
  Invite --> Supabase
  Web -. "editor/fitur tertentu" .-> Supabase
  Vercel -. "fungsi serverless dalam repo" .-> Invite
  Godot -. "bukan runtime utama" .-> Web
  CarSim -. "tidak terintegrasi" .-> Web
```

Diagram ini menunjukkan komponen repository, bukan jaminan semua deployment aktif terhubung. Pengaturan proyek Vercel/LiveKit/Supabase di luar repository tidak dapat dipastikan dari kode saja.

### Batas sistem as-built

| Bagian | Kondisi yang diverifikasi | Batas penting |
|---|---|---|
| Rendering web | Three.js, halaman termasuk `game/nusantara.html`; peta area Jakarta memakai tile OpenFreeMap berbasis OSM | Nusantara bukan dunia seluruh Indonesia/dunia; belum ada sesi multiplayer pada halaman ini |
| Nusantara | Bangunan, jalan, POI, air, landmark, vegetasi dan HUD dibangun dari tile/data lokal dan geometri prosedural | Posisi OSM tidak membuat detail visual hasil generasi menjadi terverifikasi |
| Realtime | `server/` memiliki WebSocket server otoritatif untuk gerak/interaksi dalam ruang tertentu | State sesi in-memory; belum menjadi server dunia global atau persistence service |
| Undangan | `invitation/` memiliki alur undangan, RSVP dan studio yang memakai Supabase | Bukan sistem identitas/persistensi karakter global |
| Creator Studio | Editor dunia, validasi proyek dan klien cloud tersedia; migrasi database terkait tercatat belum diterapkan | Publikasi dunia dan penggunaan database deployment nyata belum dibuktikan dalam audit ini |
| Voice/AI | Integrasi LiveKit opsional dan draft AI World Studio tersedia | Bukan layanan dunia global; pengujian provider nyata dan kuota persisten belum dibuktikan |
| Godot/F1 | Proyek terpisah berada di `godot/` dan `car-simulator/` | Tidak menggantikan atau menjadi bagian dari runtime Three.js utama |

## Arsitektur target (belum dibangun)

```mermaid
flowchart TB
  Client["Klien Three.js lintas perangkat"]
  Edge["Gateway/API: identitas, izin, rate limit"]
  Regional["Simulasi authoritative per region/cell"]
  WorldData["Paket tile geografis berversi + provenance"]
  DB["Penyimpanan persisten dan ledger"]
  Workers["Worker elapsed-time / event simulation"]
  Ops["Monitoring, backup, moderation, audit"]

  Client --> Edge
  Client --> WorldData
  Edge --> Regional
  Regional --> DB
  Workers --> DB
  Regional --> Ops
  Edge --> Ops
```

Pemisahan region/cell, database spasial, cache, worker, antrean dan protokol belum menjadi keputusan implementasi final. Pilih provider dan skema hanya setelah kapasitas, biaya, hukum data, serta operasi tim diketahui. Jangan membuat tabel atau migrasi hanya karena tercantum pada diagram.

## Batas kepercayaan dan data

- Klien mengirim input atau permintaan; layanan server memeriksa identitas, izin, jarak, urutan, kepemilikan dan batas resource.
- Data geografis menyimpan identitas sumber, lisensi, timestamp/snapshot, geometri, tag asli, dan status kelengkapan.
- `estimated` dan `artistic` merupakan kategori berbeda dari `verified`; jangan mencampurnya di satu kolom tanpa provenance.
- Data finansial kelak memakai catatan transaksi yang dapat diaudit dan idempotensi; saldo tidak boleh diubah langsung oleh klien.
- Jabatan politik dalam game selalu berlabel **virtual**, tidak mewakili jabatan atau kewenangan pemerintah nyata.

## Dokumen terkait

- [Desain dunia global](./GLOBAL_WORLD_DESIGN.md)
- [Multiplayer persisten](./PERSISTENT_MULTIPLAYER.md)
- [Simulasi kehidupan](./LIFE_SIMULATION.md)
- [Ekonomi dan bisnis](./ECONOMY_BUSINESS.md)
- [Pemerintahan virtual](./GOVERNMENT_SYSTEM.md)
- [Platform](./CROSS_PLATFORM.md)
- [Grafis](./GRAPHICS_ENGINE.md)
- [Audit as-built](./EXISTING_PROJECT_AUDIT.md)
- [Roadmap bertahap](./IMPLEMENTATION_ROADMAP.md)
- [Rencana cakupan wilayah Indonesia](./INDONESIA_REGION_PLAN.md)
- [Register sumber data Jakarta](./DATA_SOURCE_REGISTER.md)
