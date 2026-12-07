# Growly

Aplikasi mobile dan web untuk manajemen kebiasaan harian, target pribadi, pencatatan keuangan sederhana, serta refleksi progres harian.

## Fitur Utama

- **Autentikasi**: Daftar akun, login, ubah nama profil, dan ubah kata sandi menggunakan Supabase Auth.
- **Dashboard**: Ringkasan harian untuk progres habit, target aktif, keuangan bulan ini, level XP, dan insight mingguan.
- **Habits**: Tambah/edit/hapus habit harian atau hari tertentu, check-in harian, penghitung streak, dan kalender riwayat bulanan.
- **Goals**: Manajemen target dengan tenggat waktu, milestone otomatis/manual, serta tautan ke habit terkait.
- **Finance**: Pencatatan pemasukan & pengeluaran dengan kategori kustom, budget bulanan, target tabungan, dan mode privasi nominal.
- **Gamification**: Sistem XP, level, badge pencapaian, dan challenge mingguan.
- **Insights**: Statistik mingguan & bulanan beserta grafik batang, breakdown kategori, dan ringkasan reflektif.
- **Celebration Cards**: Kartu pencapaian yang dapat dikustomisasi (template, privasi nominal, catatan) dan dibagikan atau diunduh.
- **Tema & Pengaturan**: Dukungan Light Mode & Dark Mode, reminder harian lokal, serta layout responsif untuk desktop/web.

## Teknologi

- React Native & Expo SDK 58 (TypeScript)
- Expo Router
- Supabase (Auth & PostgreSQL dengan Row Level Security)
- `lucide-react-native` & `react-native-svg`
- `@react-native-async-storage/async-storage`
- `expo-notifications`, `react-native-view-shot`, `expo-sharing`, `expo-media-library`

## Struktur Folder

```
src/
├── app/            # Halaman Expo Router (auth, tabs, habits, goals, finance, rewards, insights, celebration)
├── components/ui/  # Komponen UI reusable (Button, Card, Input, ScreenContainer, StateView)
├── features/       # Modul fitur (auth, habits, goals, finance, gamification, insights, celebration, reminders)
├── lib/            # Konfigurasi Supabase client & helper konfirmasi lintas platform
├── theme/          # Design tokens dan ThemeContext (Light & Dark Mode)
└── types/          # Definisi tipe TypeScript bersama
```

## Cara Menjalankan

1. Install dependensi:

   ```bash
   npm install
   ```

2. Salin `.env.example` menjadi `.env`, lalu isi kredensial proyek Supabase:

   ```bash
   cp .env.example .env
   ```

   Isi variabel berikut di `.env`:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

3. Jalankan aplikasi:

   ```bash
   npx expo start
   ```

   - Tekan `w` untuk membuka versi Web di browser.
   - Scan QR code menggunakan aplikasi **Expo Go** untuk menjalankan di Android/iOS.
