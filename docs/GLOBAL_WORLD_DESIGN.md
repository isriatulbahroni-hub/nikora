# Desain Dunia Global dan Provenance Data

**Status:** target desain; peta global belum tersedia. Audit data: 4 Desember 2026.

## Cakupan yang ada

### Web Three.js

Halaman [nusantara.html](../game/nusantara.html) memakai `ThreeGeoPlay` dan tile `https://tiles.openfreemap.org/planet`, berpusat di Sarinah-Thamrin (dengan pilihan titik awal pesisir Ancol). Jalan, air, tutupan lahan dan footprint bangunan datang dari tile peta; halaman menggambar beberapa detail tambahan secara lokal. Jangkauan tile mengikuti `renderDistance` (5 desktop, 3 layar kecil), bukan pemuatan dunia seluruh Indonesia.

POI dibaca dari [jakarta-pois.json](../game/public/data/jakarta-pois.json), bukan dari panggilan live per frame:

- Sumber: OpenStreetMap melalui Overpass API; atribusi ODbL tercantum di metadata.
- Snapshot OSM: `2026-07-24T11:04:51Z`; pengambilan file: `2026-12-03T13:03:21Z`.
- Total 3.734 rekaman dalam bbox Jakarta (`-6.24,-6.14,106.785,106.865`).
- UI dan model POI menampilkan posisi/nama dari data, tetapi bentuk model dan siklus lampu lalu lintas adalah simulasi. Siklus hijau/kuning/merah bukan keadaan sinyal aktual.

Mode pesisir memakai titik awal Ancol tetapi menggunakan file POI Jakarta yang sama. HUD saat ini memberi keterangan cakupan yang dapat terbaca sebagai Jakarta Pusat; label cakupan harus diperjelas sebelum data dipakai untuk mengklaim wilayah tertentu.

### Snapshot Godot pembanding

`godot/nusantara-prototype/` memiliki snapshot OSM area Sarinah-Thamrin tersendiri, bukan data runtime web. Metadata file `data/jakarta-sarinah.json` mencatat pengambilan `2026-12-04T03:37:13Z`, bbox sekitar 1,3 x 1,2 km, dan:

| Fitur OSM yang tersimpan | Jumlah |
|---|---:|
| Footprint bangunan | 2.748 |
| Jalan | 885 |
| Poligon lahan | 20 |
| Poligon air | 2 |
| Toko | 19 |
| Titik pohon | 27 |
| Crossing bertanda | 1 |
| Fitur jalan (lampu, sinyal, halte, bangku) | 52 |

Di antara 2.748 bangunan, 164 memiliki tag tinggi atau jumlah lantai, 3 memiliki tag warna dan 0 memiliki tag material. Angka ini mengukur tag pada snapshot, bukan kelengkapan/ketepatan lapangan. Data dan geometri ini hanya untuk prototipe pembanding, bukan pengganti tile web.

## Pemisahan fakta, estimasi, dan seni

| Kelas | Contoh dalam repo | Klaim yang layak |
|---|---|---|
| Data terpetakan (sumber OSM) | ID, posisi/footprint, jalan, tag bangunan, POI, titik pohon pada snapshot | “Dipetakan di OSM pada snapshot/tanggal yang disebut.” Bukan otomatis survei lapangan atau data resmi pemerintah |
| Estimasi visual | Tinggi/lantai bila tag kosong; kelas/ukuran jalan berdasarkan kelas atau jumlah lajur; kepadatan pohon acak pada poligon hijau; collision footprint untuk objek yang tag detailnya tidak ada | “Estimasi prosedural dari tag/aturan renderer.” Jangan menyebutnya pengukuran |
| Aset artistik/prosedural | Fasad/jendela, palet warna, atap pilihan, model ikon toko, vegetasi procedural, landmark mesh, hotel NIKORA dan jalan internalnya | “Representasi visual buatan.” Tidak membuktikan bentuk, material, kondisi, atau tata letak interior bangunan nyata |
| Simulasi | Siklus warna sinyal, cuaca atau lalu lintas yang kelak dibuat | Label sebagai simulasi; jangan menyajikannya sebagai feed real-time |

Pada web, tinggi bangunan memakai tag bila tersedia dan fallback berbasis kelas/tingkat; bentuk atap dapat dipilih dari tag atau variasi deterministik; tekstur jendela dibuat dari tekstur prosedural. Vegetasi web ditempatkan secara deterministik di area landcover OSM, bukan pada koordinat pohon individual. Lebar jalan/marka dapat memakai `width`/`lanes`, lalu fallback kelas. Di Godot, hanya 27 titik pohon OSM yang tampil; tinggi/fasad masih memiliki estimasi dan detail prosedural.

Koordinat landmark yang diberi `verified=true` memiliki referensi sumber pada [nusantara-landmarks-data.js](../game/src/nusantara-landmarks-data.js), tetapi arah/orientasi beberapa bangunan di file yang sama masih dinyatakan belum dicek. Status koordinat tidak otomatis memverifikasi ukuran collider atau bentuk model.

## Provenance yang disarankan (belum menjadi skema)

Setiap paket peta/fitur global perlu menyimpan:

```text
source, source_id, source_url, license, attribution,
retrieved_at, source_timestamp, bbox_or_region,
geometry, original_tags, verification_class, confidence,
render_method, data_version
```

`verification_class` sebaiknya terbatas pada nilai eksplisit seperti `mapped`, `estimated`, `artistic`, dan `simulated`. Sediakan atribusi yang terlihat pada UI serta mekanisme memperbarui snapshot secara terukur. Jangan menggabungkan OSM dengan sumber lain tanpa memeriksa lisensi, attribution, batas redistribusi, cakupan, datum/koordinat, dan tanggal.

## Perluasan yang direkomendasikan

1. Tetapkan sumber dan syarat lisensi untuk setiap negara/wilayah; coverage OSM tidak seragam dan atributnya bervariasi.
2. Tentukan format tile dunia yang stabil, sistem koordinat, versi data, cache, serta kebijakan pembaruan sebelum menambah wilayah.
3. Simpan geometri OSM dan overlay game secara terpisah agar klaim sumber tetap jelas.
4. Untuk bangunan yang kosong tag, pilih satu kebijakan estimasi yang dapat ditampilkan/dinonaktifkan; jangan menutupi kurangnya data dengan kepastian visual palsu.
5. Verifikasi setiap area pertama dengan sampel terukur, atribusi, inspeksi visual, dan uji performa pada perangkat target.

Belum ada data seluruh Indonesia atau seluruh negara, sistem validasi lapangan, atau feed real-time lalu lintas/cuaca yang terhubung ke dunia Nusantara. Pembagian wilayah, kandidat sumber, dan pipeline Jakarta sebagai templat direncanakan dalam [rencana cakupan wilayah Indonesia](./INDONESIA_REGION_PLAN.md); dokumen itu tidak menambah coverage maupun mengklaim data baru tersedia.
