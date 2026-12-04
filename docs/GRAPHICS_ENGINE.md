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
- Kualitas adaptif ada sebagai modul di proyek, tetapi Nusantara entry menentukan jarak tile dari ukuran layar dan belum terbukti memakai governor resolusi tersebut.

## Hasil validasi performa

Build `game/` berhasil. Vite memberi peringatan chunk besar: bundle `three.module` sekitar 607 kB dan `livekit-client` sekitar 590 kB (sebelum gzip); beberapa halaman membawa kode besar lainnya. Ini angka build, bukan ukuran halaman Nusantara yang pasti diunduh pada setiap jalur.

Belum ada hasil FPS, waktu muat, RAM, thermal, atau crash pada Intel HD 520/RAM 8 GB maupun perangkat Android/iOS. Tidak boleh mengklaim target perangkat lolos hanya dari unit test/headless browser.

## Tahapan visual yang direkomendasikan

1. Utamakan geometri/posisi dari sumber resmi yang telah disetujui; gunakan OSM hanya sebagai pelengkap detail yang tidak tersedia dan beri metadata pada setiap fallback.
2. Ukur baseline satu area: tile/mesh/texture count, waktu muat, frame-time dan memori desktop kelas rendah serta mobile.
3. Terapkan asset/LOD, culling, batas detail, pixel ratio adaptif dan pengurangan bayangan hanya berdasarkan pengukuran.
4. Integrasi avatar manusia pada Nusantara ditunda atas arahan pemilik proyek; jangan mengerjakan atau mengaktifkannya sebelum ada persetujuan baru.
5. Tambahkan detail jalan, pencahayaan dan material secara bertahap; tiap fitur memiliki budget GPU dan uji visual.
6. Perluas wilayah setelah streaming dan pemulihan tile diuji, bukan dengan satu scene seluruh dunia di memori.

Kualitas sinematik adalah sasaran jangka panjang; aset, refleksi, bayangan, simulasi lalu lintas, atau kualitas Ultra tidak dijamin pada perangkat rendah. Untuk provenance, lihat [desain dunia](./GLOBAL_WORLD_DESIGN.md).
