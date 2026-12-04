# Prototipe pembanding Nusantara di Godot

Proyek ini berdiri terpisah dari game web NIKORA. Cakupannya sengaja dibatasi pada satu area sekitar Sarinah–Thamrin untuk membandingkan tampilan, performa, dan kontrol sebelum keputusan migrasi dibuat. Geometri jalan, footprint bangunan, tutupan lahan, air, toko, pohon, zebra crossing bertanda, dan objek jalan yang dipetakan diambil dari OpenStreetMap (OSM). Objek yang tidak memiliki titik/way OSM tidak dibuat atau dipindah ke lokasi perkiraan. Pohon hanya tampil pada titik pohon OSM; tidak ada pohon acak di poligon hijau.

Tinggi/lantai, warna, dan material bangunan memakai tag OSM jika tersedia. Untuk bangunan tanpa tag tinggi/lantai, jumlah lantai diperkirakan dari jenis bangunan dan luas footprint; warna fasad, jendela, serta marka jalan yang tidak dipetakan merupakan detail visual prosedural. Snapshot saat ini memiliki 2.748 footprint bangunan; 164 memiliki tag tinggi/jumlah lantai, 3 memiliki tag warna, dan tidak ada yang memiliki tag material. Geometri dan posisi tetap dari OSM, tetapi hasilnya bukan fotogrametri dan detail prosedural tidak boleh dianggap sebagai kondisi lapangan terverifikasi.

Avatar menggunakan model manusia beranimasi yang sudah ada di repo (`game/public/models/horor/hero-baru.glb`), disalin ke folder proyek Godot agar dapat diimpor mandiri. Animasi idle dan lari tersedia; gerak jalan memakai animasi lari yang diperlambat karena berkas model tidak memiliki klip jalan terpisah. Jalan, furniture, lampu/sinyal, dan marka yang tampak hanya merepresentasikan fitur OSM yang terpetakan; objek tidak ditandai di snapshot tidak ditambahkan sebagai klaim data nyata.

## Menyiapkan data

Gunakan Node.js 20+ dari root repo:

```powershell
node godot/nusantara-prototype/scripts/fetch_scene_data.mjs
```

Skrip mengambil geometri area Sarinah–Thamrin melalui OpenStreetMap API dan menulis `data/jakarta-sarinah.json`. Jika API tidak tersedia atau data jalan/bangunan kosong, skrip gagal dan tidak membuat snapshot palsu. File data mencatat tanggal pengambilan dan atribusi © OpenStreetMap contributors (ODbL).

## Menjalankan

Gunakan Godot 4.3 atau lebih baru. Buka `project.godot` melalui Project Manager Godot, lalu jalankan proyek. Renderer Compatibility dipilih untuk menguji dukungan PC, web, dan perangkat seluler; hasil dan performa tetap perlu diuji pada perangkat serta browser sasaran sebelum diputuskan untuk migrasi.

- PC: `WASD`/panah untuk bergerak, `Shift` untuk lari, seret mouse untuk orbit kamera.
- Layar sentuh: tombol arah dan lari di HUD, seret area peta untuk memutar kamera.
- Pemain mulai di ruas Jalan M.H. Thamrin; geometri dan posisi POI memakai meter lokal yang diproyeksikan dari koordinat OSM.

Prototipe ini tidak menggantikan game web. Jangan migrasikan fitur atau mengganti proyek utama sampai tampilan, kontrol, target export, dan performanya dibandingkan lalu disetujui.
