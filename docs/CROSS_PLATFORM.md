# Platform dan Distribusi

**Status:** web adalah jalur aktif; aplikasi native lintas platform belum dibuktikan.

## Kondisi saat ini

| Platform | Bukti repository | Status audit |
|---|---|---|
| Browser desktop | Halaman HTML/Vite dan Three.js dalam `game/` | Jalur utama; build lulus secara lokal |
| Browser seluler | Nusantara menyediakan joystick/tombol lari berbasis pointer coarse; halaman lain memiliki kontrol sentuh | UI ada, tetapi performa/perangkat nyata belum diukur untuk target Intel HD 520 atau HP |
| Windows/macOS/Linux native | Tidak ditemukan paket desktop Tauri/Electron yang menjadi build resmi NIKORA | Belum tersedia sebagai produk yang diverifikasi |
| Android/iOS native | Tidak ditemukan release Capacitor/Android/iOS yang diverifikasi | Target masa depan, belum tersedia |
| Godot | Proyek terpisah `godot/nusantara-prototype/`, Godot 4.3+, renderer Compatibility | Prototipe pembanding; bukan runtime utama dan bukan keputusan migrasi |
| `car-simulator/` | Simulator F1 Three.js terpisah dengan build/typecheck sendiri | Proyek mandiri; tidak menunjukkan dukungan platform NIKORA |

Build `game/` menghasilkan banyak HTML pages termasuk `nusantara.html`; Three.js tetap fondasi web sesuai keputusan pemilik. Keberadaan target renderer Godot atau konfigurasi sentuh tidak membuktikan release/export ke Web/Android/iOS. Deployment website Vercel yang disebut pemilik tidak diaudit pada pengaturan akun/provider di luar repository.

## Rekomendasi lintas platform

1. Pertahankan satu gameplay/data contract; adaptasikan input, UI, quality tier, ukuran asset dan lifecycle platform di shell yang sesuai.
2. Jadikan browser build sebagai baseline; tambahkan wrapper native hanya setelah use case, lifecycle, audio/input, store policy, dan pemeliharaan disetujui.
3. Uji WebGL/fitur browser, kehilangan konteks GPU, tidur/tab tersembunyi, touch, resolusi, memori serta recovery pada perangkat fisik.
4. Dokumentasikan minimum browser/OS, format asset, batas storage dan cara mengirim crash/telemetry yang menghormati privasi.
5. Jangan memigrasikan atau menggandakan runtime ke Godot. Bila prototipe pembanding tetap berguna, catat hasil uji visual/performa dan keputusan pemilik sebelum mengubah arah.

Belum ada matriks platform yang disertifikasi atau pengukuran performa perangkat target. Lihat [audit as-built](./EXISTING_PROJECT_AUDIT.md) dan [grafis](./GRAPHICS_ENGINE.md).
