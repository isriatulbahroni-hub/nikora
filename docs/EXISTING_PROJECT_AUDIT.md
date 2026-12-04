# Audit Proyek NIKORA yang Sudah Ada

- **Tanggal audit:** 4 Desember 2026
- **Commit baseline:** `22f791a8a3c1e7de22f25424691fa4d9ef2cc776` (`origin/main`)
- **Branch kerja dokumentasi:** `docs/audit-nikora-global-world`
- **Ruang lingkup:** membaca aplikasi/data/dependensi dan menjalankan tes/build yang tersedia. Tidak ada perubahan kode, skema database, atau deployment.

Laporan ini memperbarui snapshot lama di [PHASE1_AUDIT_REPORT.md](./PHASE1_AUDIT_REPORT.md) dan memberi konteks pada [DETAILED_EXECUTION_ROADMAP.md](./DETAILED_EXECUTION_ROADMAP.md). README utama adalah blueprint visi, bukan bukti bahwa semua fitur yang disebut sudah selesai.

## Ringkasan eksekutif

Repository sudah memiliki produk web Three.js yang nyata: beberapa dunia acara, studio/editor, halaman Nusantara berbasis peta OSM, alur undangan/RSVP, dan server WebSocket untuk ruang tertentu. Ada juga Supabase, LiveKit, fungsi serverless, tool data dan prototipe terpisah.

Namun kondisi ini belum membentuk NIKORA Real Life World global. Nusantara web masih area lokal tanpa multiplayer/persistence pada halaman itu. Server yang ada mengelola sesi ruang terbatas dan state in-memory. Akun/undangan/studio bukan sistem karier/keluarga/ekonomi lintas wilayah. Godot dan simulator F1 adalah proyek terpisah, bukan alasan mengganti Three.js.

## Matriks status A-F

| Kategori | Temuan dan bukti |
|---|---|
| **A. Sudah berfungsi** | Browser menjalankan halaman Three.js, termasuk [nusantara.html](../game/nusantara.html), peta vector tile, kontrol, kamera, HUD, POI OSM, bangunan/vegetasi prosedural; `server/` menjalankan sesi WebSocket otoritatif; undangan/RSVP dan studio memakai Supabase; CI berisi test/build/E2E. Tes lokal yang disebut di bawah lulus. |
| **B. Ada tetapi belum lengkap** | Nusantara memperlihatkan satu wilayah peta, bukan seluruh Indonesia; world editor/versi/klien cloud dan AI draft ada tetapi jalur persistence/deployment tertentu belum dibuktikan; WebSocket/LiveKit hanya untuk skenario ruang, bukan satu world persisten lintas region; kontrol mobile ada tanpa benchmark perangkat. |
| **C. Prototipe** | `godot/nusantara-prototype/` adalah perbandingan visual di area Sarinah-Thamrin. `car-simulator/` adalah simulator F1 mandiri. AI World Studio hanya draft dan belum dites dengan provider AI sungguhan. Keduanya tidak boleh dianggap fitur production NIKORA global. |
| **D. Belum tersedia** | World state lintas negara yang persisten, travel internasional, akun/karakter hidup global, keluarga/pendidikan/pekerjaan, properti pemain, ekonomi/ledger pasar, pertanian/peternakan persisten, pemerintahan virtual, shard regional, dan native app Android/iOS/desktop yang tervalidasi. |
| **E. Perlu diperbaiki/diverifikasi** | Provenance dan refresh snapshot POI, label cakupan pesisir, keterbatasan estimasi visual, avatar kapsul Nusantara, pengukuran performa laptop/mobile, chunk besar, lisensi aset avatar, advisori dependensi, tes script server F1 yang salah path, dokumentasi status lama dan E2E main yang dibatalkan. |
| **F. Risiko terhadap fitur lama** | Migrasi besar atau perubahan lintas `game/`, `server/`, `invitation/` dapat merusak URL/kontrak acara, integrasi Supabase/RLS, LiveKit dan halaman yang telah berjalan. Migrasi Creator Studio belum diterapkan; deployment external tidak terverifikasi. Pertahankan kontrak dan gunakan perubahan kecil teruji per PR. |

## Peta proyek

| Lokasi | Peran dan batas |
|---|---|
| `game/` | Aplikasi web Three.js/Vite, beberapa halaman dunia, editor, avatar dan modul shared. `game/nusantara.html` adalah entry Nusantara yang sudah ada. |
| `game/src/nusantara-*` | Integrasi peta/POI/landmark/vegetasi/marka/air khusus Nusantara; data visual sebagian berasal dari OSM, sebagian estimasi/prosedural. |
| `server/` | Node.js/WebSocket room server dengan aturan gerak, chat, interaksi, room locks, dan token suara opsional; state ruang tidak persistent. |
| `invitation/` | Aplikasi undangan, RSVP, guest/studio dan fungsi API; tidak sama dengan identitas karakter dunia. |
| `supabase/migrations/` | Skema undangan/RSVP/moderasi serta migration Creator Studio. Keberadaan file migration tidak membuktikan migration sudah diterapkan ke deployment. |
| `tools/` | Pengambil POI OSM dan builder/optimasi aset manusia. |
| `godot/nusantara-prototype/` | Proyek Godot 4.3 Compatibility untuk membandingkan tampilan pada satu snapshot OSM lokal; bukan runtime utama. |
| `car-simulator/` | Proyek simulator F1 terpisah; build dan typecheck-nya berhasil, tetapi tidak terhubung ke dunia NIKORA. [NOTICE](../car-simulator/NOTICE.md) mencatat sumber upstream `bridge-mind/apex-formula` berlisensi MIT; pertahankan pemberitahuan lisensi dan verifikasi lisensi aset/dependensi saat distribusi. Package server di subfolder punya script test yang tidak valid dari root paket tersebut. |

Tidak ada `package.json` root; dependency/lockfile berada di subproyek. Proyek server F1 tidak memiliki lockfile terpisah. Satu-satunya `LICENSE` yang ditemukan berada di `car-simulator/`; ketentuan lisensi distribusi root repository NIKORA belum dinyatakan di file LICENSE root. Konfigurasi deployment Vercel eksternal, kunci environment dan status penerapan migration tidak dapat dipastikan dari file repository.

## Bukti Nusantara dan data nyata

Pada entry web, start default adalah Sarinah-Thamrin (`lat -6.1877, lon 106.823`); terdapat pilihan titik awal Pantai Laguna/Ancol. Tile OSM diperoleh melalui OpenFreeMap; data POI Jakarta statis berisi 3.734 titik, OSM base Juli 2026, diambil 3 Desember 2026. POI menunjukkan posisi/nama/kelas hasil mapping; model ikon, fase sinyal dan bentuk tampilan bukan data lapangan.

Web menggunakan footprint map untuk geometri bangunan tetapi mengisi banyak detail secara prosedural: tinggi fallback, warna/fasad/jendela, bentuk atap, dan pohon dalam poligon landcover. Marka jalan dan lebar jalan dapat memakai tag/kelas atau default. Halaman tidak mengimpor avatar manusia; pemainnya masih kapsul. Hotel NIKORA adalah overlay game dengan anchor `verified=false`; graf jalan penghubung OSM dalam kode kosong sehingga gerbang dilaporkan sebagai dead end.

Snapshot Godot area kecil (bbox di metadata, diambil 4 Desember) mempunyai 2.748 footprint, tetapi hanya 164 memiliki tag tinggi/jumlah lantai, 3 tag warna, dan 0 tag material. Godot menggunakan model manusia dan membangun fasad/marka secara prosedural; README proyek sendiri menyatakan bukan fotogrametri dan bukan migrasi engine.

Detail klasifikasi ada di [GLOBAL_WORLD_DESIGN.md](./GLOBAL_WORLD_DESIGN.md) dan [GRAPHICS_ENGINE.md](./GRAPHICS_ENGINE.md).

## Dependensi dan batas keamanan

Audit `npm audit` berbasis lockfile pada 4 Desember menemukan advisory; tidak ada `npm audit fix` yang dijalankan:

| Paket | Hasil yang dilaporkan |
|---|---|
| `game/` | 1 moderate Vite (`GHSA-8g5g-mxqh-grgj`) dan 1 high `ws` (`GHSA-37g9-w4hg-h9qr`) |
| `server/` | 1 high `ws` (`GHSA-37g9-w4hg-h9qr`) |
| `invitation/` | 1 moderate Vite (`GHSA-8g5g-mxqh-grgj`) dan 1 high `ws` (`GHSA-37g9-w4hg-h9qr`) |
| `car-simulator/` | 2 high; termasuk `source-map-js` (`GHSA-68fv-2mgg-jv7q`) dan advisori Vite/launch-editor. Perlu pembaruan terencana. |
| `tools/` | 1 high pada `sharp`/dependency libvips/libheif; output npm menyatakan perbaikan memerlukan `npm audit fix --force` dan berpotensi breaking. |

Ini adalah hasil pemeriksaan advisori otomatis, bukan uji exploit atau audit keamanan menyeluruh. Jangan memperbarui dependency besar tanpa mengecek lockfile, kompatibilitas dan build.

Batas keamanan yang sudah terlihat: `server/` memvalidasi input/rate/payload untuk sesi; invitation memakai anon key dan kebijakan RLS menurut kontrak integrasi. Creator Studio memiliki model permission/audit, tetapi migration belum diterapkan. Beberapa batas audio/screen ditegakkan di client; privacy, moderasi dan kontrol akun perlu dirancang sebelum membuka interaksi publik. Aset avatar berasal dari Mixamo/Three.js dan lisensi perlu diperiksa sebelum rilis komersial; lihat [ASSETS.md](./ASSETS.md).

## Tes/build yang dijalankan

Node lokal `v24.18.0`, Windows; CI repository memakai Node 22.

| Perintah | Hasil |
|---|---|
| `npm test --prefix server` | 50 lulus |
| `npm test --prefix game` | 1.498 lulus; ada pesan jsdom canvas `getContext` yang tidak diimplementasikan tetapi tidak menggagalkan suite |
| `npm test --prefix invitation` | Setelah `npm ci --prefix invitation` memulihkan dependency lokal yang hilang (`jsdom`), 239 lulus |
| `npm run build --prefix game` | Lulus; peringatan chunk > 500 kB, termasuk Three.js dan LiveKit |
| `npm run build --prefix invitation` | Lulus; peringatan chunk besar dan import guest API statis sekaligus dinamis |
| `npm run typecheck --prefix car-simulator` | Lulus |
| `npm run build --prefix car-simulator` | Lulus; chunk `VFXSystem` sekitar 1,36 MB (443 kB gzip) |
| `node --test godot/nusantara-prototype/scripts/fetch_scene_data.test.mjs` | 5 lulus |
| `npm test --prefix car-simulator/server` | Gagal karena script mencari `server/server/test-client.mjs`; file ada di `server/test-client.mjs` relatif terhadap folder `car-simulator/`. Tidak ada perbaikan dilakukan. |

CI GitHub pada commit `main` baseline: job unit/build berhasil, E2E dibatalkan; PR #185 memiliki run CI sukses sebelum merge. Ada run `main` lebih awal yang gagal pada assertion data POI (`nusantara-pois-data.test.js:90`), kemudian ada run `main` sukses setelahnya. E2E lokal tidak dijalankan dalam audit ini. Hasil CI dapat berubah setelah tanggal audit.

## Status GitHub/dokumentasi

PR #177 tercatat merged 3 Desember 2026 dan PR #185 merged 4 Desember 2026; PR #163 masih terbuka saat diperiksa. [STATUS-CABANG.md](./STATUS-CABANG.md) diperbarui untuk menghapus status #177 yang sudah usang. Sisa commit pada cabang PR yang merged belum diperiksa/dihapus.

`PHASE1_AUDIT_REPORT.md`, `DETAILED_EXECUTION_ROADMAP.md`, `PHASE10_AI_WORLD_STUDIO.md`, dan beberapa dokumen lain adalah snapshot bertanggal; baca tanggal dan batasnya, jangan menganggap semua status lama masih aktual.

## Yang harus dipertahankan

- Entry dan URL web Nusantara yang sudah ada, Three.js, peta OSM, kamera, kontrol, HUD, POI dan modul renderer.
- Server/kontrak dunia acara dan invitation/Supabase yang sudah digunakan halaman terkait.
- Aturan bahwa data yang belum terverifikasi ditampilkan sebagai estimasi atau aset artistik.
- Pemisahan `godot/` dan `car-simulator/` dari runtime web utama.

Tidak ada implementasi fitur, migration database, penghapusan modul, push, atau PR dalam pekerjaan audit ini.
