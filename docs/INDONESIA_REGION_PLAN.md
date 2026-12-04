# Rencana Cakupan Wilayah Indonesia

- **Status:** rencana tahap 2; belum ada kode, pipeline, atau data wilayah baru yang dibuat.
- **Tanggal:** 4 Desember 2026.
- **Fondasi yang dipertahankan:** halaman Nusantara web, Three.js, OSM, kamera, kontrol, HUD, POI, dan modul renderer yang sudah ada.

Dokumen ini merencanakan perluasan bertahap dari Jakarta ke seluruh Indonesia. Pembagian di bawah adalah urutan kerja, bukan klaim bahwa wilayah tersebut sudah tersedia, terpetakan lengkap, atau terverifikasi di dalam game. Sasaran kualitas visual adalah dunia open-world yang kaya dan meyakinkan; “seperti GTA” merupakan aspirasi mutu, bukan janji kesetaraan teknis atau izin memakai aset GTA.

## 1. Pembagian wilayah

Gunakan hirarki sumber administratif resmi untuk kode dan batas, lalu kelompokkan provinsi ke dalam paket kerja agar tim dapat meluncurkan serta memvalidasi dunia sedikit demi sedikit.

| Paket kerja geografis | Provinsi yang dikelompokkan untuk perencanaan |
|---|---|
| Jakarta dan sekitarnya | Jakarta, Banten, Jawa Barat |
| Jawa Tengah dan Timur | Jawa Tengah, DI Yogyakarta, Jawa Timur |
| Sumatra | Aceh, Sumatera Utara, Sumatera Barat, Riau, Jambi, Sumatera Selatan, Bengkulu, Lampung, Kepulauan Bangka Belitung, Kepulauan Riau |
| Bali dan Nusa Tenggara | Bali, Nusa Tenggara Barat, Nusa Tenggara Timur |
| Kalimantan | Kalimantan Barat, Kalimantan Tengah, Kalimantan Selatan, Kalimantan Timur, Kalimantan Utara |
| Sulawesi | Sulawesi Utara, Sulawesi Tengah, Sulawesi Selatan, Sulawesi Tenggara, Gorontalo, Sulawesi Barat |
| Maluku | Maluku, Maluku Utara |
| Papua | Papua, Papua Barat, Papua Selatan, Papua Tengah, Papua Pegunungan, Papua Barat Daya |

Pengelompokan ini mencakup 38 nama provinsi yang digunakan untuk menyusun rencana, tetapi bukan pengganti daftar, kode, nama hukum, atau batas wilayah yang berlaku. Saat ingest, sistem harus membaca versi administrasi resmi yang dipilih, menyimpan kode serta tanggal berlakunya, dan mencatat perubahan batas/nama sebagai versi data baru. Jangan menjadikan daftar di dokumen ini sebagai geometri atau sumber otoritatif.

### Urutan perluasan yang disarankan

1. **Jakarta pilot:** pilih satu area terukur di halaman Nusantara yang sudah ada; mulai dari Sarinah–Thamrin dan tetapkan apakah Ancol termasuk uji yang sama atau paket terpisah.
2. **Kontinuitas metropolitan:** perluas ke area yang tersambung secara geografis di Jakarta, Banten, dan Jawa Barat. Jangan menganggap seluruh provinsi otomatis siap hanya karena sebagian kota sudah memiliki data.
3. **Jawa:** validasi kota/kabupaten dan koridor antarkota secara bertahap, lalu wilayah lain di Jawa.
4. **Bali–Nusa Tenggara, Sumatra, Kalimantan, Sulawesi, Maluku, dan Papua:** prioritaskan tiap kota/koridor berdasarkan kelengkapan data, nilai gameplay, hak penggunaan, dan kemampuan perangkat; urutan dapat berubah setelah audit sumber.
5. **Negara lain:** baru setelah pipeline, provenance, lisensi, dukungan perubahan batas, dan operasi regional terbukti pada beberapa wilayah Indonesia.

Pembagian penyimpanan dan streaming tidak harus sama dengan pembagian provinsi. Gunakan region untuk kepemilikan data dan pengelolaan, lalu pecah render/runtime menjadi sel atau tile berukuran terukur. Simpan koordinat geografis sumber secara terpisah dari koordinat lokal renderer. Pilihan proyeksi, ukuran sel, dan format paket harus diputuskan setelah uji akurasi jarak, batas tile, performa, serta kebutuhan lintas zona.

## 2. Sumber data dan aturan provenance

Ikuti [register sumber data Jakarta](./DATA_SOURCE_REGISTER.md) untuk dataset yang telah diperiksa. Urutan prioritas tiap negara adalah data resmi pemerintah negara itu, OSM sebagai pelengkap detail, lalu estimasi/aset artistik hanya untuk celah dan wajib diberi label. Jangan mengasumsikan satu portal mencakup atau mengizinkan semua penggunaan. Ketersediaan endpoint, versi, syarat unduh, atribusi, cache, modifikasi, dan redistribusi wajib diperiksa sebelum suatu sumber masuk ke build atau deployment.

| Kebutuhan | Sumber yang dipertimbangkan | Batas dan pemeriksaan wajib |
|---|---|---|
| Batas wilayah dan referensi geospasial | Badan Informasi Geospasial (BIG) dan produk/data administratif pemerintah yang relevan; gunakan kode/nama administratif resmi yang berlaku | Pilih dataset dan skala yang sesuai; rekam tanggal, CRS/datum, versi, pemilik, syarat akses dan redistribusi. Jangan menurunkan batas resmi hanya dari peta web. |
| Jalan, footprint bangunan, POI, fasilitas dan transit | OpenStreetMap (OSM) untuk cakupan detail yang tersedia | OSM adalah kontribusi komunitas, bukan survei lapangan atau otomatis data pemerintah. Ikuti ODbL, atribusi, dan kewajiban berbagi-alike yang relevan; simpan snapshot/query dan tanggal. Kelengkapan berbeda per lokasi. |
| Dataset kota Jakarta | [Satu Data Jakarta](https://satudata.jakarta.go.id/) dan publikasi instansi pemilik data | Setiap dataset perlu pemeriksaan pemilik, metadata, tanggal, lisensi, cakupan, serta batas pemakaian sendiri. Jangan menganggap semua file pada portal memiliki izin redistribusi yang sama. |
| Populasi dan konteks sosial-ekonomi | Badan Pusat Statistik (BPS), pada tingkat agregat wilayah dan periode yang tersedia | Gunakan statistik agregat untuk konteks simulasi; jangan mengambil atau menyimpulkan identitas/perilaku individu. Simpan unit, periode referensi, dan metode agregasi. |
| Elevasi dan tutupan lahan | Produk BIG yang sesuai; ESA WorldCover sebagai pelengkap global | ESA WorldCover menyediakan produk 2020/2021 resolusi 10 m; versi/tahun bukan kondisi saat ini. Periksa lisensi produk, resolusi, akurasi, datum, dan kesesuaian sebelum dipakai untuk detail kota. |
| Cuaca dan peringatan | Data Terbuka BMKG | Feed atau prakiraan harus diberi waktu berlaku dan sumber; jangan menyajikan data terlambat sebagai kondisi langsung. Tentukan apakah game memakai data historis, prakiraan, atau cuaca fiktif. |
| Bahaya bencana | InaRISK/BNPB dan sumber resmi terkait | Gunakan sebagai konteks/risk layer dengan versi serta skala yang dinyatakan, bukan simulasi kejadian aktual. Periksa akses, lisensi, resolusi, dan disclaimer. |

Tautan referensi awal:

- [ANTARA, 3 Desember 2026: BIG luncurkan sistem penyebarluasan data geospasial ke luar negeri](https://www.antaranews.com/berita/5895407/big-luncurkan-sistem-penyebarluasan-data-geospasial-ke-luar-negeri) — penyebarluasan data geospasial BIG dalam hubungan luar negeri, termasuk transaksi bisnis internasional, perlu persetujuan BIG. Periksa persetujuan dan kewajiban dataset sebelum rilis publik/lintas negara; jangan menganggap semua data dapat dipublikasikan bebas.
- [OpenStreetMap copyright dan lisensi](https://www.openstreetmap.org/copyright) — ODbL, atribusi, dan panduan penggunaan data.
- [Satu Data Jakarta](https://satudata.jakarta.go.id/) dan [BPS](https://www.bps.go.id/) — portal kandidat; ketersediaan dataset dan syaratnya harus diperiksa satu per satu.
- [Data Terbuka BMKG](https://data.bmkg.go.id/) — prakiraan, gempabumi, dan peringatan dini yang tersedia.
- [InaRISK BNPB](https://inarisk.bnpb.go.id/) — kandidat referensi risiko bencana; validasi metadata dan ketentuan layer sebelum integrasi.
- [ESA WorldCover: akses data](https://esa-worldcover.org/en/data-access) — produk land-cover 2020/2021; bukan data detail bangunan atau kondisi real-time.

Data geospasial yang dipakai dalam game perlu memiliki manifest minimal berisi `source`, `source_id`, `source_url`, `license`, `attribution`, `retrieved_at`, `source_timestamp`, `region`, `CRS/datum`, `original_tags`, `version`, `verification_class`, dan metode transformasi/render. Pisahkan:

- **Mapped/source data:** geometri atau tag sebagaimana tersedia pada sumber dan tanggal snapshot.
- **Official-source data:** data yang diterbitkan instansi; status sumber resmi tidak otomatis berarti setiap detail telah diverifikasi di lapangan atau bebas redistribusi.
- **Estimated:** detail visual yang diturunkan dari tag atau aturan, misalnya tinggi bangunan saat tag tinggi tidak tersedia.
- **Artistic:** aset/prosedur artistik untuk variasi fasad, material, pohon, interior, dan dekorasi.
- **Simulated:** cuaca, lalu lintas, sinyal, ekonomi, kejadian atau aktivitas NPC yang dibuat game.

Tampilkan kategori yang relevan kepada pemain/pengelola dan jangan mengubah estimasi menjadi fakta dengan gaya visual yang meyakinkan. Lisensi data map terpisah dari lisensi tile provider, aset 3D, tekstur, font, audio, dan avatar; simpan pemeriksaan tiap kategori secara terpisah. Hindari scraping atau menyimpan ulang tile jika syarat layanan provider belum mengizinkan.

## 3. Pipeline satu wilayah — Jakarta sebagai templat

Pipeline berikut adalah rancangan. Ia tidak mengubah alur Nusantara yang sekarang dan tidak menjanjikan bahwa semua tahap dapat otomatis. Jakarta dijadikan templat supaya cara ingest, provenance, kualitas visual, dan pengukuran dapat diulang untuk wilayah berikutnya.

1. **Tetapkan scope dan baseline.** Tentukan batas area, entry point Nusantara yang dipakai, perangkat/browser uji, snapshot build, kontrol/kamera/HUD yang harus tetap bekerja, serta skenario perjalanan tetap. Catat area pilot dan keterbatasan coverage sebelum memilih ekspansi.
2. **Daftarkan dan setujui sumber.** Buat daftar layer dan pemiliknya; simpan URL, versi, tanggal, lisensi, atribusi, batas penggunaan/redistribusi, CRS, resolusi, serta persetujuan yang diperlukan. Jika ketentuan tidak jelas, jangan masukkan layer itu.
3. **Ambil snapshot yang dapat direproduksi.** Simpan waktu pengambilan, extent, query/parameter, versi sumber, checksum, dan respons/metadata yang diizinkan. Bedakan data mentah yang tidak diubah dari hasil normalisasi.
4. **Validasi geometri dan kelengkapan.** Periksa CRS, geometri kosong/tidak valid, duplikasi ID, extent anomali, gap/overlap, rentang koordinat, jumlah fitur per kelas, serta perubahan besar terhadap snapshot sebelumnya. Laporkan kelengkapan tag; jangan mengisi gap dengan klaim data terverifikasi.
5. **Normalisasi dan beri provenance.** Pertahankan source ID dan tag asli; standardisasi kategori untuk renderer tanpa menghapus nilai sumber. Tandai `mapped`, `official-source`, `estimated`, `artistic`, atau `simulated`; rekam konversi koordinat dan versi skema paket.
6. **Bangun paket wilayah.** Turunkan data peta menjadi paket yang dapat di-stream: batas region, jalan, bangunan, air, lahan, POI, serta indeks/metadata. Pisahkan geometri sumber dari overlay game dan aset artistik. Jangan membuat satu scene seluruh Indonesia di memori.
7. **Buat visual bertingkat.** Pertahankan posisi dan footprint yang tersedia dari sumber; gunakan LOD dan variasi fasad/atap/material yang dianggarkan. Tandai properti yang merupakan estimasi. Detail artistik tidak boleh menggeser footprint sumber atau menyiratkan bahwa interior/tekstur berasal dari survei.
8. **Uji perilaku dan tampilan.** Verifikasi posisi geografis pada landmark sampel, batas tile, collision, jalan/kontrol, kamera, HUD, POI, loading, perpindahan area, atribusi, dan label provenance. Lakukan review visual pada desktop serta perangkat rendah/mobile.
9. **Terbitkan versi yang dapat dipulihkan.** Paket hanya siap setelah laporan coverage, daftar lisensi, hasil uji, dan persetujuan tersedia. Versikan paket dan manifest; siapkan rollback ke paket sebelumnya dan mekanisme invalidasi cache.
10. **Ulangi dengan pembelajaran.** Catat perbaikan pipeline, biaya ukuran paket, bottleneck frame-time, isu data, dan keputusan yang belum selesai sebelum menambah wilayah.

### Artefak keluaran tiap wilayah

- batas dan kode wilayah berversi;
- manifest sumber, atribusi, lisensi, tanggal, CRS dan persetujuan;
- paket geometri serta overlay yang terpisah;
- laporan coverage/tag dan daftar estimasi;
- hasil inspeksi peta dan regression checklist untuk halaman Nusantara;
- benchmark browser/perangkat dengan konfigurasi yang dapat diulang;
- versi publikasi dan prosedur rollback.

## 4. Rencana visual open-world

Prioritaskan kesan dunia yang hidup melalui detail konsisten, bukan kepadatan objek tanpa dasar. Urutan visual pilot:

1. **Bentuk kota dan skala:** utamakan footprint/posisi dari sumber resmi yang sudah disetujui; OSM hanya melengkapi bagian yang tidak tersedia. Samakan tinggi kamera, skala jalan, gedung, trotoar, dan horizon. Tinggi tanpa tag tetap estimasi.
2. **Arsitektur:** variasikan tipe bangunan menurut kelas/tag dan konteks kawasan; tambah fasad, jendela, balkon/kanopi, atap, signage, AC dan detail kecil sebagai aset prosedural/artistik yang tidak mengubah footprint. Hindari duplikasi pola yang kentara.
3. **Jalan dan ruang publik:** tingkatkan material aspal, marka, trotoar, curb, drainase, zebra crossing dan halte secara bertahap. Detail fasilitas jalan hanya disebut data nyata jika memang bersumber; jika tidak, label sebagai estimasi atau aset artistik.
4. **Vegetasi dan air:** ikuti geometri landcover/air yang tersedia; batasi jumlah foliage menurut LOD dan perangkat. Spesies, kerapatan, shoreline detail, serta kondisi musiman adalah estimasi kecuali ada sumber yang sesuai.
5. **Cahaya dan atmosfer:** mulai dari pencahayaan matahari, palet material yang konsisten, kabut/jarak pandang, dan bayangan terukur. Ambient occlusion, pantulan, hujan, dan siklus siang-malam ditambahkan hanya bila budget GPU dan lisensi/aset mendukung.
6. **Mobilitas:** kendaraan dan traffic adalah simulasi kecuali feed/data otoritatif secara khusus tersedia. Integrasi avatar manusia ditunda atas arahan pemilik proyek dan tidak termasuk pekerjaan tahap ini.
7. **Suara dan detail interaktif:** rencanakan ambience lokal dan interaksi sederhana setelah sumber audio, aksesibilitas, moderasi, serta biaya performa ditinjau.

Jangan menyalin model, tekstur, karakter, misi, signage atau aset berhak cipta dari GTA. Gunakan aset original atau berlisensi yang terdokumentasi.

## 5. Lima tingkat grafis dan benchmark awal

Nama tier mengikuti rancangan grafis utama; pemilihan tier harus berdasarkan kemampuan perangkat dan pengukuran, bukan ukuran layar saja.

| Tier | Perangkat sasaran | Anggaran visual yang direncanakan |
|---|---|---|
| **ULTRA** | PC gaming kelas atas | Jarak pandang/LOD tertinggi, variasi material penuh, bayangan lebih baik, efek atmosfer dan ambient occlusion bila tersedia. Bukan target uji awal dan tidak memakai ray tracing sebagai syarat. |
| **HIGH** | PC menengah dengan GPU diskret | Detail serta jarak pandang tinggi tetapi dibatasi; bayangan dan efek pascaproses moderat; jumlah NPC/kendaraan lebih rendah daripada ULTRA. |
| **MEDIUM** | Laptop menengah atau GPU terintegrasi yang memadai | LOD dan jarak pandang moderat; tekstur dan bayangan lebih ringan; efek mahal dinonaktifkan atau dikurangi. |
| **LOW** | Laptop lama/GPU terintegrasi rendah, termasuk baseline Intel HD 520 dengan RAM 8 GB | Prioritas pada frame-time dan kestabilan: resolusi render/pixel ratio dibatasi, jarak pandang dan populasi rendah, LOD agresif, bayangan/AO/pasca-proses minimal atau mati. |
| **WEB** | Browser dan perangkat mobile | Paket awal ringan, material dan efek sederhana, streaming/caching terkontrol, batas memori ketat, fitur grafis bertingkat sesuai kapabilitas WebGL. Web bukan janji kualitas Ultra dan tetap memerlukan uji perangkat nyata. |

**Rencana uji awal LOW:** gunakan satu laptop Intel HD 520/RAM 8 GB yang dicatat model CPU, OS, driver, browser/versi, resolusi, mode daya, suhu awal, serta versi build-nya. Mulai dari 1280×720 pada rute/scene Jakarta tetap, setelah baseline scene yang ada direkam. Sasaran percobaan awal (belum terbukti): rata-rata minimal 30 FPS dan 1% low minimal 24 FPS selama sesi 10 menit tanpa crash, kehilangan konteks WebGL, atau paging berkepanjangan. Jika tidak tercapai, kurangi biaya render sebelum menambah detail.

Pada setiap run, rekam median dan p95 frame-time, FPS rata-rata/1% low, waktu sampai scene siap, jumlah draw call/mesh/tekstur bila tersedia, memori tab dan sistem yang dapat diobservasi, serta error/kegagalan. Ulangi setelah warm-up dan beberapa kali pada kondisi yang sama; bandingkan terhadap baseline, bukan screenshot saja. Target tersebut adalah ambang awal untuk dibahas dan diuji, bukan klaim performa yang sudah dicapai. Uji mobile dilakukan terpisah pada sedikitnya satu perangkat Android dan satu iOS yang disepakati; jangan menyimpulkan hasil mobile dari browser desktop.

Jangan mengaktifkan fitur mahal pada semua tier secara global. Sediakan preset aman, deteksi keterbatasan WebGL, fallback yang jelas, dan pilihan pengguna bila aman. LOD, culling, texture size/compression, resolusi render dan jumlah aktor harus diukur bersama supaya penghematan satu subsistem tidak menutupi bottleneck lain.

## 6. Urutan sistem kehidupan dengan server sebagai penentu

Semua sistem berikut adalah target desain, bukan fitur yang sekarang sudah tersedia. Fondasi server-authoritative harus dibangun sebelum menyimpan nilai atau kepemilikan yang berdampak pada pemain:

0. **Identitas, privasi, dan keselamatan:** definisikan akun/karakter virtual, consent, block/report, moderasi, retensi/penghapusan data, autentikasi dan izin. Jangan memasukkan data pribadi dunia nyata ke simulasi tanpa kebutuhan, dasar hukum, dan persetujuan.
1. **Kontrak server dan persistence:** klien mengirim intent; server memvalidasi identitas, jarak, aturan, rate, versi state dan izin; server menyimpan hasil serta event audit. Klien tidak menetapkan posisi final, saldo, inventory, kepemilikan, pekerjaan, atau hasil pemilu. Gunakan idempotensi, backup, observability, batas abuse dan pemulihan sebelum gameplay ekonomi.
2. **Gerak, interaksi, dan sosial:** mulai dari gerak multiplayer terbatas wilayah, chat/interaksi dengan safety tools, presence, reconnect dan moderation. Server ruang WebSocket yang ada adalah komponen terbatas; jangan menganggapnya sudah persistent atau global.
3. **Hunian dan pembangunan:** properti virtual, hak bangun, validasi batas/footprint, penyimpanan objek, konflik kepemilikan, serta aturan biaya. Jelaskan bahwa hak virtual tidak sama dengan sertifikat atau kepemilikan lahan nyata.
4. **Pendidikan, skill, dan pekerjaan:** progres skill, lamaran/penugasan, role pegawai dan gaji virtual. Otorisasi dan perubahan state selalu dijalankan server.
5. **Pertanian dan peternakan:** tanam/panen, input dan hasil produksi berdasarkan elapsed time di worker; jangan simulasikan setiap tanaman setiap frame. Jadwal dan hasil harus dapat direproduksi serta dapat diaudit.
6. **Usaha dan ekonomi simulasi:** usaha, persediaan, produksi, penjualan, perpajakan virtual, dan pasar dalam loop tertutup. Gunakan ledger server-side, transaksi atomik, limit anti-abuse dan pencatatan audit; pisahkan dari uang/pembayaran nyata.
7. **Transportasi dan perjalanan:** perjalanan antarkota/wilayah di Indonesia terlebih dahulu, lalu antarnegara sebagai simulasi virtual. Server memvalidasi rute, state perjalanan, akses dan batas region; sediakan konsistensi saat pemain berpindah server regional.
8. **Keluarga, komunitas, dan pemerintahan virtual:** hubungan/keluarga dengan consent, lalu pemilu dan jabatan virtual setelah identitas, moderasi, fairness, banding, privasi suara, audit dan aturan yurisdiksi game siap. Presiden/menteri/wali kota dalam game bukan jabatan resmi dan tidak memberi kewenangan nyata.

Urutan dapat disesuaikan setelah satu vertical slice disetujui. Tidak ada tahap yang boleh mempercayai nilai penting dari browser hanya karena UI mengunci tombol; server harus memeriksa setiap command dan menyimpan keputusan authoritative.

## 7. Risiko dan gerbang keputusan

| Risiko | Dampak | Mitigasi / gerbang |
|---|---|---|
| Lisensi, atribusi, batas cache/redistribusi, dan persetujuan distribusi geospasial lintas negara tidak jelas | Paket data atau deployment harus ditarik; risiko hukum dan biaya ulang | Persetujuan pemilik data dan review lisensi sebelum ingest/publikasi; simpan bukti dan aturan atribusi per layer. Jangan menganggap portal “terbuka” berarti unrestricted. |
| OSM dan dataset daerah tidak merata atau kedaluwarsa | Kota terlihat kosong atau salah; detail procedural memberi kesan kepastian palsu | Laporkan coverage/timestamp; bandingkan sampel; fallback diberi label estimated/artistic; pilih wilayah berdasarkan bukti coverage. |
| Batas administrasi, CRS, datum, dan zona proyeksi berubah atau tercampur | Posisi, routing, atau kepemilikan salah | Kunci versi boundary per paket; validasi transformasi dan landmark; jangan mencampur koordinat lokal dan geografis tanpa metadata. |
| Intel HD 520, perangkat seluler, atau browser berbeda tidak mampu merender scene | Stutter, crash, overheating, atau pengalaman tidak konsisten | Gunakan baseline scene tetap, tier LOW/WEB, profil CPU/GPU/memori, uji perangkat nyata, fallback dan regression budget sebelum ekspansi konten. |
| Visual prosedural dianggap hasil survei/fotogrametri | Menyesatkan pemain dan merusak kepercayaan | Pisahkan label mapped/official-source/estimated/artistic/simulated, dokumentasikan confidence dan tanggal, hindari klaim “data lapangan” tanpa proses verifikasi. |
| Dunia persisten dan ekonomi server-authoritative menambah kompleksitas/biaya | Kehilangan data, exploit, transaksi ganda, atau ketidaktersediaan | Mulai kecil; audit log, idempotensi, backup/restore, rate limit, threat review, load test dan rollback sebagai gerbang sebelum uang virtual/ownership. |
| Banyak wilayah aktif meningkatkan biaya data, CDN, storage, server, dan operasi | Anggaran dan reliabilitas tidak terkendali | Ukur ukuran paket, traffic, latensi, storage, proses update dan kapasitas pilot; keputusan provider/region menunggu data aktual. |
| NPC, chat, user-generated content dan politik virtual memunculkan penyalahgunaan | Pelecehan, manipulasi, kebingungan terhadap institusi nyata | Moderasi dan mekanisme laporan/block sejak awal interaksi; jabatan/pemilu diberi label fiktif, ada aturan, audit, banding, dan privacy review. |
| Data statistik/risiko/real-time disalahartikan atau mengungkap individu | Pelanggaran privasi dan klaim kondisi dunia nyata yang salah | Utamakan agregat; minimalkan retensi; timestamp dan disclaimer; tidak menyimpan atau mempublikasikan data pribadi. |
| Perubahan memperkenalkan regresi ke halaman Nusantara atau mencampur PR dengan Godot/F1 | URL, kontrol, build, atau fokus proyek rusak | Pertahankan Three.js dan halaman yang ada; satu PR per lingkup; tes halaman, build, dan perangkat; data/visual Nusantara, Godot, dan F1 tetap terpisah. |

### Gerbang sebelum wilayah berikutnya

Jangan memperluas dari pilot sampai tersedia:

1. batas dan sumber wilayah berversi dengan lisensi/atribusi yang telah ditinjau;
2. laporan coverage, kategori provenance, dan catatan gap;
3. validasi posisi/footprint pada sampel yang disetujui;
4. regresi fitur Nusantara dan uji performa pada LOW serta WEB;
5. ukuran paket, waktu muat, frame-time, penggunaan memori dan error yang terukur;
6. publikasi berversi, rollback, dan pemilik operasional;
7. persetujuan eksplisit pemilik proyek untuk memulai implementasi wilayah itu.

## 8. Batas pekerjaan tahap ini

Dokumen ini hanya rencana. Tidak ada kode, skema, endpoint, dataset wilayah, aset visual, tier grafis, server kehidupan, atau deployment baru yang dibuat. Perbaikan script test server simulator F1 dan advisori `npm audit` tetap di luar PR dokumentasi ini dan harus dinilai dalam PR terpisah tanpa upgrade besar yang belum disetujui.

## Dokumen terkait

- [Audit proyek yang sudah ada](./EXISTING_PROJECT_AUDIT.md)
- [Desain dunia dan provenance](./GLOBAL_WORLD_DESIGN.md)
- [Arsitektur induk](./MASTER_ARCHITECTURE.md)
- [Visual World Engine](./GRAPHICS_ENGINE.md)
- [Roadmap implementasi](./IMPLEMENTATION_ROADMAP.md)
