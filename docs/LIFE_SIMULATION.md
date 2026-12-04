# Simulasi Kehidupan

**Status:** sasaran produk; fitur kehidupan persisten sebagian besar belum ada.

## Yang tersedia sekarang

Game web sudah memiliki avatar, pilihan/kustomisasi avatar pada halaman tertentu, gerak lokal, dunia acara, chat/voice opsional, interaksi seperti salam, duduk/tidur, lift dan mekanisme kamar di dunia villa. Sebagian aturan interaksi divalidasi server di ruang terbatas. Halaman Nusantara sendiri masih memakai kapsul dan kepala sederhana, tanpa animasi manusia.

Fitur tersebut membangun pengalaman sosial/event, tetapi tidak membentuk profil kehidupan lintas negara. Tidak ditemukan sistem yang membuktikan karakter memiliki keluarga, riwayat sekolah, profesi, pekerjaan, izin perjalanan atau rumah persisten.

## Target domain (rancangan, bukan skema)

| Domain | Kemampuan sasaran | Batas yang harus dijaga |
|---|---|---|
| Identitas | Profil karakter, preferensi dan riwayat yang dapat diatur pengguna | Akun dan data karakter bukan jabatan/identitas dunia nyata |
| Sosial | Relasi, keluarga virtual, block, report, izin interaksi | Persetujuan, privasi, keselamatan anak dan moderasi harus mendahului fitur orang asing |
| Pendidikan/keterampilan | Kursus/aktivitas dan keterampilan game | Nilai game bukan kredensial pendidikan nyata |
| Pekerjaan | Lamaran, kontrak, jadwal, tugas dan karier virtual | Penghasilan hanya nilai simulasi; bukan pekerjaan/lowongan nyata |
| Tempat tinggal | Hunian, akses, penghuni dan dekorasi | Kepemilikan game bukan hak milik tanah/bangunan dunia nyata |
| Perjalanan | Perpindahan antarwilayah/negara dan aturan perjalanan game | Jangan menyiratkan visa atau imigrasi resmi |

## Model yang disarankan

Mulai dari satu karakter dan satu wilayah: identitas minimum, lokasi, status aktivitas, interaksi yang disetujui, serta penyimpanan sisi server. Relasi dan histori menyimpan id, waktu, visibility, sumber perubahan dan status consent yang diperlukan. Peristiwa permainan berversi; data pribadi tidak disebarkan melalui snapshot publik.

API/command target bersifat request-response melalui server otoritatif; misalnya `profile.update`, `relationship.request`, `home.enter` dan `job.apply`. Nama ini ilustrasi, tidak ada endpoint tersebut saat ini.

## Urutan pengembangan aman

1. Tentukan pengguna awal, batas umur, privasi profil, moderation/report dan kebijakan retention.
2. Buktikan identitas karakter yang dapat dipulihkan dan hanya dapat diubah pemiliknya.
3. Tambahkan interaksi sosial sederhana dengan consent, block/report dan alat moderasi.
4. Tambahkan tempat tinggal/pekerjaan hanya setelah ownership dan event state persisten berfungsi.
5. Perluas keluarga, pendidikan dan perjalanan setelah dukungan data global tersedia.

Desain ini harus memakai server/persistence pada [multiplayer persisten](./PERSISTENT_MULTIPLAYER.md) dan menunggu keputusan [roadmap](./IMPLEMENTATION_ROADMAP.md); audit ini tidak mengimplementasikan domain tersebut.
