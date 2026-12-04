# Visual World Engine

**Status:** Three.js web runtime sudah ada; mutu global/sinematik dan target perangkat belum tervalidasi.

## Implementasi yang terlihat pada Nusantara web

- `game/nusantara.html` memuat renderer Three.js melalui [nusantara-main.js](../game/src/nusantara-main.js), HUD terpisah di [nusantara-hud.js](../game/src/nusantara-hud.js), keyboard, joystick sentuh dan kamera orbit.
- `ThreeGeoPlay` mengambil tile OpenFreeMap pada zoom 14. `renderDistance` ditetapkan berdasar lebar layar (5 desktop, 3 layar kecil).
- Bangunan menggunakan footprint bangunan dari tile; [nusantara-buildings.js](../game/src/nusantara-buildings.js) membuat dinding/atap dan tekstur jendela prosedural. Tag tinggi/levels/roof dapat digunakan; nilai kosong mendapat fallback.
- Aspal memiliki canvas texture warna, roughness dan bump dari [road-surface.js](../game/src/road-surface.js). Marka garis/lajur dibuat dari kelas jalan, `width`/`lanes` atau fallback, bukan survei marka per ruas.
- [nusantara-vegetation.js](../game/src/nusantara-vegetation.js) menempatkan tree instances deterministik di poligon landcover OSM; spesies/density dan bentuk pohon merupakan aturan visual.
- [nusantara-pois.js](../game/src/nusantara-pois.js) menggambar POI berbasis posisi OSM dengan model ringan/instancing dan label sekitar.
- Air dan bangunan OSM memiliki collision dasar. Landmark punya daftar koordinat/collider tersendiri. Hotel NIKORA dan jaringan jalannya adalah overlay buatan; file jaringan jalan OSM-nya saat ini kosong dan anchor dicatat belum diverifikasi.

## Keterbatasan yang terbukti

- Avatar pada halaman Nusantara adalah kapsul dan kepala sederhana, belum model manusia atau animasi. Model manusia/animasi ada di proyek web lain dan di prototipe Godot, tetapi belum dipasang di `nusantara-main.js`.
- Lighting Nusantara memakai ambient dan directional light; bangunan menetapkan `castShadow=false`, dan entry Nusantara tidak mengaktifkan pipeline shadow-map. Ambient occlusion, refleksi PBR dan siklus siang/malam tidak ditemukan pada halaman ini.
- Tidak ada trotoar lengkap, curb/drainase, zebra crossing atau kendaraan lalu lintas yang terbukti pada entry Nusantara saat audit. Marka jalan yang ada bukan keseluruhan infrastruktur jalan.
- Sinyal lampu POI berubah menurut siklus simulasi deterministik, bukan data fase sinyal nyata; tidak ada cuaca/traffic live.
- Jendela, material/fasad, atap fallback, bentuk pohon, lebar jalan fallback dan detail hotel/landmark adalah estimasi/artistik, bukan fotogrametri.
- Nusantara kini memakai modul kualitas bersama; jarak tile, pixel ratio, kabut, dan shadow-map mengikuti profil yang dipilih.
- Nusantara kini menyediakan profil `LOW`, `MEDIUM`, `HIGH`, `ULTRA`, dan `WEB`. Profil mengatur pixel ratio, jarak tile, kabut, serta izin shadow-map; `WEB` menyesuaikan tier berdasarkan waktu frame.
- Profil bisa dipilih sejak halaman dimulai dengan `?profil=LOW` (juga `MEDIUM`, `HIGH`, `ULTRA`, atau `WEB`), agar pengujian tidak perlu mengganti tier setelah tile dimuat.

| Profil | Pixel ratio maksimum | Render distance | Shadow-map |
|---|---:|---:|---|
| LOW | 0,75 | 2 tile | Mati |
| MEDIUM | 1 | 3 tile | Diizinkan |
| HIGH | 1,75 | 4 tile | Diizinkan |
| ULTRA | 2 | 5 tile | Diizinkan |
| WEB | 1,25 | adaptif, 4–2 tile | Adaptif |

## Hasil validasi performa

Build `game/` berhasil. Vite memberi peringatan chunk besar: bundle `three.module` sekitar 607 kB dan `livekit-client` sekitar 590 kB (sebelum gzip); beberapa halaman membawa kode besar lainnya. Ini angka build, bukan ukuran halaman Nusantara yang pasti diunduh pada setiap jalur.

Belum ada hasil validasi pada perangkat Android/iOS. Pengukuran Intel HD 520 di bawah hanya berlaku untuk kondisi uji ini dan tidak membuktikan target perangkat lolos.

### Pengukuran performa Nusantara (4 Desember 2026)

Diukur pada Intel HD Graphics 520, browser melaporkan `deviceMemory=8 GB`, viewport CSS 1280×720, DPR 1,25 (canvas 1600×900), setelah peta siap dan lima detik pemanasan. Instrumen menghitung interval `requestAnimationFrame`, draw call WebGL, dan `performance.memory` selama 12 detik.

| Konfigurasi | FPS rata-rata | p95 frame time | Draw call/frame (rata-rata) | Heap JS | Muatan peta |
|---|---:|---:|---:|---:|---|
| Sebelum profil (render distance 5, DPR 1,25) | 31,9 | 33,4 ms | 305 | 554 MB | 934 bangunan, 29.784 pohon |
| Sesudah, LOW (render distance 2, DPR render 0,75) | 33,6 | 49,9 ms | 149 | 281 MB | 514 bangunan, 7.682 pohon |

Kedua pengukuran memakai Intel HD Graphics 520, browser melaporkan `deviceMemory=8 GB`, viewport CSS 1280×720, dan kamera awal Sarinah–Thamrin. Pengukuran baseline memakai pemanasan 5 detik dan jendela 12 detik; LOW memakai stabilisasi 10 detik dan jendela 15 detik. Keduanya satu kali jalan, sehingga bukan perbandingan terkontrol. P95 33,4 ms dan 49,9 ms masing-masing dekat dengan dua dan tiga interval vsync pada 60 Hz; sejumlah kecil frame lambat dapat menggeser p95 satu interval. Angka ini tidak membuktikan LOW lebih lambat atau menunjukkan penyebabnya.

Sampler tambahan 15 detik pada halaman LOW setelah status siap mencatat 0 dari 50 jeda di atas 40 ms saat status menunjukkan pemuatan, serta 35 long task. Pemeriksaan dilakukan melalui browser terintegrasi pada viewport 762×438, bukan 1280×720; status juga hanya diperbarui setiap 0,5 detik. Ini menunjukkan kerja main-thread saat peta tampak siap, tetapi tidak mengisolasi GC, update per frame, GPU/compositor, atau tile yang selesai di antara pembaruan status. Penyebab lompatan p95 lama belum terkonfirmasi; diperlukan benchmark berulang dengan pemanasan, jendela, viewport, dan jalur pemilihan profil yang sama.

Heap adalah pemakaian JavaScript yang dilaporkan Chromium, bukan RAM proses browser atau VRAM GPU. Nilai draw call dan heap bergantung pada tile serta waktu pengambilan. Screenshot sebelum dan sesudah:

- [Sebelum profil](./screenshots/nusantara-quality-before.jpg)
- [Sesudah profil LOW](./screenshots/nusantara-quality-after-low.jpg)

## Tahapan visual yang direkomendasikan

1. Utamakan geometri/posisi dari sumber resmi yang telah disetujui; gunakan OSM hanya sebagai pelengkap detail yang tidak tersedia dan beri metadata pada setiap fallback.
2. Ukur baseline satu area: tile/mesh/texture count, waktu muat, frame-time dan memori desktop kelas rendah serta mobile.
3. Terapkan asset/LOD, culling, batas detail, pixel ratio adaptif dan pengurangan bayangan hanya berdasarkan pengukuran.
4. Integrasi avatar manusia pada Nusantara ditunda atas arahan pemilik proyek; jangan mengerjakan atau mengaktifkannya sebelum ada persetujuan baru.
5. Tambahkan detail jalan, pencahayaan dan material secara bertahap; tiap fitur memiliki budget GPU dan uji visual.
6. Perluas wilayah setelah streaming dan pemulihan tile diuji, bukan dengan satu scene seluruh dunia di memori.

Kualitas sinematik adalah sasaran jangka panjang; aset, refleksi, bayangan, simulasi lalu lintas, atau kualitas Ultra tidak dijamin pada perangkat rendah. Untuk provenance, lihat [desain dunia](./GLOBAL_WORLD_DESIGN.md).
