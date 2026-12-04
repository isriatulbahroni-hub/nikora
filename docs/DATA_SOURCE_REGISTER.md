# Register Sumber Data Jakarta

- **Status:** audit sumber dan rencana verifikasi; bukan izin penggunaan dan belum ada dataset baru yang diunduh atau dipasang ke game.
- **Tanggal pemeriksaan:** 4 Desember 2026.
- **Area pembanding:** bbox Sarinah–Thamrin yang tercatat pada snapshot OSM lokal.

## Aturan penerimaan

Dataset hanya masuk daftar **layak dipakai** bila sumber, pemilik, versi/tanggal, CRS/resolusi, lisensi, atribusi, penggunaan di game publik, dan distribusi lintas negara dapat ditentukan untuk dataset yang persis sama. Jika lisensi atau izin belum jelas, dataset tidak boleh diunduh untuk dimasukkan ke game atau didistribusikan; statusnya dicatat sebagai belum lolos, bukan sebagai sumber yang disetujui.

Data resmi pemerintah Indonesia adalah prioritas untuk wilayah Indonesia. OSM melengkapi detail yang tidak tersedia pada sumber resmi, sedangkan estimasi/aset artistik hanya mengisi celah dan wajib diberi label. Data yang terbit pada portal resmi tetap memerlukan pemeriksaan lisensi dan izin penggunaan per dataset.

## Dataset dengan hak pakai yang dapat diverifikasi

Belum ada dataset geospasial pemerintah Indonesia yang lolos semua pemeriksaan hak pakai untuk dimasukkan ke game publik dan distribusi internasional dalam audit ini. Satu produk global berikut memiliki lisensi eksplisit; ia **bukan** pengganti data resmi Indonesia dan hanya dapat menjadi pelengkap setelah diekstrak serta diuji.

| Dataset | Pemilik/penerbit | URL dan versi/tanggal | Lisensi dan penggunaan | CRS/resolusi | Status |
|---|---|---|---|---|---|
| ESA WorldCover 10 m 2021 v200 | ESA WorldCover project/consortium; produk memuat data Sentinel Copernicus yang diproses oleh konsorsium | [Halaman akses resmi](https://esa-worldcover.org/en/data-access); [DOI v200](https://doi.org/10.5281/zenodo.7254221). Tahun referensi 2021, versi algoritma v200; berkas Jakarta belum diunduh. | CC BY 4.0. **Game publik:** lisensi mengizinkan penggunaan dengan atribusi dan penandaan perubahan. **Distribusi lintas negara:** lisensi mengizinkan redistribusi dengan syarat yang sama; bukan data BIG. Kepatuhan regulasi geospasial Indonesia untuk pemakaian produk di game belum ditinjau, jadi belum disetujui untuk rilis. Atribusi produk harus mengikuti teks di halaman sumber. | Resolusi nominal raster kelas tutupan lahan 10 m. **CRS/datum dan tile scheme untuk produk peta 2021 belum diverifikasi dari berkas produk yang akan dipakai**; periksa metadata GeoTIFF sebelum pemrosesan. | **Lisensi/metadata produk terverifikasi;** tile lokal, tanggal pengambilan, CRS berkas, review regulasi, dan kecocokan Sarinah–Thamrin belum diverifikasi. Tidak dipakai sebagai data resmi pemerintah Indonesia. |

### Register pembanding OSM (bukan data resmi)

| Dataset | Pemilik/penerbit | URL dan versi/tanggal | Lisensi dan penggunaan | CRS/resolusi | Status |
|---|---|---|---|---|---|
| Snapshot OSM Sarinah–Thamrin dalam repository | Kontributor OpenStreetMap; diambil melalui OpenStreetMap API | File pembanding: [jakarta-sarinah.json](../godot/nusantara-prototype/data/jakarta-sarinah.json). Pengambilan `2026-12-04T03:37:13.945Z`; metadata tidak mencatat replication sequence/extract version OSM. | ODbL 1.0. **Game publik dan distribusi lintas negara:** lisensi mengizinkan penggunaan jika atribusi, ketentuan ODbL untuk database turunan, dan kewajiban share-alike yang relevan dipenuhi. Ini bukan izin atas tile provider atau penilaian persetujuan regulator Indonesia yang mungkin berlaku. | API sumber memakai koordinat geografis; file menyimpan geometri pada meter lokal sekitar origin `(-6.1877, 106.823)` dan tidak mencatat CRS/EPSG hasil secara eksplisit. Bbox sumber `(-6.1932, 106.8168, -6.1822, 106.8292)`. | Snapshot dan atribusi diperiksa. CRS hasil, versi data OSM persis, serta kecocokan dengan tile runtime web belum diverifikasi. |

Halaman [nusantara.html](../game/nusantara.html) mengambil vector tile OpenFreeMap berbasis OSM saat runtime; tile provider dan syarat penyimpanan/cache-nya terpisah dari lisensi data OSM. Jumlah di bawah adalah hitungan snapshot pembanding dalam repository, **bukan** hitungan pasti tile yang sedang dimuat halaman web.

## Sumber pemerintah yang belum lolos gerbang lisensi

Tabel ini adalah catatan pemeriksaan portal, **bukan register dataset yang disetujui**. Tidak ada dataset yang lisensinya tidak jelas dimasukkan ke daftar layak pakai. Kolom `N/A` berarti belum ada dataset spesifik yang dipilih, sehingga versi, tanggal snapshot, CRS, dan resolusi tidak boleh ditebak.

| Instansi/portal yang ditinjau | Dataset terdaftar | Pemilik dan URL | Versi/tanggal, lisensi, CRS/resolusi | Game publik / lintas negara | Status dan tindakan |
|---|---|---|---|---|---|
| BIG / referensi geospasial Indonesia | Tidak ada | BIG; [portal BIG](https://www.big.go.id/) | N/A; belum ada item geospasial spesifik dengan lisensi dan metadata penggunaan yang diverifikasi. | **Belum boleh dimasukkan** sampai dataset, lisensi, dan persetujuan untuk penggunaan game dipastikan. Penyebarluasan data geospasial BIG dalam hubungan luar negeri, termasuk transaksi bisnis internasional, perlu persetujuan BIG. | **Belum terverifikasi/tidak diadopsi.** Tentukan dataset dan ajukan pemeriksaan/persetujuan sebelum mengambil atau menerbitkan data. Lihat berita [ANTARA, 3 Desember 2026](https://www.antaranews.com/berita/5895407/big-luncurkan-sistem-penyebarluasan-data-geospasial-ke-luar-negeri). |
| BPS DKI Jakarta / statistik wilayah | Tidak ada | BPS; [BPS](https://www.bps.go.id/) dan [BPS DKI Jakarta](https://jakarta.bps.go.id/) | N/A; belum ada tabel/publikasi spesifik beserta izin penggunaan ulang yang diverifikasi untuk game. Statistik biasanya agregat, bukan footprint bangunan/jalan. | **Belum boleh dimasukkan** ke game publik atau distribusi lintas negara sampai hak pakai dataset persisnya dikonfirmasi. | **Belum terverifikasi/tidak diadopsi.** Pilih tabel agregat yang relevan hanya setelah ketentuan kutip, reproduksi, periode, unit statistik, dan redistribusi jelas. |
| BMKG / prakiraan cuaca terbuka | Tidak ada dataset yang diadopsi | BMKG; [dokumentasi prakiraan cuaca terbuka](https://data.bmkg.go.id/prakiraan-cuaca/) | Dokumentasi halaman diperbarui 3 September 2025; prakiraan 3 hari, 8 waktu per hari, pembaruan dua kali sehari; atribusi BMKG wajib dan batas 60 request/menit/IP. Lisensi eksplisit untuk redistribusi produk game tidak ditemukan. CRS N/A; cakupan dinyatakan dengan kode administrasi desa/kelurahan tingkat IV, bukan geometri. | **Belum boleh direkam atau didistribusikan** dalam game publik/lintas negara sampai lisensi eksplisit dan ketentuan penggunaan API dipastikan. | **Akses/schema terdokumentasi; hak pakai belum terverifikasi; tidak diadopsi.** Informasi API dicatat sebagai hasil pemeriksaan, bukan izin penggunaan. |
| BNPB / InaRISK | Tidak ada | BNPB; [InaRISK](https://inarisk.bnpb.go.id/) | N/A; layer, versi, lisensi, tanggal, CRS/datum, dan resolusi data Jakarta yang dapat dipakai ulang belum diverifikasi. | **Belum boleh dimasukkan** sebelum produk dan izin penggunaan/redistribusi ditetapkan. | **Belum terverifikasi/tidak diadopsi.** Minta metadata dan hak distribusi untuk layer spesifik. |
| Pemerintah Provinsi DKI Jakarta / Satu Data Jakarta | Tidak ada | Pemprov DKI Jakarta; [Satu Data Jakarta](https://satudata.jakarta.go.id/) | N/A; lisensi dan kelengkapan metadata harus diperiksa pada record dataset individual; tidak ada item spesifik yang lolos pemeriksaan ini. | **Belum boleh dimasukkan** sampai metadata lisensi record, hak penggunaan game publik, dan distribusi lintas negara jelas. | **Portal teridentifikasi; dataset dan lisensi belum terverifikasi/tidak diadopsi.** |

Penyebarluasan data geospasial BIG ke pihak asing harus melalui persetujuan BIG sesuai ketentuan yang berlaku, termasuk ketika konteksnya kerja sama atau transaksi bisnis internasional. Berita ANTARA menyebut Sistem Pemberian Persetujuan Penyebarluasan Data Geospasial dan Informasi Geospasial dalam Hubungan Luar Negeri serta sosialisasi Peraturan BIG Nomor 1/2026. Sebelum distribusi internasional, tinjau peraturan dan dapatkan persetujuan untuk dataset yang akan digunakan; catatan ini bukan pendapat hukum.

## Perbandingan data OSM Sarinah–Thamrin

### Batas dan hasil hitung snapshot

Snapshot lokal bertanggal `2026-12-04T03:37:13.945Z` memiliki bbox `south=-6.1932, west=106.8168, north=-6.1822, east=106.8292`. File tersebut berada di prototipe Godot pembanding dan bukan paket data runtime web.

| Fitur OSM dalam bbox | Jumlah | Kelengkapan tag yang terukur |
|---|---:|---|
| Footprint bangunan | 2.748 | 164 memiliki `height` atau `building:levels` (5,97%); 177 bernama; 3 memiliki tag warna; 0 memiliki `building:material`. Sebanyak 2.584 tidak memiliki `height`/`building:levels`. |
| Jalan | 885 | 885 memiliki `highway`; 344 bernama; 668 memiliki `surface`; 329 memiliki `lanes`; 296 memiliki `width`; 23 memiliki tag `sidewalk`. Ketiadaan tag bukan bukti bahwa atribut tersebut tidak ada di lapangan. |
| Poligon lahan | 20 | 7 `commercial`, 6 `grass`, 4 `residential`, 2 `natural=wood`, 1 `retail`. |
| Poligon air | 2 | — |
| Titik pohon | 27 | Titik yang dipetakan, bukan inventaris seluruh pohon. |
| Crossing bertanda | 1 | — |
| Fitur jalan (lampu, sinyal, halte, bangku) | 52 | Kategori menurut parser snapshot. |
| Toko | 19 | Subset toko pada snapshot, bukan seluruh POI Jakarta. |

### Cocok, berbeda, dan kosong

- **Cocok:** belum ada kecocokan spasial resmi-versus-OSM yang dapat dinyatakan. Dalam pemeriksaan ini, **0 dataset geospasial resmi Indonesia** lolos gerbang lisensi dan tersedia sebagai layer pembanding lokal. Karena itu **0 pasangan fitur** diuji; persentase cocok tidak dapat dihitung.
- **Berbeda:** belum ada angka selisih geometri yang valid. BPS berupa statistik agregat, BMKG berupa prakiraan waktu/lokasi berkode administrasi, InaRISK berupa layer risiko, dan ESA WorldCover berupa kelas raster 10 m; kelas-kelas ini tidak setara satu-per-satu dengan footprint gedung, garis jalan, atau POI OSM. ESA belum diproses pada bbox ini.
- **Kosong di paket pembanding:** tidak ada layer batas administrasi, kode/nama resmi wilayah, atau versi batas resmi. Tidak ada footprint/jaringan jalan resmi berlisensi yang dapat di-overlay. Ini berarti kosong pada paket uji, bukan bukti bahwa instansi tidak mempunyai datanya.
- **Celah atribut OSM terukur:** 94,03% footprint tidak memiliki `height`/`building:levels`; 99,89% tidak memiliki tag warna; 100% tidak memiliki `building:material`; 61,13% ruas jalan tidak memiliki `name`; 24,52% tidak memiliki `surface`; 62,82% tidak memiliki `lanes`; 66,55% tidak memiliki `width`; dan 97,40% tidak memiliki tag `sidewalk`. Nilai kosong harus tetap kosong atau menjadi estimasi berlabel, bukan diisi sebagai fakta.

Perbandingan fitur yang sungguh-sungguh cocok membutuhkan dataset resmi yang spesifik, berlisensi/berizin, versi dan geometri diketahui, serta extent yang sama. Setelah ada dataset tersebut, hitung irisan geometri/nearest-feature dengan toleransi spasial yang ditetapkan, lalu laporkan jumlah pasangan cocok, tidak cocok, hanya-OSM, dan hanya-sumber-resmi. Jangan menafsirkan “belum dibandingkan” sebagai “sama” atau “tidak ada perbedaan”.

## Pola sumber dan pembaruan per negara/wilayah

Setiap negara memakai sumber resmi yurisdiksinya sendiri untuk nama, kode, hierarki administratif, dan batas. Jangan menjadikan daftar provinsi Indonesia, OSM, atau dataset global sebagai pengganti sumber resmi negara lain. OSM boleh melengkapi detail setelah hak pakai dan atribusi ditinjau; estimasi/aset artistik hanya mengisi celah dan diberi label.

Setiap paket wilayah perlu mencatat paling sedikit:

- kode negara serta nama resmi lokal dan sumber yang menerbitkannya;
- ID internal wilayah yang stabil, terpisah dari kode administratif yang dapat berubah;
- tingkat administrasi, kode dan nama resmi, batas geometri, CRS/datum, serta tanggal efektif mulai/akhir;
- pemilik dataset, ID/judul dataset, URL, versi/edisi, tanggal publikasi/pengambilan, lisensi, atribusi, izin publikasi dan persetujuan lintas negara;
- checksum data sumber, versi hasil normalisasi, tingkat provenance, dan referensi ke versi sebelumnya/berikutnya.

### Siklus pembaruan

1. **Temukan rilis resmi baru** dari instansi yang sama; verifikasi bahwa negara, wilayah, tingkat administrasi, tanggal efektif, lisensi, dan syarat distribusinya sesuai.
2. **Ambil ke staging dan simpan immutable.** Jangan menimpa snapshot aktif. Simpan versi, tanggal, parameter pengambilan, checksum, CRS, dan bukti izin.
3. **Bandingkan dengan versi aktif.** Hitung fitur baru/dihapus/berubah, perubahan kode/nama, luas/pergeseran batas, perubahan CRS, serta perubahan provenance. Buat crosswalk kode lama–baru jika administrasi berubah; jangan mengasumsikan ID/kode lama tetap berlaku.
4. **Validasi data dan dampak game.** Periksa geometri, coverage, sampel kontrol, POI/footprint terkait, rendering, collision, routing, dan pengaruh pada pemain/properti. Konflik lisensi atau perubahan geometri yang besar memerlukan review pemilik.
5. **Terbitkan sebagai versi region baru** hanya setelah persetujuan; pertahankan snapshot dan manifest lama untuk audit serta rollback. Klien mengambil manifest versi aktif dan cache diinvalidasi secara terukur.
6. **Rollback bila perlu.** Kembalikan pointer versi region ke paket terdahulu tanpa menghapus audit trail; jangan mencampur boundary berbeda dalam satu transaksi/kepemilikan.

Rancangan ini tidak menetapkan format database/API atau mengubah sistem saat ini. Ia menjadi gate perencanaan sebelum pipeline wilayah dibangun.

## Referensi

- [Rencana cakupan wilayah Indonesia](./INDONESIA_REGION_PLAN.md)
- [Desain dunia global dan provenance](./GLOBAL_WORLD_DESIGN.md)
- [Arsitektur induk](./MASTER_ARCHITECTURE.md)
- [Lisensi OpenStreetMap](https://www.openstreetmap.org/copyright)
- [Akses data dan lisensi ESA WorldCover](https://esa-worldcover.org/en/data-access)
- [Dokumentasi prakiraan cuaca terbuka BMKG](https://data.bmkg.go.id/prakiraan-cuaca/)
- [ANTARA tentang persetujuan penyebarluasan geospasial ke luar negeri](https://www.antaranews.com/berita/5895407/big-luncurkan-sistem-penyebarluasan-data-geospasial-ke-luar-negeri)
