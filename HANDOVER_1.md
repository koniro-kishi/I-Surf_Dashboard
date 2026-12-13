# I-Surf Dashboard — Handover Implementasi Web

> Dokumen ini ditulis agar **AI lain (atau engineer)** bisa membangun web dashboard I-Surf secara utuh dari desain Figma tanpa bertanya ulang.
> Versi: 2026-12-14. Bahasa UI: **Indonesia**. Bahasa kode/identifier: Inggris.
> Pasangan file: `tokens.css` (token desain siap pakai untuk Tailwind v4).

---

## 0. Cara memakai dokumen ini

**Urutan sumber kebenaran (jika bertentangan):**

1. **Figma** (file di bagian 2) untuk visual, ukuran, warna, jarak, copy teks.
2. **Dokumen ini** untuk perilaku, state, aturan bisnis, model data.
3. Hal bertanda **`ASUMSI`** = keputusan sementara yang BELUM dikonfirmasi pemilik proyek. Implementasikan, tapi isolasi di satu tempat (konstanta/konfigurasi) supaya mudah diganti. Daftar lengkap di bagian 11.
4. Hal bertanda **`BELUM DIDESAIN`** = tidak ada layar Figma-nya. Bangun dengan komponen dan pola yang sudah ada (panduan di bagian 6.8–6.10).

**Cara membaca Figma lewat MCP** (jika tool Figma tersedia):

- `get_design_context(fileKey="sZnXwvSMLPPDaBiswuezuo", nodeId="<id dari tabel 2.2>")` untuk kode referensi + screenshot per layar/komponen.
- `get_screenshot(...)` untuk melihat layar. `get_variable_defs(...)` untuk token.
- Keluaran `get_design_context` hanyalah REFERENSI. Adaptasikan ke stack bagian 3 dan token bagian 4; jangan salin mentah.

---

## 1. Konteks produk

**I-Surf** (Internet of Things for Smart Urban Farming Laboratorium). Judul kerja: *Sistem Kontrol Kelembaban dan Irigasi Greenhouse yang Terdesentralisasi Berdasarkan Blok Tanaman*. Ini prototipe proyek dosen; dikerjakan mahasiswa Ilmu Komputer yang sedang magang.

### 1.1 Arsitektur

```
Dashboard (Next.js + TS + Tailwind) + Firebase (Authentication, Realtime Database)
        ↕ (REST/SDK)
Master ESP32  — WiFi, mengunggah ke RTDB dengan akun "device", polling slave tiap 5 detik
        ↕ ESP-NOW (topologi star)
Slave: 1 irigasi + 1 misting per blok (otonom)
```

- **Tidak ada backend Node.js / Cloud Functions.** Web berbicara langsung ke Firebase. Master menulis `/latest` (dan nanti `/history`), membaca perintah/konfigurasi dari RTDB.
- Zona waktu: **WIB (UTC+7, Asia/Jakarta)**, tanpa DST. Semua tampilan waktu pakai WIB.
- **Prototipe akhir hanya 1 blok** (Blok A: 1 master, 1 slave irigasi, 1 slave misting), tetapi **model data dan kode harus multi-blok** (keputusan D26).

### 1.2 Peran

| Peran | Bisa | Tidak bisa |
|---|---|---|
| **Staf** (1 staf = 1 blok) | Lihat data terkini dan riwayat blok sendiri, kontrol pompa irigasi dan timer misting, ubah jadwal irigasi dan threshold misting | Kelola akun/area/blok/perangkat; lihat blok lain |
| **Admin** | CRUD akun (+ tetapkan staf ke blok), area tanam, blok, perangkat/slave | **Tidak boleh melihat data apapun** (data terkini, riwayat, status slave) dan tidak punya kontrol operasional (D18, D19) |
| **Device** (master ESP32) | Menulis `/latest`, `/history`, status perintah/konfigurasi; membaca perintah/konfigurasi | Bukan pengguna UI |

### 1.3 Keputusan desain/produk yang memengaruhi UI (ringkas)

| ID | Keputusan |
|---|---|
| D2/D7 | 1 staf hanya 1 blok. Simpan di dua sisi: `blocks/{id}/staffUid` dan `users/{uid}/blockId` (multi-path update atomik). |
| D3 | **Notifikasi dihapus.** Tidak ada pusat notifikasi. "Notifikasi pompa menyala" = badge status di kartu Irigasi. Indikator `unreachable` di dashboard tetap ada. |
| D5/D10 | Blok = agregat: 1 staf + N area + slave. 1 area hanya milik 1 blok (`areas/{id}/blockId`, `null` = belum ditetapkan). |
| D24 | Tiap blok memakai **1 slave irigasi + 1 slave misting**. Validasi tipe slave saat memasangkan ke blok. |
| D29 | **"Hentikan pompa" hanya berlaku untuk siklus pompa yang sedang menyala** (manual/jadwal/threshold). Saat pompa mati, tombol nonaktif. Menghentikan satu siklus **tidak membatalkan jadwal berikutnya**. |
| D30 | Timer misting baru saat timer lama masih berjalan **ditolak**. Staf harus membatalkan dulu. |
| D31 | Irigasi manual hanya **Nyalakan / Matikan**. Tidak ada penjadwalan jam tertentu. **Durasi diatur timer otomatis di sisi slave dan tidak bisa diubah Staf.** |
| D32 | **Sisa waktu tidak ditampilkan** di Kontrol. |
| D33 | Threshold misting diubah lewat **input teks**: kelembaban udara dan suhu udara (min dan maks). |
| D34 | **Jadwal irigasi = rentang waktu mulai sampai selesai** (mis. 17:30–18:00 = 30 menit). Berulang tiap hari. Bisa tambah/ubah/hapus. |
| D22 | Setelah timer misting selesai/dibatalkan, misting kembali ke mode **AUTO**. |
| D11/D12 | Ada dua kontrol terpisah: "hentikan pompa sekarang" (perintah) dan "nonaktifkan/aktifkan slave" (konfigurasi). Detail perilaku nonaktif **TBD**, dan UI-nya belum ditentukan lokasinya. |

---

## 2. Sumber desain (Figma)

- **File:** `aku-berselancar (Copy)`
- **fileKey:** `sZnXwvSMLPPDaBiswuezuo`
- **URL:** https://www.figma.com/design/sZnXwvSMLPPDaBiswuezuo/aku-berselancar--Copy-?node-id=1-2
- **Page:** `Lofi` (wireframe lama, hanya referensi), **`Hifi`** (desain final, ini yang dipakai), `Assets` dan `Page 4` (kosong).
- Semua layar 1440px lebar (desktop). Tema terang saja (mode gelap sengaja tidak dibuat).

### 2.1 Cara navigasi canvas `Hifi`

Kiri atas: `Foundations` dan halaman utama berurutan ke bawah. Kolom tengah (x≈1640): component set. Kanan: dua **Section** (`Login dan Akses`, `State`).

### 2.2 Peta node ID

**Halaman utama (Staf)**

| Layar | Node ID | Rute |
|---|---|---|
| Foundations (token, tipografi, spacing, radius) | `47:178` | - |
| Pemantauan | `52:315` | `/pemantauan` |
| Riwayat | `57:394` | `/riwayat` |
| Kontrol | `61:489` | `/kontrol` |
| Konfigurasi | `64:657` | `/konfigurasi` |
| Dialog Tambah jadwal | `64:855` | modal |
| Dialog Ubah jadwal (contoh error tumpang tindih) | `64:889` | modal |
| Dialog Hapus jadwal | `64:923` | modal |

**Section `Login dan Akses`** (id section `2004:1074`)

| Layar | Node ID |
|---|---|
| Login / Default (email dalam keadaan fokus) | `2004:838` |
| Login / Galat kredensial | `2004:863` |
| Login / Memuat | `2004:897` |
| Login / Sesi berakhir (toast info) | `2004:925` |
| Akses ditolak | `2004:964` |
| Staf tanpa blok | `2004:1002` |
| Menu akun (terbuka) | `2004:1039` |

**Section `State`** (id section `2005:2598`)

| Layar | Node ID |
|---|---|
| Riwayat / Memuat | `2005:983` |
| Riwayat / Kosong | `2005:1148` |
| Riwayat / Gagal memuat | `2005:1280` |
| Kontrol / Master offline | `2005:1415` |
| Kontrol / Idle, belum ada perintah | `2005:1525` |
| Konfigurasi / Jadwal kosong | `2005:1759` |
| Konfigurasi / Validasi threshold (belum disimpan) | `2005:1926` |
| Konfigurasi / Tersimpan, menunggu ACK (toast sukses) | `2005:2133` |
| Konfigurasi / Gagal menyimpan (toast gagal) | `2005:2363` |

> **Pemantauan tidak punya layar state terpisah.** State-nya ada di komponen `Kartu Sensor` (5 varian).

**Component set**

| Komponen | Node ID | Varian |
|---|---|---|
| Kartu Sensor | `51:287` | `State` = Normal, Memuat, Basi, Unreachable, Nonaktif |
| Header Staf | `52:314` | `Halaman` = Pemantauan, Riwayat, Kontrol, Konfigurasi |
| Segmen | `56:399` | `Aktif` = Ya, Tidak |
| Badge Status | `60:481` | `Tone` = Ok, Warn, Danger, Netral |
| Tombol Aksi | `60:509` | `Tipe` = Utama, Bahaya, Sekunder × `Status` = Normal, Nonaktif, Menunggu |
| Tombol Sekunder (lama, 44px) | `56:409` | `Status` = Aktif, Nonaktif. Dipakai di paginasi Riwayat; **gabungkan ke Tombol Aksi/Sekunder di kode** |
| Langkah Status (stepper ACK) | `60:586` | `State` = Dikirim, Diterima, Dikonfirmasi, Gagal |
| Baris Perintah | `60:617` | `Tipe` = Header, Isi |
| Baris Tabel (Riwayat) | `56:418` | `Tipe` = Header, Isi |
| Baris Jadwal | `63:711` | `Tipe` = Header, Isi |
| Input | `63:671` | `State` = Normal, Fokus, Error, Nonaktif |
| Tombol Ikon | `63:685` | `Ikon` = Edit, Hapus |
| Banner | `2003:856` | `Tone` = Info, Peringatan, Bahaya |
| Toast | `2003:898` | `Tone` = Sukses, Gagal, Info |
| Keadaan Kosong | `2003:936` | `Aksi` = Tanpa, Dengan |
| Stat (komponen tunggal) | `56:400` | - |

**Ikon (komponen)**: Droplet `51:179`, Waves `52:188`, Flask `52:194`, Sprout `52:200`, Beaker `52:207`, Activity `52:213`, Thermometer `52:217`, Droplets `52:221`, Sun `52:226`, Inbox `2003:899`, CloudOff `2003:904`, AlertTriangle `2003:910`.

---

## 3. Stack dan struktur proyek

### 3.1 Stack (tetap)

| Hal | Pilihan |
|---|---|
| Framework | **Next.js (App Router)** + **TypeScript** (strict) |
| Styling | **Tailwind CSS** (v4 diutamakan; v3 lihat 4.5) |
| Auth + data | **Firebase Authentication** (email/password) + **Realtime Database** (SDK modular `firebase/auth`, `firebase/database`) |
| Font | **Inter** lewat `next/font/google`, variabel CSS `--font-inter` |
| Ikon | **lucide-react** (ikon di Figma berasal dari set Lucide, stroke 2) |
| Grafik | **Recharts** (disarankan; garis + area, tooltip kustom). Boleh library lain asal tampilannya sesuai Figma |
| Validasi form | **zod** (+ react-hook-form opsional) |
| Tanggal | **date-fns** + `date-fns-tz` atau `Intl.DateTimeFormat` dengan `timeZone: "Asia/Jakarta"` |
| Uji | Vitest + Testing Library untuk logika murni (validasi jadwal, status sensor, state machine perintah); Playwright untuk alur utama |

Pemetaan nama ikon Figma → lucide-react:

| Figma | lucide-react |
|---|---|
| Droplet, Droplets, Waves, Sprout, Beaker, Activity, Thermometer, Sun | `Droplet`, `Droplets`, `Waves`, `Sprout`, `Beaker`, `Activity`, `Thermometer`, `Sun` |
| Flask | `FlaskConical` |
| Edit / Hapus | `Pencil` / `Trash2` |
| Dropdown | `ChevronDown` |
| Tutup | `X` |
| Banner/Toast (info, peringatan, bahaya, sukses) | `Info`, `TriangleAlert`, `CircleX`, `CircleCheck` |
| Keadaan kosong | `Inbox`, `CloudOff`, `TriangleAlert` |
| Menu akun "Keluar" | `LogOut` |
| Tombol Menunggu | `LoaderCircle` (berputar, `animate-isurf-spin`) |
| Stepper (selesai/gagal) | `Check` / `X` (ukuran 12, stroke 2.5) |

### 3.2 Struktur folder yang disarankan

```
src/
  app/
    layout.tsx                 # font Inter, <html lang="id">, providers
    globals.css                # @import "tailwindcss"; @import "./tokens.css";
    login/page.tsx
    (staff)/                   # guard: role=staff + blockId terisi
      layout.tsx               # Header Staf + container + ToastHost + MasterOfflineBanner
      pemantauan/page.tsx
      riwayat/page.tsx
      kontrol/page.tsx
      konfigurasi/page.tsx
    (admin)/                   # guard: role=admin   (BELUM DIDESAIN)
      layout.tsx               # Header Admin
      akun/page.tsx
      area/page.tsx
      blok/page.tsx
      perangkat/page.tsx
    akses-ditolak/page.tsx
  components/
    ui/                        # primitif: Button, IconButton, Input, Select, Segmented, Badge,
                               # Banner, Toast, EmptyState, Dialog, Card, DataTable, Stepper, Stat
    domain/                    # SensorCard, CommandTable, ScheduleTable, ThresholdForm, HistoryChart,
                               # PumpPanel, MistingPanel, Header, AccountMenu
  lib/
    firebase.ts                # init app, auth, db
    auth/                      # useAuth, guards, mapAuthError
    data/                      # hooks + tipe (lihat bagian 8) + provider mock
    format.ts                  # formatTime, formatRelative, formatNumber, formatDuration
    sensors.ts                 # definisi 9 sensor (kunci data, label, satuan, ikon, presisi)
    status.ts                  # deriveSensorState, deriveMasterOnline
    commands.ts                # tipe perintah, label, mapping status -> langkah stepper
    schedule.ts                # validasi jadwal, hitung durasi
  styles/tokens.css            # (salinan file tokens.css)
```

### 3.3 Variabel lingkungan

```
NEXT_PUBLIC_FIREBASE_API_KEY=
NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
NEXT_PUBLIC_FIREBASE_DATABASE_URL=
NEXT_PUBLIC_FIREBASE_PROJECT_ID=
NEXT_PUBLIC_DATA_SOURCE=firebase   # atau "mock" untuk demo tanpa perangkat
NEXT_PUBLIC_DEMO_BLOCK_ID=blokA    # prototipe 1 blok
```

> **Wajib ada mode `mock`.** Firmware belum menulis `/history`, perintah, atau konfigurasi (lihat bagian 8). Sediakan satu lapisan data (`DataProvider`) dengan dua implementasi (Firebase dan mock) supaya seluruh UI bisa didemokan dan diuji tanpa perangkat.

---

## 4. Design tokens

Sumber: Figma `Foundations` (`47:178`). Implementasi siap pakai: **`tokens.css`** (disertakan). Aturan keras: **tidak ada hex/px liar di komponen**.

### 4.1 Warna

**Primitif** (tidak dipakai langsung): `neutral-900 #111111`, `neutral-700 #555555`, `neutral-600 #666666`, `neutral-500 #707070`, `neutral-400 #9E9E9E`, `neutral-300 #CCCCCC`, `neutral-100 #EEEEEE`, `neutral-50 #F5F5F5`, `white #FFFFFF`, `green-800 #1B5E20`, `green-700 #2E7D32`, `green-50 #E8F5E9`, `green-25 #F0F7F1`, `amber-700 #9A5B00`, `red-700 #C62828`.

**Semantik** (yang dipakai komponen):

| Token | Nilai | Pakai untuk | Kelas Tailwind (v4) |
|---|---|---|---|
| `surface/page` | #F0F7F1 (green-25) | Latar halaman | `bg-surface-page` |
| `surface/card` | #FFFFFF | Kartu, panel, header, dialog, input | `bg-surface-card` |
| `surface/muted` | #F5F5F5 | Blok dalam kartu, tombol/field nonaktif, header tabel, lingkaran ikon | `bg-surface-muted` |
| `border/default` | #EEEEEE | Garis dekoratif: tepi kartu, pemisah baris | `border-border-default` |
| `border/strong` | #707070 | Batas kontrol input (kontras ≥ 3:1) | `border-border-strong` |
| `text/primary` | #111111 | Teks utama | `text-text-primary` |
| `text/secondary` | #555555 | Teks pendukung, label | `text-text-secondary` |
| `text/muted` | #707070 | Caption, keterangan | `text-text-muted` |
| `text/on-accent` | #FFFFFF | Teks di atas aksen/bahaya | `text-text-on-accent` |
| `accent/default` | #2E7D32 | Tombol utama, menu aktif, garis grafik, ikon sensor | `bg-accent-default` |
| `accent/hover` | #1B5E20 | Hover tombol utama | `hover:bg-accent-hover` |
| `accent/subtle` | #E8F5E9 | Kotak ikon, menu aktif, area grafik | `bg-accent-subtle` |
| `status/ok` | #2E7D32 | Badge/ikon OK | `text-status-ok` |
| `status/warn` | #9A5B00 | Data lama, perubahan belum disimpan | `text-status-warn` |
| `status/danger` | #C62828 | Error, tidak terjangkau, tombol bahaya | `text-status-danger` |
| `status/stale` | #666666 | Badge netral | `text-status-stale` |
| `status/disabled` | #9E9E9E | **Hanya ikon/garis** nonaktif (sparkline nonaktif, lingkaran stepper kosong). **Bukan teks** (kontras 2.7:1) | `stroke-status-disabled` |

**Kontras terverifikasi** (WCAG AA 4.5:1 untuk teks kecil): `text/muted` di atas `surface/page` = 4.55:1, di atas putih = 4.95:1; `text/secondary` = 6.84:1; `accent/default` dengan teks putih = 5.13:1; `status/danger` dengan teks putih = 5.63:1; `status/warn` di atas putih = 5.4:1. **Jangan menurunkan nilai-nilai ini.**

### 4.2 Tipografi (Inter)

| Style | Ukuran / line-height | Berat | Kelas | Dipakai untuk |
|---|---|---|---|---|
| `type/display` | 28 / 36 | 600 | `type-display` | Judul halaman, judul Masuk |
| `type/title` | 20 / 28 | 600 | `type-title` | Judul panel/kartu, nama produk, judul dialog, angka Stat |
| `type/metric` | 40 / 48 | 600 | `type-metric` | Angka besar di Kartu Sensor |
| `type/body` | 16 / 24 | 400 | `type-body` | Teks isi, nilai input, label tombol, menu |
| `type/small` | 14 / 20 | 400 | `type-small` | Label, sel tabel, teks bantu, label segmen |
| `type/caption` | 12 / 16 | 400 | `type-caption` | Keterangan, footer kartu, helper input, badge |

Tidak ada gaya "semibold kecil". Penekanan di teks kecil memakai warna (`text-text-primary` vs `text-text-secondary`), bukan berat.

### 4.3 Spacing, radius, bayangan

| Spacing | px | Tailwind |
|---|---|---|
| `spacing/1` | 4 | `1` |
| `spacing/2` | 8 | `2` |
| `spacing/3` | 12 | `3` |
| `spacing/4` | 16 | `4` |
| `spacing/6` | 24 | `6` |
| `spacing/8` | 32 | `8` |
| `spacing/12` | 48 | `12` |

| Radius | px | Kelas | Dipakai |
|---|---|---|---|
| `radius/sm` | 8 | `rounded-sm` | Badge, segmen, chip, item menu, skeleton |
| `radius/md` | 12 | `rounded-md` | Input, tombol, kotak ikon, banner, toast, tooltip, blok status |
| `radius/lg` | 16 | `rounded-lg` | Kartu, panel, dialog; lingkaran penuh (avatar 32, lingkaran ikon 64) |

`shadow/md` = `0 4px 12px rgba(0,0,0,.12)` → `shadow-md`. Dipakai: tooltip grafik, dropdown (menu akun, pilih sensor), dialog, toast, kartu login.

### 4.4 Layout global

- Latar halaman `bg-surface-page`. Konten dalam container `max-w-page` (1200px) `mx-auto`, padding horizontal `px-6` saat viewport < 1248px.
- Header: tinggi **72px**, `bg-surface-card`, garis bawah 1px `border-default`, isi dalam container 1200px.
- Area konten: `pt-8` (32) dan `pb-12` (48); jarak antar-seksi `gap-8` (32).
- **Grid sensor/panel:** 2 kolom, `gap-6` (24). Di Figma kartu 588px pada lebar 1200 (2×588 + 24 = 1200). Di kode kartu **fluid** (mengisi kolom).
- Breakpoint default Tailwind. Desain hanya ada di 1440; aturan responsif di bagian 6.10.

### 4.5 Tailwind v3 (jika proyek belum v4)

Salin nilai dari `tokens.css` ke `tailwind.config.ts`:

```ts
// tailwind.config.ts (v3) — nama kelas sama dengan v4
import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: { page: "#F0F7F1", card: "#FFFFFF", muted: "#F5F5F5" },
        border: { DEFAULT: "#EEEEEE", default: "#EEEEEE", strong: "#707070" },
        text: { primary: "#111111", secondary: "#555555", muted: "#707070", "on-accent": "#FFFFFF" },
        accent: { DEFAULT: "#2E7D32", default: "#2E7D32", hover: "#1B5E20", subtle: "#E8F5E9" },
        status: { ok: "#2E7D32", warn: "#9A5B00", danger: "#C62828", stale: "#666666", disabled: "#9E9E9E" },
      },
      borderRadius: { sm: "8px", md: "12px", lg: "16px" },
      boxShadow: { md: "0 4px 12px rgb(0 0 0 / 0.12)" },
      maxWidth: { page: "75rem" },
      fontFamily: { sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"] },
      fontSize: {
        display: ["28px", { lineHeight: "36px", fontWeight: "600" }],
        title: ["20px", { lineHeight: "28px", fontWeight: "600" }],
        metric: ["40px", { lineHeight: "48px", fontWeight: "600" }],
        body: ["16px", { lineHeight: "24px" }],
        small: ["14px", { lineHeight: "20px" }],
        caption: ["12px", { lineHeight: "16px" }],
      },
    },
  },
} satisfies Config;
```

(Di v3 pakai `text-display`, `text-title`, dst. alih-alih `type-*`; sesuaikan.)

---

## 5. Komponen

Setiap komponen: padanan Figma (bagian 2.2), API React yang disarankan, dimensi, token, state. Semua komponen interaktif harus dapat diakses keyboard dan punya `focus-visible` (lihat tokens.css).

### 5.1 `Button` (Figma: Tombol Aksi + Tombol Sekunder)

```ts
type ButtonProps = {
  variant: "primary" | "danger" | "secondary";   // Utama | Bahaya | Sekunder
  state?: "default" | "disabled" | "pending";     // Normal | Nonaktif | Menunggu
  pendingLabel?: string;                          // teks saat pending, default "Menunggu konfirmasi"
  fullWidth?: boolean;
} & React.ButtonHTMLAttributes<HTMLButtonElement>;
```

- Tinggi **48px** (`h-12`), `px-4`, `rounded-md`, teks `type-body`, label di tengah.
- **primary:** `bg-accent-default text-text-on-accent border border-accent-default hover:bg-accent-hover`.
- **danger:** `bg-status-danger text-text-on-accent border border-status-danger`.
- **secondary:** `bg-surface-card text-text-primary border border-border-default`.
- **disabled** (semua varian): `bg-surface-muted text-text-muted border border-border-default cursor-not-allowed`. Pakai `aria-disabled="true"` dan cegah klik; boleh tetap bisa difokus.
- **pending:** `bg-surface-muted text-text-secondary border border-border-default`, ikon `LoaderCircle` 20px berputar di kiri teks, `aria-busy="true"`, klik diabaikan.
- Di dialog dan paginasi, tombol sekunder yang dulu 44px kini pakai tinggi 48px yang sama (satu komponen).

### 5.2 `IconButton` (Tombol Ikon)

44×44, `rounded-md`, `border border-border-default bg-surface-card`, ikon 20px. **Edit** `Pencil` warna `text-secondary`; **Hapus** `Trash2` warna `status-danger`. Wajib `aria-label` ("Ubah jadwal 07:00–07:30", "Hapus jadwal 07:00–07:30").

### 5.3 `Input` (Figma: Input)

Label di atas (`type-small text-text-secondary`), kolom tinggi **48px**, `px-4`, `rounded-md`, nilai `type-body`, sufiks opsional (satuan/aksi) `type-body text-text-muted` di kanan, teks bantu `type-caption` di bawah.

| State | Kolom | Teks bantu |
|---|---|---|
| Normal | `bg-surface-card border border-border-strong` | `text-text-muted` |
| Fokus | border **2px** `accent-default` | `text-text-muted` |
| Error | border **2px** `status-danger` | `text-status-danger` (pesan galat) |
| Nonaktif | `bg-surface-muted border-border-default`, nilai `text-text-muted` | opsional |

Props: `label`, `value`, `suffix?`, `helper?`, `error?` (string; bila ada → state Error dan `aria-invalid`, `aria-describedby`), `disabled?`. Sufiks "Tampilkan/Sembunyikan" pada kolom kata sandi adalah **tombol teks** yang mengubah `type` password/text.

### 5.4 `Select` / dropdown "Pilih sensor"

Kolom seperti Input (tinggi sama dengan kontrol Segmen = 54px di Figma; pakai `h-[54px]` atau samakan tinggi dengan `Segmented`), lebar 320px, kiri: ikon sensor 24px + nilai terpilih (`type-body`), kanan: `ChevronDown` 20px `text-secondary`, border `border-strong`. **State terbuka belum didesain (`BELUM DIDESAIN`)**: bangun sebagai listbox/popover ber-gaya kartu (`bg-surface-card border-border-default rounded-md shadow-md`), item setinggi 44px dengan ikon + label, item terpilih `bg-accent-subtle`, navigasi panah/Enter/Esc (gunakan pola WAI-ARIA listbox atau Radix Select).

### 5.5 `Segmented` (Segmen)

Wadah `bg-surface-card border border-border-default rounded-md p-1 gap-1`. Item: `px-4 py-3` (tinggi 44), `rounded-sm`, `type-small`. Aktif: `bg-accent-default text-text-on-accent`. Tidak aktif: transparan `text-text-secondary`. Pola `role="radiogroup"` + `aria-checked`.

### 5.6 `Badge`

`inline-flex items-center gap-2 px-2 py-1 rounded-sm border` + titik 8px + teks `type-caption`; warna border, titik, dan teks = warna tone. Tone: **ok** → `status-ok`, **warn** → `status-warn`, **danger** → `status-danger`, **neutral** → `status-stale`. **Selalu berisi teks**, jangan hanya warna.

### 5.7 `Banner`

Lebar penuh konten (1200). `p-4 gap-3 rounded-md bg-surface-card border` (border warna tone), ikon 20px warna tone di kiri atas, judul `type-body text-text-primary`, deskripsi `type-small text-text-secondary` (membungkus baris). Tone: Info (hijau/`accent-default`, `Info`), Peringatan (`status-warn`, `TriangleAlert`), Bahaya (`status-danger`, `CircleX`). `role="status"` (Info/Peringatan), `role="alert"` (Bahaya).

### 5.8 `Toast`

Lebar 420px, posisi tetap pojok kanan atas (offset 32px dari kanan, sekitar 88px dari atas = di bawah header). `p-4 pr-3 gap-3 rounded-md bg-surface-card border border-border-default shadow-md`. Ikon 20px tone (Sukses `CircleCheck` `accent-default`; Gagal `CircleX` `status-danger`; Info `Info` `status-stale`), judul `type-body`, deskripsi `type-small text-secondary`, tombol tutup 28×28 dengan `X` 16px. Perilaku: tumpuk vertikal; **auto-dismiss ±5 detik** untuk Sukses dan Info; **Gagal tetap sampai ditutup** `ASUMSI`. `role="status"` `aria-live="polite"`; Gagal `role="alert"`.

### 5.9 `EmptyState` (Keadaan Kosong)

Di dalam panel (kartu putih). Tengah-tengah, `py-12 px-6 gap-4`: lingkaran 64px `bg-surface-muted rounded-full` berisi ikon 28px `text-secondary`; judul `type-title`; deskripsi `type-body text-secondary` maksimal lebar 420px, rata tengah; opsional satu `Button secondary` ("Coba lagi", "Tambah jadwal", dst.).

### 5.10 `Dialog`

Kartu `bg-surface-card rounded-lg shadow-md p-6 gap-6`. Lebar 480px (Tambah/Ubah jadwal) dan 420px (Hapus). Baris judul: `type-title` kiri, tombol tutup 44×44 (ikon `X` 20px) kanan. Footer: tombol rata kanan `gap-3` (Batal = secondary, aksi utama = primary atau danger). **Scrim tidak ada di Figma** `ASUMSI`: `bg-text-primary/40` menutup layar, dialog di tengah. `role="dialog" aria-modal="true" aria-labelledby`, fokus terperangkap, Esc menutup, fokus kembali ke pemicu.

### 5.11 `Stepper` (Langkah Status)

Tiga langkah horizontal: **Dikirim → Diterima master → Dikonfirmasi**. Tiap langkah: lingkaran 20px + label `type-small`; antar-langkah garis 24×2. Gaya:

| Status langkah | Lingkaran | Label | Garis penghubung sebelum langkah ini |
|---|---|---|---|
| selesai | `bg-accent-default` + ikon `Check` putih 12px | `text-primary` | `bg-accent-default` |
| menunggu | `bg-surface-card` + border 2px `status-disabled` | `text-muted` | `bg-border-default` |
| gagal | `bg-status-danger` + ikon `X` putih 12px | `text-status-danger`, **label diganti "Gagal"** | `bg-status-danger` |

Pemetaan dari status perintah/konfigurasi (bagian 7.3). Render sebagai `<ol>`; langkah terakhir yang tercapai diberi `aria-current="step"`, dan sertakan teks tersembunyi bagi pembaca layar.

### 5.12 `Stat`

Label `type-caption text-muted` di atas; nilai `type-title text-primary` + satuan `type-small text-secondary` sebaris (baseline), `gap-1`.

### 5.13 `DataTable` (Baris Tabel, Baris Jadwal, Baris Perintah)

Satu komponen tabel generik, kolom dengan lebar tetap/fleksibel. Wadah = panel kartu dengan `overflow-hidden`. Header baris: `bg-surface-muted`, `px-6 py-3`, teks `type-small text-secondary`, garis bawah `border-default`. Baris data: `bg-surface-card px-6 py-3`, teks `type-small text-primary`, garis bawah `border-default`. Baris Jadwal memakai `py-2` karena memuat tombol ikon 44px. Gunakan `<table>` semantik (`<th scope="col">`).

| Tabel | Kolom (px pada 1200) |
|---|---|
| Riwayat | Waktu (WIB) 456 · Nilai 240 · Perubahan 456 |
| Perintah | Waktu (WIB) 200 · Perintah 250 · Target 200 · Status (sisa) |
| Jadwal | Mulai (WIB) 200 · Selesai (WIB) 200 · Durasi 250 · (spacer) · Aksi (2 tombol ikon, rata kanan) |

### 5.14 `SensorCard` (Kartu Sensor) — komponen utama Pemantauan

```ts
type SensorCardProps = {
  name: string; value?: number; unit: string; icon: LucideIcon;
  precision: 0 | 1;
  state: "normal" | "loading" | "stale" | "unreachable" | "disabled";
  updatedAt?: number;            // ms epoch
  trend?: number[];              // untuk sparkline
};
```

Struktur (vertikal, `p-6 gap-4`, `rounded-lg`, `bg-surface-card border`, min-tinggi 200px):

1. **Baris header** (spasi antara): kiri = kotak ikon 40×40 `rounded-md bg-accent-subtle` berisi ikon 24px + nama sensor `type-body text-secondary`; kanan = `Badge` (hanya pada Basi/Unreachable/Nonaktif).
2. **Baris isi** (`gap-6`, rata tengah vertikal): blok angka **lebar tetap 160px** (agar sparkline sejajar antar kartu): nilai `type-metric` + satuan `type-body` (sebaris, baseline, `gap-1`); sparkline mengisi sisa lebar, tinggi 56px, garis 2px, ujung bulat.
3. **Footer** `type-caption`: "Diperbarui 2 menit lalu".

| State | Kartu | Nilai | Sparkline | Footer | Badge |
|---|---|---|---|---|---|
| Normal | border default | `text-primary` | `accent-default` | `text-muted` "Diperbarui x lalu" | - |
| Memuat | border default | skeleton 120×40 | skeleton penuh 56px | skeleton 160×12 | - |
| Basi | border `status-warn` | `text-muted` | `status-stale` | `status-warn` "Diperbarui 18 menit lalu" | Warn "Data lama" |
| Unreachable | border `status-danger` | `text-muted` | `status-stale` | `status-danger` "Terakhir terbaca 1 jam lalu" | Danger "Tidak terjangkau" |
| Nonaktif | `bg-surface-muted`, border default | `text-muted` | `status-disabled`, **putus-putus** (4,4) | `text-muted` "Slave dinonaktifkan" | Netral "Nonaktif" |

Pada state selain Normal, ikon sensor dan kotak ikonnya diredupkan: kotak `bg-surface-muted` (di Nonaktif `bg-surface-card`), ikon `opacity-50`. Skeleton memakai `bg-border-default` + `animate-isurf-pulse`.

### 5.15 `Header` (Header Staf)

Tinggi 72px (lihat 4.4). Kiri: logo dummy (kotak 32px `rounded-sm bg-accent-default` berisi "I" putih) + "I-Surf" `type-title`. Tengah: 4 tautan menu `px-4 py-2 rounded-sm type-body` (aktif: `bg-accent-subtle text-accent-default`; lain: `text-text-secondary`; `aria-current="page"` pada yang aktif). Kanan: avatar 32px lingkaran (`bg-surface-muted border`, inisial `type-small`) + teks `type-small text-secondary` "Staf · Blok A" yang membuka **menu akun** (5.16). **Logo masih dummy**; sediakan komponen `Logo` agar mudah diganti.

### 5.16 `AccountMenu`

Dropdown lebar 264px di bawah avatar (offset 8px), `bg-surface-card rounded-md border shadow-md p-2`. Isi: nama (`type-body`), email (`type-small text-muted`), `Badge neutral` peran ("Staf" / "Admin"); pemisah 1px; satu item **"Keluar"** (ikon `LogOut` + teks, keduanya `status-danger`, tinggi 44px, `rounded-sm`). `role="menu"`.

### 5.17 Komponen domain (rakitan)

| Komponen | Terdiri dari |
|---|---|
| `PumpPanel` | Kartu + header (ikon, judul, badge) + blok status + 2 `Button` + teks bantu. Bagian 6.4 |
| `MistingPanel` | sama; bagian 6.4 |
| `CommandTable` | Panel + `DataTable` (Baris Perintah) + `Stepper` per baris |
| `ScheduleTable` | Panel + `DataTable` (Baris Jadwal) + `IconButton` + footer status |
| `ThresholdForm` | 2 kelompok × 2 `Input` + footer aksi |
| `HistoryChart` | Panel + ringkasan `Stat` + grafik + tooltip |

---

## 6. Layar dan perilaku

Bahasa UI semua dalam Indonesia; salin teks persis dari Figma (kumpulan di Lampiran A).

### 6.1 Login (`/login`)

- Latar `surface-page`; kartu 440px di tengah (`p-8 gap-6 rounded-lg shadow-md`). Isi berurutan: merek (logo 40px + "I-Surf", tengah), judul "Masuk" (`type-display`) + subjudul "Masuk dengan akun Staf atau Admin.", (banner galat bila ada), input **Email**, input **Kata sandi** (sufiks "Tampilkan"/"Sembunyikan"), tombol **Masuk** (primary, penuh), teks `type-caption text-muted` rata tengah: "Lupa kata sandi? Hubungi Admin untuk mengatur ulang." (**tidak ada reset mandiri**; akun dikelola Admin).
- Identitas = **email** (Firebase Auth email/password) `ASUMSI` (dokumen lama menyebut "username").
- **State:** Default (kursor di email → state Fokus), **Galat kredensial** (banner Bahaya "Gagal masuk" / "Email atau kata sandi salah. Periksa kembali lalu coba lagi." + kedua input state Error tanpa teks bantu), **Memuat** (kedua input Nonaktif, tombol `pending` berlabel "Memproses…"), **Sesi berakhir** (toast Info "Sesi berakhir" / "Silakan masuk kembali untuk melanjutkan.").
- Pemetaan galat Firebase: `auth/invalid-credential`, `auth/user-not-found`, `auth/wrong-password`, `auth/invalid-email` → pesan galat kredensial di atas (jangan bocorkan mana yang salah). `auth/too-many-requests` → "Terlalu banyak percobaan. Coba lagi beberapa menit lagi." `ASUMSI`. `auth/network-request-failed` → "Tidak dapat terhubung ke server." `ASUMSI`.
- Setelah masuk: baca `/users/{uid}`; Staf → `/pemantauan`; Admin → `/akun`. Hormati `?next=` bila aman (path internal).

### 6.2 Guard akses

| Kondisi | Hasil |
|---|---|
| Belum login | Redirect `/login?next=…` |
| Sesi kedaluwarsa saat memakai app | Redirect ke `/login` + toast "Sesi berakhir" |
| Staf membuka rute Admin (atau sebaliknya) | Layar **Akses ditolak** (`2004:964`): panel dengan ikon `TriangleAlert`, judul "Anda tidak memiliki akses", deskripsi "Halaman ini hanya dapat dibuka oleh Admin. Gunakan menu di atas untuk kembali." (sesuaikan untuk kebalikannya), tombol "Kembali ke Pemantauan" |
| Staf dengan `blockId = null` | Layar **Staf tanpa blok** (`2004:1002`): ikon `Inbox`, "Akun belum ditetapkan ke blok", "Hubungi Admin untuk menetapkan akun Anda ke sebuah blok. Data dan kontrol tersedia setelah itu.", tombol "Muat ulang" |

Penegakan sebenarnya ada di **Firebase Security Rules** (bagian 8.5); guard UI hanya kenyamanan.

### 6.3 Pemantauan (`/pemantauan`) — Staf

- Header `Halaman=Pemantauan`. Judul "Pemantauan", subjudul "Data terkini dari slave irigasi dan misting.", chip `Blok A` (nama blok staf) di kanan.
- Seksi **Irigasi** (judul `type-title` + keterangan `type-small text-muted` "Slave irigasi · Blok A") berisi **6 kartu**; seksi **Misting** ("Slave misting · Blok A") berisi **3 kartu**. Grid 2 kolom.
- Pemetaan kartu (kunci data dari firmware irigasi **fakta**; kunci misting **`ASUMSI`**):

| Kartu | Kunci data | Konversi | Satuan | Presisi | Ikon |
|---|---|---|---|---|---|
| Kelembaban Tanah | `soilMoist` | ×100 | % | 0 | Droplet |
| Level Air | `waterLevel` | ×100 | % | 0 | Waves |
| Level Pupuk | `fertLevel` | ×100 | % | 0 | FlaskConical |
| pH Tanah | `soilPH` | - | pH | 1 | Sprout |
| pH Pupuk | `fertPH` | - | pH | 1 | Beaker |
| TDS Pupuk | `fertTDS` | - | ppm | 0 | Activity |
| Suhu Udara | `temperature` `ASUMSI` | - | °C | 1 | Thermometer |
| Kelembaban Udara | `humidity` `ASUMSI` | - | % | 0 | Droplets |
| Indeks UV | `uv` `ASUMSI` | - | UVI | 0 | Sun |

- Data realtime via listener (`onValue`) ke `/latest` slave blok. "Diperbarui x menit lalu" diperbarui tiap ±30 detik tanpa mengambil data lagi.
- Sparkline: ~30 titik terakhir sensor itu (dari `/history` bila ada; kalau tidak, buffer in-memory dari pembaruan `onValue`). Jika tidak ada data tren, sembunyikan sparkline (kartu tetap rapi).
- Penentuan state kartu: bagian 7.1.
- Tidak ada layar kosong khusus. **Slot kosong** pada baris terakhir grid (kartu ke-9 sendirian) dibiarkan kosong (desain).

### 6.4 Kontrol (`/kontrol`) — Staf

Judul "Kontrol", subjudul "Kendalikan pompa irigasi dan misting secara manual.", chip Blok A. Dua panel kartu berdampingan (2 kolom, tinggi sama), lalu tabel **Perintah terbaru**.

**Panel Irigasi** (ikon Droplet; judul "Irigasi"; keterangan "Slave irigasi · Blok A"):

- Badge kanan atas: pompa menyala → **Ok "Pompa menyala"**; mati → **Netral "Pompa mati"**; slave `unreachable` atau master offline → **Danger "Tidak terjangkau"**.
- Blok status (`bg-surface-muted rounded-md p-4 gap-3`), baris label-kiri/nilai-kanan (`type-small`): **Sumber** ("Manual · 14:12", "Jadwal · 12:00", "Threshold", atau "—" saat mati), **Durasi** ("2 menit (otomatis)").
- Dua tombol berdampingan, lebar sama: **"Nyalakan irigasi"** (primary) dan **"Hentikan pompa"** (danger).
- Teks bantu `type-caption text-muted`: "Durasi diatur otomatis dan tidak dapat diubah. Hentikan pompa hanya berlaku saat pompa menyala dan tidak membatalkan jadwal berikutnya."

**Panel Misting** (ikon Droplets; "Misting"; "Slave misting · Blok A"):

- Badge: "Mode AUTO" (Netral) atau, saat timer, **Ok "Timer berjalan"** `ASUMSI`; unreachable → Danger "Tidak terjangkau".
- Blok status: **Mode** ("AUTO · mengikuti threshold" / "TIMER"), **Durasi timer** ("3 menit (otomatis)").
- Tombol: **"Mulai timer misting"** (primary) dan **"Batalkan timer"** (secondary).
- Teks bantu: "Timer baru ditolak selama timer berjalan; batalkan dulu untuk mengulang. Setelah selesai atau dibatalkan, misting kembali ke AUTO."

**Aturan tombol (state machine):**

| Tombol | Enabled bila | Pending bila | Label pending |
|---|---|---|---|
| Nyalakan irigasi | pompa **mati** DAN tidak ada perintah irigasi yang belum selesai | ada `irrigation_start` berstatus `sent`/`received` | "Menyalakan irigasi…" |
| Hentikan pompa | pompa **menyala** DAN tidak ada `pump_stop` yang belum selesai | ada `pump_stop` berstatus `sent`/`received` | "Menghentikan pompa…" |
| Mulai timer misting | mode = AUTO DAN tidak ada perintah misting yang belum selesai | ada `misting_timer_start` belum selesai | "Memulai timer…" |
| Batalkan timer | mode = TIMER DAN tidak ada `misting_timer_cancel` belum selesai | ada `misting_timer_cancel` belum selesai | "Membatalkan timer…" |

- **Master offline / slave unreachable:** semua tombol panel terkait **nonaktif**, dan tampil **Banner Bahaya** di bawah judul halaman: "Master tidak terhubung" / "Perintah tidak dapat dikirim sampai master kembali daring. Status yang tampil mungkin sudah tidak akurat." (layar `2005:1415`). Badge panel menjadi Danger.
- **Tanpa dialog konfirmasi** untuk "Hentikan pompa" (tindakan aman, harus 1 langkah, kecepatan lebih penting di lapangan). Tombol lain juga 1 langkah.
- Klik tombol menulis perintah (bagian 8.3), tombol langsung menjadi `pending`; kembali normal saat status perintah **terminal** (`confirmed`, `failed`, `expired`). Saat `failed`/`expired` tampilkan toast Gagal "Perintah gagal" / "Slave tidak membalas. Coba lagi." `ASUMSI` dan baris di tabel menunjukkan stepper Gagal.

**Tabel Perintah terbaru** (panel; judul `type-title` "Perintah terbaru", keterangan "Status diperbarui otomatis dari master"): 5 perintah terakhir blok, terbaru di atas. Kolom: Waktu (WIB) `10 Nov 2026 · 14:13` | Perintah | Target ("Slave irigasi"/"Slave misting") | Status (Stepper). **Kosong:** `EmptyState` "Belum ada perintah" / "Perintah yang Anda kirim akan muncul di sini beserta status pengirimannya." (layar `2005:1525`).

Label perintah: `irrigation_start` → "Nyalakan irigasi"; `pump_stop` → "Hentikan pompa"; `misting_timer_start` → "Mulai timer misting"; `misting_timer_cancel` → "Batalkan timer misting".

### 6.5 Riwayat (`/riwayat`) — Staf

- Judul "Riwayat", subjudul "Data historis sensor irigasi dan misting.", chip Blok A.
- **Filter:** kiri `Select` "Sensor" (label di atas, lebar 320; 9 sensor seperti tabel 6.3, default Kelembaban Tanah); kanan `Segmented` "Rentang waktu": **1 jam · 6 jam · 24 jam · 7 hari** (default 24 jam). Label filter sejajar atas.
- **Panel grafik:** judul `{Nama sensor} ({satuan})` (mis. "Kelembaban Tanah (%)"), keterangan "24 jam terakhir · satu titik tiap 5 menit", kanan "Diperbarui 09 Nov 2026 · 15:05 WIB". Baris **Stat**: Terakhir, Rata-rata, Minimum, Maksimum (1 desimal + satuan, `gap-12`). Lalu grafik tinggi ~290px:
  - Garis horizontal 4 buah (1px `border-default`), label sumbu Y `type-caption text-muted` rata kanan di kolom 36px kiri; plot mulai x=48.
  - Garis data 2px `accent-default` (ujung bulat) dengan area di bawahnya `accent-subtle` opacity 80%.
  - 7 label sumbu X (WIB) `type-caption text-muted`, rata tengah.
  - **Hover/fokus:** garis penanda vertikal putus-putus (1px `text-muted` 50%), titik 12px (isi putih, stroke 2px aksen), **tooltip** (`bg-surface-card rounded-md border shadow-md px-3 py-2`: baris waktu `type-caption text-muted` "09 Nov 2026 · 10:10 WIB", baris nilai `type-body` "66.5 %").
  - Skala Y otomatis dengan 4 garis "nice ticks" (contoh Figma 50–80).
- **Panel tabel** "Data terukur" (keterangan "10 data terbaru dari 288"): Waktu (WIB) | Nilai | Perubahan, 10 baris/halaman, terbaru di atas. **Perubahan** = selisih dengan titik sebelumnya: `+0.4 %` atau `−0.4 %` (tanda minus U+2212), nol ditulis `0.0 %` (tanpa tanda). Paginasi: "Menampilkan 1–10 dari 288 data" kiri; **Sebelumnya** (nonaktif di halaman 1) dan **Berikutnya** kanan.
- **State:** Memuat (skeleton ringkasan 4×96×44, grafik 290px, 6 baris tabel; layar `2005:983`), Kosong (`EmptyState` ikon Inbox "Belum ada data pada rentang ini" / "Coba pilih rentang waktu yang lebih panjang atau sensor lain."; panel tabel disembunyikan; `2005:1148`), Gagal (`EmptyState` ikon CloudOff "Gagal memuat riwayat" / "Koneksi ke server terputus atau data belum bisa diambil." + tombol "Coba lagi"; `2005:1280`).
- **Skala data:** 7 hari = 2.016 titik. Grafik harus **di-downsample** (≤ ~300 titik; rata-rata per bucket atau LTTB). Tabel memakai data teragregasi apa adanya dan dipaginasi dari sisi kueri (jangan memuat semuanya).
- **Aksesibilitas grafik:** beri `role="img"` + `aria-label` ringkas ("Grafik Kelembaban Tanah 24 jam terakhir, terakhir 72.3 %, minimum 58.6 %, maksimum 74.5 %"); tabel di bawah adalah alternatif data.

### 6.6 Konfigurasi (`/konfigurasi`) — Staf

Judul "Konfigurasi", subjudul "Atur jadwal irigasi dan threshold misting.", chip Blok A. Dua panel bertumpuk: **Irigasi** lalu **Misting**.

**Panel Irigasi** (ikon Droplet; "Irigasi"; "Jadwal penyiraman, berulang setiap hari (WIB)"; tombol **"Tambah jadwal"** primary di kanan atas):

- Tabel: **Mulai (WIB) | Selesai (WIB) | Durasi | Aksi** (Ubah, Hapus). Urut naik berdasarkan Mulai. Contoh: 07:00–07:30 (30 menit), 12:00–12:20 (20 menit), 17:30–18:00 (30 menit).
- **Durasi** = selesai − mulai: `< 60` → "30 menit"; kelipatan 60 → "1 jam"; selain itu "1 jam 30 menit".
- Footer: kiri "Status konfigurasi terakhir" + `Stepper`; kanan "3 dari 8 jadwal" (`type-small text-muted`). Batas 8 jadwal `ASUMSI` (kapasitas awal vektor di firmware); pada 8 jadwal tombol "Tambah jadwal" nonaktif dengan teks bantu.
- **Kosong:** `EmptyState` ikon Inbox "Belum ada jadwal penyiraman" / "Tambahkan jadwal agar irigasi berjalan otomatis setiap hari." + tombol "Tambah jadwal"; footer menampilkan "0 dari 8 jadwal" (`2005:1759`).

**Dialog Tambah/Ubah jadwal** (480px; judul "Tambah jadwal" / "Ubah jadwal"):

- Dua `Input` berdampingan: **Mulai** (sufiks "WIB", bantuan "Format 24 jam") dan **Selesai** (sufiks "WIB", bantuan "Maksimum 24:00"). Gunakan input teks bertopeng `HH:MM` atau `<input type="time" step="60">`.
- Blok ringkasan (`surface-muted`): **Durasi penyiraman** "30 menit" (dihitung langsung) dan **Berulang** "Setiap hari".
- Footer: **Batal** (secondary), **Simpan jadwal** (primary; **nonaktif** selama form tidak valid atau tidak berubah).
- **Validasi** (jalankan saat input berubah dan saat blur; pesan tampil di bawah input yang bermasalah, input state Error):

| Aturan | Pesan |
|---|---|
| Format bukan `HH:MM` 24 jam valid | "Gunakan format 24 jam, mis. 07:30" `ASUMSI` |
| `selesai <= mulai` | "Waktu selesai harus setelah waktu mulai" `ASUMSI` |
| `selesai > 24:00` (tidak boleh melewati tengah malam) | "Jadwal tidak boleh melewati pukul 24:00" `ASUMSI` |
| Tumpang tindih dengan jadwal lain (kecuali dirinya sendiri saat Ubah): `mulaiBaru < selesaiLama && selesaiBaru > mulaiLama` | **"Bertabrakan dengan jadwal 07:00–07:30"** (disebut jadwal yang bertabrakan; diletakkan di bawah Mulai) |

  *Batas yang berimpit boleh* (mis. 07:30–08:00 setelah 07:00–07:30): di firmware, jadwal dilewati hanya jika `start < stop jadwal sebelumnya`. **Alasan aturan ini:** firmware (`buildSchedules`) **diam-diam membuang** jadwal yang tumpang tindih, jadi UI harus mencegahnya di depan.
- Resolusi 1 menit. Kunci jadwal di firmware = waktu mulai `HH:MM` (unik) dan nilai = detik-dalam-hari waktu selesai (maks 86400); lihat 8.4.

**Dialog Hapus jadwal** (420px): judul "Hapus jadwal?"; isi "Jadwal 12:00 – 12:20 (20 menit) akan dihapus dari slave irigasi. Penyiraman pada jam itu tidak akan berjalan lagi."; footer **Batal** + **"Hapus jadwal"** (danger).

**Panel Misting** (ikon Droplets; "Misting"; "Threshold untuk mode AUTO"):

- Dua kelompok kartu-dalam (`bg-surface-muted rounded-md p-4 gap-4`) berdampingan: **Kelembaban udara** (Minimum, Maksimum; sufiks "%", bantuan "Rentang 0–100") dan **Suhu udara** (Minimum, Maksimum; sufiks "°C", bantuan "Rentang 0–60" `ASUMSI`). Total 4 input teks desimal (`inputMode="decimal"`).
- **Validasi:** `min < maks` pada tiap pasang, pesan di bawah input Minimum: **"Minimum harus lebih kecil dari maksimum"** (input Minimum state Error); di luar rentang: "Harus antara 0–100" / "Harus antara 0–60" `ASUMSI`. Nilai kosong/non-angka: "Isi dengan angka".
- Footer: kiri = (tidak ada perubahan) "Status konfigurasi terakhir" + `Stepper`; (ada perubahan) "Perubahan belum disimpan" + Badge **Warn "Belum disimpan"**. Kanan: **"Batalkan perubahan"** (secondary; aktif bila ada perubahan) dan **"Simpan threshold"** (primary; aktif hanya bila ada perubahan DAN valid). Layar `2005:1926`.
- **Setelah simpan:** form dianggap bersih (kedua tombol nonaktif), toast **Sukses** "Konfigurasi dikirim" / "Menunggu konfirmasi dari slave misting.", Stepper di footer menunjukkan status berjalan (mis. "Diterima master", `2005:2133`). Jika gagal: toast **Gagal** "Gagal mengirim konfigurasi" / "Master tidak merespons. Coba lagi beberapa saat." dan Stepper berstatus Gagal (`2005:2363`).
- Pasang peringatan `beforeunload` / konfirmasi navigasi bila ada perubahan belum disimpan.
- Semantik firmware threshold misting (kapan menyala/mati) **belum diketahui pihak desain**: jangan menyimpulkan di UI; UI hanya menyimpan 4 angka.

### 6.7 Menu akun dan keluar

Klik area akun di header membuka `AccountMenu` (5.16). "Keluar" → `signOut()` → `/login`.

### 6.8 Halaman Admin — `BELUM DIDESAIN`

Admin tidak boleh membuka data operasional (D19). Bangun 4 halaman CRUD dengan **pola yang sama dengan Konfigurasi/Riwayat**: Header **varian Admin** (buat: logo + menu **Akun · Area · Blok · Perangkat** + akun), judul halaman + chip/tombol "Tambah …" (primary), `DataTable` dalam panel kartu, aksi baris dengan `IconButton` (Ubah/Hapus), **Dialog** form (480px, `Input` + `Select`), **Dialog hapus** (pola 6.6), `EmptyState`, toast untuk hasil. Gunakan komponen dan token yang sama; jangan membuat gaya baru.

| Halaman | Kolom tabel | Field form | Aturan |
|---|---|---|---|
| **Akun** (UC-02) | Email, Peran, Blok, Aksi | Email, Peran (Admin/Staf), Blok (hanya bila Staf), Kata sandi awal | 1 staf = 1 blok (D2); tulis `users/{uid}/blockId` **dan** `blocks/{id}/staffUid` lewat satu multi-path update (D7). Pembuatan akun Auth memerlukan Admin SDK atau pendaftaran terpisah `ASUMSI`: untuk prototipe boleh dibuat di Firebase Console lalu UI hanya menetapkan peran/blok |
| **Area Tanam** (UC-03) | Nama, Tanaman, Media, Luas, Blok, Aksi | Nama, Tanaman, Media, Luas (m²), Blok (opsional) | `areas/{id}/blockId = null` berarti belum ditetapkan (D10); data tanaman wajib (D4, D6) |
| **Blok** (UC-04) | Nama, Staf, Slave irigasi, Slave misting, Tanam, Perkiraan panen, Aksi | Nama, Staf, Slave irigasi, Slave misting, Tanggal tanam, Perkiraan panen | Validasi tipe slave (D24); 1 blok = 1 siklus tanam (D9) |
| **Perangkat** (UC-05) | Nama, Tipe, MAC, Blok, Aksi | Nama, Blok | MAC dan tipe diisi master saat registrasi (read-only); pasangkan hanya slave bertipe sesuai |

Tampilkan juga `Area` milik blok di sisi Staf bila diperlukan (lihat 6.9).

### 6.9 Info blok/tanaman untuk Staf — `BELUM DIDESAIN`

Data tanaman, media, luas, tanggal tanam, dan perkiraan panen (D4, D6, D9) wajib ada di prototipe tetapi belum punya tempat di UI Staf. Saran minimal: panel ringkas **"Info blok"** di atas seksi Irigasi pada Pemantauan (`Stat` berderet: Tanaman, Media, Luas, Tanggal tanam, Perkiraan panen), atau halaman kecil `/blok`. Pakai komponen `Stat` dan panel kartu yang ada.

### 6.10 Responsif/mobile — `BELUM DIDESAIN`

**Staf di lapangan terutama memakai HP.** Desain hanya ada di 1440px; terapkan aturan ini dan uji pada lebar 360–414px:

- `< 768px`: **satu kolom** untuk semua grid (kartu sensor, panel kontrol, panel konfigurasi). Container `px-4`.
- Navigasi: header atas menyisakan logo + avatar; 4 menu pindah ke **bottom navigation** tetap (ikon + label, tinggi ≥ 56px, `bg-surface-card`, garis atas `border-default`, aktif `text-accent-default` dengan latar `accent-subtle`). Beri ruang `pb-20` di konten.
- **Kontrol:** tombol aksi **penuh lebar, bertumpuk**, tinggi ≥ 48px; "Hentikan pompa" tetap mudah dijangkau jempol. Panel Irigasi di atas Misting.
- Tabel: Riwayat (3 kolom) boleh tetap; Perintah dan Jadwal menjadi **daftar kartu** per baris (Stepper di bawah teks; tombol ikon di kanan atas) atau scroll horizontal berpenanda.
- Dialog → **bottom sheet** penuh lebar (sudut atas `rounded-lg`), tombol footer penuh lebar bertumpuk. Toast → pojok atas, lebar `calc(100% - 32px)`.
- Riwayat: filter bertumpuk (Select penuh lebar, Segmen penuh lebar dengan 4 opsi sama lebar); Stat 2×2; tinggi grafik ~220px; tooltip mengikuti sentuhan.
- Target sentuh minimal **44×44px**; hindari hover-only.
- `768–1023px`: grid 2 kolom dipertahankan; header menu tetap horizontal bila muat.

---

## 7. Aturan bisnis dan state

### 7.1 State kartu sensor (`deriveSensorState`)

Urutan prioritas (yang pertama cocok menang):

| # | Kondisi | State |
|---|---|---|
| 1 | Slave dinonaktifkan (`disabled === true`; **field belum ada**, `ASUMSI` di `/config/{slaveId}/disabled`) | Nonaktif |
| 2 | Langganan data belum menerima snapshot pertama | Memuat |
| 3 | `unreachable === true` ATAU node slave tidak ada | Unreachable (footer "Terakhir terbaca … lalu" bila ada `updatedAt`, jika tidak "Belum pernah terbaca") |
| 4 | `now − updatedAt > STALE_AFTER_MS` (default **60.000 ms** `ASUMSI`; polling master tiap 5 dtk, slave menganggap master hilang setelah 15 dtk) | Basi |
| 5 | selain itu | Normal |

Master mengirim `unreachable: true` bila slave tidak membalas dalam satu siklus (timeout 2 dtk); nilai terakhir dan `updatedAt` lama **tetap** tersimpan, jadi UI menampilkan nilai terakhir yang diredupkan.

### 7.2 Master offline

Tidak ada heartbeat khusus di firmware sekarang. `ASUMSI`: master dianggap offline bila **seluruh slave blok** `unreachable` atau `updatedAt` terbaru lebih tua dari **120 detik** (`MASTER_OFFLINE_AFTER_MS`). Rekomendasi ke tim firmware: master menulis `/master/lastSeen` (server timestamp) tiap siklus; UI lalu memakainya. Saat offline: Banner Bahaya (6.4) pada halaman **Kontrol**; di Pemantauan cukup kartu menjadi Basi/Unreachable. Banner dipasang di layout Staf agar konsisten (di Kontrol wajib).

### 7.3 Status perintah dan konfigurasi → Stepper

Siklus yang sama untuk **perintah** (`/commands/{id}/status`) dan **konfigurasi** (`/config/{slaveId}/status`):

| `status` | Arti | Stepper (varian) | Terminal? |
|---|---|---|---|
| `sent` | Web menulis ke RTDB | **Dikirim** (langkah 1 selesai) | tidak |
| `received` | Master mengambil dan meneruskan ke slave | **Diterima master** (1–2 selesai) | tidak |
| `confirmed` | Slave mengirim ACK | **Dikonfirmasi** (1–3 selesai) | ya |
| `failed` / `expired` | Slave tidak membalas / waktu habis / master restart | **Gagal** (1–2 selesai, langkah 3 merah berlabel "Gagal") | ya |

Perintah hilang saat master mati listrik (antrean di RAM). Master melapor boot ke web (`ASUMSI`: `/master/bootAt`); perintah berstatus `sent`/`received` yang lebih lama dari boot terakhir, atau lebih lama dari `COMMAND_TTL_MS` (default **30.000 ms** `ASUMSI`), ditandai `expired` oleh klien (atau master) agar tombol tidak menggantung.

### 7.4 Format

| Hal | Aturan | Contoh |
|---|---|---|
| Zona waktu | `Asia/Jakarta` | - |
| Tanggal-waktu panjang | `DD Mmm YYYY · HH:mm` (tengah-titik U+00B7), bulan singkat: Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des | `09 Nov 2026 · 15:05` |
| Dengan zona | tambah " WIB" | `09 Nov 2026 · 10:10 WIB` |
| Relatif | `< 1 menit` "baru saja"; `< 60 menit` "{n} menit lalu"; `< 24 jam` "{n} jam lalu"; selain itu tanggal panjang. Dibingkai "Diperbarui …" / "Terakhir terbaca …" | "Diperbarui 2 menit lalu" |
| Angka desimal | Figma memakai **titik** (`29.5`, `6.4`). Ikuti desain (`en-US`) **kecuali pemilik minta koma `id-ID`** `ASUMSI` | `72.3 %` |
| Satuan | Spasi sebelum "%" pada tabel/tooltip ("66.5 %"); pada kartu satuan terpisah ukuran kecil | - |
| Minus | U+2212 (−) pada Perubahan | `−0.4 %` |
| Durasi | lihat 6.6 | "1 jam 30 menit" |
| Jam jadwal | `HH:MM` 24 jam | `17:30` |

### 7.5 Konstanta yang harus berada di satu file (`lib/config.ts`)

```ts
export const IRRIGATION_MANUAL_DURATION_MIN = 2;   // ASUMSI (durasi jadwal default firmware = 120 dtk)
export const MISTING_TIMER_DURATION_MIN = 3;       // ASUMSI (batas D25, MANUAL_MAX_ON_MS=180000)
export const MAX_SCHEDULES = 8;                    // ASUMSI
export const STALE_AFTER_MS = 60_000;              // ASUMSI
export const MASTER_OFFLINE_AFTER_MS = 120_000;    // ASUMSI
export const COMMAND_TTL_MS = 30_000;              // ASUMSI
export const HISTORY_POINT_INTERVAL_MIN = 5;       // ASUMSI
export const HISTORY_MAX_RANGE_DAYS = 7;           // ASUMSI
export const HUMIDITY_RANGE = { min: 0, max: 100 };// ASUMSI
export const TEMPERATURE_RANGE = { min: 0, max: 60 };// ASUMSI
```

---

## 8. Data dan Firebase

### 8.1 Fakta dari firmware (sudah ada)

Master (`Master_Controller.ino`) setiap siklus polling (5 detik) memolling semua slave terdaftar, menunggu balasan ≤ 2 detik, lalu **PATCH** ke `/latest.json` (akun device, REST):

- Kunci slave: `slave{ID}` (ID bilangan bulat berurut dari 1, tersimpan di NVS master dan terikat ke MAC).
- Slave membalas → node diganti seluruhnya: semua kunci sensor + `unreachable: false` + `updatedAt: {".sv": "timestamp"}` (ms epoch dari server).
- Slave tidak membalas → hanya `slave{ID}/unreachable = true` (nilai dan `updatedAt` lama dipertahankan).
- Nilai `reqTime` dan `slaveID` **dibuang** dari node.
- **Tipe slave ("Irrigation"/"Misting") tidak ikut ditulis ke `/latest`**; hanya disimpan di RAM master. Karena itu UI memerlukan registri slave (8.2).

Laporan slave **irigasi** (kunci pada node `/latest/slave{ID}`):

| Kunci | Tipe | Arti |
|---|---|---|
| `waterLevel` | number 0–1 | Level reservoir air (rasio) |
| `fertLevel` | number 0–1 | Level reservoir pupuk |
| `soilMoist` | number 0–1 | Kelembaban tanah |
| `soilPH` | number 0–14 | pH tanah |
| `fertPH` | number 0–14 | pH larutan pupuk |
| `fertTDS` | number (ppm) | TDS larutan pupuk |
| `isPumpActive` | boolean | Pompa menyala |
| `isWaterSVActive` | boolean | Solenoid air terbuka |
| `isFertSVActive` | boolean | Solenoid pupuk terbuka |
| `unreachable` | boolean | Ditambahkan master |
| `updatedAt` | number (ms) | Ditambahkan master (server timestamp) |

> Nilai level/kelembaban berupa **rasio 0–1**; UI mengalikan 100. Dokumen proyek menyebut sensor `fertTemp` pada slave irigasi, tetapi tidak ada di laporan yang dibaca; UI tidak punya kartu untuk itu.

### 8.2 Model RTDB yang diperlukan UI (`ASUMSI` kecuali ditandai fakta)

```
/users/{uid}      { email, role: "admin"|"staff"|"device", blockId: string|null }
/areas/{areaId}   { nama, tanaman, media, luas, blockId: string|null }
/blocks/{blockId} { nama, staffUid: string|null, irrigationSlaveId: number|null,
                    mistingSlaveId: number|null, tanggalTanam, perkiraanPanen }
/slaves/{slaveId} { mac, nama, tipe: "Irrigation"|"Misting" }       // belum dipastikan ditulis master
/latest/slave{ID}  (FAKTA, bagian 8.1)   // + misting: temperature, humidity, uv, mode ("AUTO"|"TIMER")  ASUMSI nama kunci
/history/{slaveId}/{bucketTs} { <sensorKey>: number, ... }          // BELUM ADA di firmware
/commands/{commandId}  (8.3)
/config/{slaveId}      (8.4)
/master { lastSeen, bootAt }                                          // BELUM ADA
```

`slaveId` pada `/slaves`, `/blocks`, `/config`, `/history` = angka ID yang sama dengan `slave{ID}` di `/latest`.

**Tambahan yang perlu dari slave** (minta ke tim firmware, atau gunakan turunan di UI):

| Kebutuhan UI | Usulan |
|---|---|
| "Sumber" pompa pada panel Irigasi (Manual/Jadwal/Threshold) | slave melaporkan `pumpSource: "manual"|"schedule"|"threshold"|null` dan `pumpStartedAt`. Bila belum ada: turunkan "Manual" dari perintah `irrigation_start` berstatus `confirmed` dalam 2× durasi terakhir, selain itu "Jadwal" |
| Mode misting | `mode: "AUTO" | "TIMER"` |
| Slave nonaktif | `disabled` (bagian 7.1) |

### 8.3 Perintah (Web → RTDB → Master → Slave → ACK)

```jsonc
// /commands/{pushId}
{
  "slaveId": 1,
  "blockId": "blokA",
  "type": "irrigation_start" | "pump_stop" | "misting_timer_start" | "misting_timer_cancel",
  "status": "sent" | "received" | "confirmed" | "failed" | "expired",
  "createdAt": { ".sv": "timestamp" },
  "createdBy": "<uid>",
  "updatedAt": { ".sv": "timestamp" }   // diperbarui master pada tiap perubahan status
}
```

- **Tanpa parameter durasi/jam** (D31). Durasi ditentukan slave (konstanta firmware).
- Web hanya **menulis** dokumen baru dengan `status: "sent"`; **master** menaikkan `status`. Web tidak boleh mengubah status.
- Baca untuk tabel: `query(ref(db,"commands"), orderByChild("blockId"), equalTo(blockId), limitToLast(5))` (perlu `.indexOn: ["blockId"]`), urutkan `createdAt` menurun di klien.
- Master membaca perintah lewat polling atau stream (belum diputuskan); itu urusan firmware.

### 8.4 Konfigurasi (Web → RTDB → Master (NVS) → Slave (NVS) → ACK)

```jsonc
// /config/{slaveId}   untuk slave irigasi
{
  "schedules": {                                  // kunci = waktu mulai HH:MM (unik)
    "07:00": { "start": "07:00", "end": "07:30" },
    "12:00": { "start": "12:00", "end": "12:20" }
  },
  "status": "sent" | "received" | "confirmed" | "failed" | "expired",
  "updatedAt": { ".sv": "timestamp" }, "updatedBy": "<uid>"
}
// /config/{slaveId}   untuk slave misting
{ "thresholds": { "humidityMin": 60, "humidityMax": 80, "tempMin": 25, "tempMax": 32 },
  "status": "...", "updatedAt": {...}, "updatedBy": "<uid>" }
```

Pemetaan ke firmware irigasi (NVS namespace `saved_schedules`): kunci = `"HH:MM"` waktu mulai; nilai `uint32` = **waktu selesai dalam detik-dalam-hari** (`end = jam*3600 + menit*60`, maksimum `86400` untuk 24:00). Syarat firmware: `start < stop ≤ 86400`, jadwal terurut naik, **jadwal yang `start < stop jadwal sebelumnya` dibuang diam-diam**. Catatan: bila NVS jadwal **kosong saat boot**, firmware **menyemai jadwal default**; menghapus semua jadwal lalu me-reboot slave akan memunculkan jadwal default (perilaku firmware, bukan UI).

Simpan seluruh set jadwal sekaligus (satu tulis `schedules` + `status: "sent"`), bukan per-jadwal, agar master mengirim satu paket konsisten.

### 8.5 Auth dan Security Rules (sketsa, validasi dengan Firebase Emulator)

- Auth: email/password. Peran dibaca dari `/users/{uid}/role`.
- **Admin tidak boleh membaca `/latest`, `/history`, `/commands`, `/config`** (D19).
- Staf hanya membaca/menulis data **slave milik bloknya** (`/blocks/{blockId}/irrigationSlaveId|mistingSlaveId`).
- Device menulis `/latest`, `/history`, dan **status** perintah/konfigurasi.

```jsonc
{
  "rules": {
    ".read": false, ".write": false,
    "users": {
      "$uid": {
        ".read": "auth.uid === $uid || root.child('users/'+auth.uid+'/role').val() === 'admin'",
        ".write": "root.child('users/'+auth.uid+'/role').val() === 'admin'"
      }
    },
    "latest": {
      ".write": "root.child('users/'+auth.uid+'/role').val() === 'device'",
      "$slaveKey": {
        ".read": "root.child('users/'+auth.uid+'/role').val() === 'staff' && ( 'slave'+root.child('blocks/'+root.child('users/'+auth.uid+'/blockId').val()+'/irrigationSlaveId').val() === $slaveKey || 'slave'+root.child('blocks/'+root.child('users/'+auth.uid+'/blockId').val()+'/mistingSlaveId').val() === $slaveKey )"
      }
    }
    // /history, /commands, /config: pola serupa. Staf: baca + tulis perintah baru/konfigurasi milik bloknya.
    // Device: tulis status. /areas, /blocks, /slaves: Admin tulis; Staf baca bloknya.
  }
}
```

### 8.6 Lapisan data (hook yang disarankan)

```ts
useAuth(): { user, role, blockId, loading, signIn, signOut }
useBlock(): { block, irrigationSlaveId, mistingSlaveId }
useLatest(slaveId): { data?: LatestNode, state: "loading"|"ready", error? }       // onValue
useSensorStates(): Record<SensorKey, { state, value, updatedAt, trend }>
useHistory(sensorKey, range): { points, stats, loading, error, refetch }          // query + downsample
useCommands(): { items, send(type), pendingByType }
useConfig(slaveId): { config, save(partial), status }
useMasterOnline(): boolean
```

Tipe inti:

```ts
type CommandType = "irrigation_start" | "pump_stop" | "misting_timer_start" | "misting_timer_cancel";
type CycleStatus = "sent" | "received" | "confirmed" | "failed" | "expired";
interface Schedule { start: string; end: string }            // "HH:MM"
interface Thresholds { humidityMin: number; humidityMax: number; tempMin: number; tempMax: number }
interface IrrigationLatest {
  waterLevel: number; fertLevel: number; soilMoist: number; soilPH: number; fertPH: number; fertTDS: number;
  isPumpActive: boolean; isWaterSVActive: boolean; isFertSVActive: boolean;
  pumpSource?: "manual" | "schedule" | "threshold" | null;   // ASUMSI
  unreachable: boolean; updatedAt?: number;
}
interface MistingLatest { temperature: number; humidity: number; uv: number; mode: "AUTO" | "TIMER"; unreachable: boolean; updatedAt?: number } // ASUMSI
```

### 8.7 Data mock untuk demo (wajib disediakan)

Contoh kondisi yang harus bisa diputar di mode `mock` (untuk menguji semua state tanpa perangkat):

```json
{
  "slave1": { "waterLevel": 0.78, "fertLevel": 0.45, "soilMoist": 0.62, "soilPH": 6.4, "fertPH": 6.8,
              "fertTDS": 820, "isPumpActive": true, "isWaterSVActive": true, "isFertSVActive": false,
              "pumpSource": "manual", "unreachable": false, "updatedAt": 1794297900000 },
  "slave2": { "temperature": 29.5, "humidity": 74, "uv": 6, "mode": "AUTO", "unreachable": false, "updatedAt": 1794297900000 }
}
```

Sediakan sakelar dev untuk memicu: slave unreachable, data basi, master offline, perintah gagal, riwayat kosong/galat, kredensial salah. Riwayat mock: 288 titik/24 jam dengan pola kelembaban tanah turun pelan dan naik saat penyiraman (08:00/12:00/16:00).

---

## 9. Aksesibilitas dan kualitas

**Wajib:**

- `<html lang="id">`. Semantik HTML: `header`, `nav`, `main`, `table`/`th scope`, `ol` untuk stepper, `dialog`/`role=dialog`.
- **Fokus keyboard terlihat** di semua kontrol (`:focus-visible` outline 2px `accent-default`, offset 2px; lihat `tokens.css`). Tab order logis. Dialog: perangkap fokus, Esc menutup, fokus kembali.
- **Kontras** minimal AA: pakai token apa adanya (bagian 4.1). `status/disabled` hanya untuk grafis, bukan teks.
- **Warna bukan satu-satunya penanda:** status selalu disertai teks/ikon (Badge berteks, stepper berlabel, pesan galat berteks).
- **Target sentuh ≥ 44px** (tombol 48px, tombol ikon 44px, segmen 44px, item menu 44px).
- Tombol ikon wajib `aria-label`; badge/ikon dekoratif `aria-hidden`.
- Status dinamis: toast `role="status"`/`alert`; perubahan status perintah diumumkan lewat region `aria-live="polite"`.
- Input: `label` terhubung, galat via `aria-invalid` + `aria-describedby`; jangan hanya mengandalkan warna merah.
- Hormati `prefers-reduced-motion` (sudah di `tokens.css`).
- Grafik punya alternatif tabel dan `aria-label` ringkas (6.5).

**Performa:** langganan realtime hanya ke slave blok sendiri; hentikan langganan saat unmount; downsample grafik; jangan memuat riwayat penuh; gunakan `next/font` (tanpa FOUT).

**Keamanan:** jangan menyimpan kunci rahasia di klien selain konfigurasi publik Firebase; semua otorisasi ditegakkan oleh Security Rules, bukan UI; sanitasi `next`/redirect.

---

## 10. Rencana implementasi bertahap

Kerjakan **tahap demi tahap**; tiap tahap harus berjalan dan dapat didemokan sebelum lanjut.

| Tahap | Isi | Selesai bila |
|---|---|---|
| **M0** | Scaffold Next.js + TS + Tailwind, `tokens.css`, font Inter, `lib/config.ts`, DataProvider (mock + Firebase kosong), ESLint/Prettier | `npm run dev` jalan, halaman kosong memakai token |
| **M1** | Primitif UI: Button, IconButton, Input, Select, Segmented, Badge, Banner, Toast, EmptyState, Dialog, DataTable, Stepper, Stat, Header, AccountMenu. Halaman `/_kitchen-sink` menampilkan semua varian/state | Visual cocok dengan komponen Figma (`2003:856`, `60:509`, dst.) |
| **M2** | Auth: Login (semua state 6.1), guard (6.2), menu akun/keluar, sesi berakhir | Alur login/logout dan 3 layar akses berfungsi |
| **M3** | Lapisan data realtime + `deriveSensorState` + master online; unit test logika status | Tes lulus untuk semua cabang tabel 7.1 |
| **M4** | **Pemantauan** (9 kartu, 5 state, sparkline) | Cocok `52:315` dan state kartu |
| **M5** | **Riwayat** (filter, grafik, stat, tabel, 3 state) | Cocok `57:394`, `2005:983/1148/1280` |
| **M6** | **Kontrol** (panel, aturan tombol, tabel perintah + stepper, master offline) | Cocok `61:489`, `2005:1415/1525`; tes state machine tombol |
| **M7** | **Konfigurasi** (tabel jadwal + 3 dialog + validasi, form threshold, status ACK, toast) | Cocok `64:657`, dialog, `2005:1759/1926/2133/2363`; tes validasi jadwal |
| **M8** | Admin: Akun, Area, Blok, Perangkat + Header Admin (6.8) | CRUD dasar dengan multi-path update (D7) |
| **M9** | Info blok (6.9), responsif/mobile (6.10), audit a11y, Playwright alur utama, rapikan | Daftar periksa bagian 9 lulus; uji 360px |

**Definisi selesai prototipe** (dari pemilik proyek): data terkini dan riwayat tampil di dashboard; kontrol slave irigasi dan misting berjalan baik; diterima dosen.

**Kriteria penerimaan umum per layar:** (1) cocok dengan Figma pada 1440px (jarak, warna, tipografi dari token); (2) seluruh state di tabel layar terimplementasi; (3) keyboard-only dapat dipakai; (4) tidak ada nilai warna/px liar; (5) teks UI persis seperti Lampiran A.

---

## 11. Asumsi dan pertanyaan terbuka

Isolasikan semuanya di `lib/config.ts` atau satu modul; **jangan sebar**.

| # | Hal | Asumsi yang dipakai |
|---|---|---|
| 1 | Durasi irigasi manual | 2 menit (tampilan teks; nilai nyata ada di slave) |
| 2 | Durasi timer misting | 3 menit |
| 3 | Interval/masa simpan riwayat | 1 titik per 5 menit; maksimum 7 hari; `/history` teragregasi |
| 4 | Skema `/history`, `/commands`, `/config`, `/slaves`, `/master` | Bagian 8.2–8.4 |
| 5 | Kunci data misting | `temperature`, `humidity`, `uv`, `mode` |
| 6 | `pumpSource` dilaporkan slave | Bila tidak, diturunkan dari perintah (8.2) |
| 7 | Ambang basi / master offline / TTL perintah | 60 dtk / 120 dtk / 30 dtk |
| 8 | Master membaca perintah/konfigurasi lewat polling atau stream | Belum diputuskan (urusan firmware) |
| 9 | Timeout dan percobaan ulang perintah di master | Belum diputuskan; UI hanya menerima status akhir |
| 10 | Identitas login | Email (bukan "username") |
| 11 | Format angka | Titik desimal (mengikuti Figma) |
| 12 | Batas jumlah jadwal | 8 |
| 13 | Rentang valid suhu | 0–60 °C |
| 14 | Perilaku threshold misting di firmware (suhu ikut menentukan?) | Belum dipastikan; UI hanya menyimpan 4 angka |
| 15 | Detail "nonaktifkan slave" (F-11) dan letak UI-nya | **Belum ada UI**; sarankan toggle per slave di Konfigurasi bila dibutuhkan |
| 16 | Apakah menghentikan pompa manual saat threshold masih terlampaui boleh dinyalakan ulang oleh logika override/tunda (F-17) | Belum diputuskan; di luar UI |
| 17 | Pembuatan akun Firebase oleh Admin dari web | Butuh Admin SDK/fungsi server; untuk prototipe buat akun di Console |
| 18 | Scrim dialog, auto-dismiss toast | `bg-text-primary/40`; 5 dtk (Sukses/Info), Gagal manual |
| 19 | Logo | **Dummy**; ganti saat final |
| 20 | Pemilih blok multi-blok | Chip "Blok A" statis di prototipe; jadi pemilih saat >1 blok |

**Cacat/utang desain yang diketahui:** (a) `Tombol Sekunder` (44px) dan `Tombol Aksi/Sekunder` (48px) duplikat; satukan jadi satu `Button`. (b) Dialog dibuat tunggal-tunggal di Figma (bukan komponen); satukan di kode. (c) `Select` terbuka, fokus ring, scrim dialog, tablet, dan mobile belum digambar. (d) `Foundations` di Figma belum menampilkan `type/metric` dan `shadow/md`; nilai ada di bagian 4. (e) Sparkline di Figma adalah garis contoh statis. (f) Halaman Admin dan "Info blok" belum didesain.

**Di luar cakupan** (jangan dibangun): SD card offline, password AP per-perangkat, validasi TLS, enkripsi ESP-NOW, fuzzy inference (tugas akhir), **notifikasi** (D3), mode gelap, UI SoftAP/captive portal master (ada di firmware sebagai HTML statis terpisah).

---

## Lampiran A — Daftar teks UI (Indonesia)

**Navigasi:** Pemantauan · Riwayat · Kontrol · Konfigurasi · (akun) "Staf · Blok A" · menu: "Keluar".
**Umum:** "Blok A" · "Batal" · "Coba lagi" · "Kembali ke Pemantauan" · "Muat ulang".

**Login:** "Masuk" · "Masuk dengan akun Staf atau Admin." · "Email" · "Kata sandi" · "Tampilkan"/"Sembunyikan" · tombol "Masuk" / "Memproses…" · "Lupa kata sandi? Hubungi Admin untuk mengatur ulang." · banner "Gagal masuk" / "Email atau kata sandi salah. Periksa kembali lalu coba lagi." · toast "Sesi berakhir" / "Silakan masuk kembali untuk melanjutkan."
**Akses:** "Anda tidak memiliki akses" / "Halaman ini hanya dapat dibuka oleh Admin. Gunakan menu di atas untuk kembali." · "Akun belum ditetapkan ke blok" / "Hubungi Admin untuk menetapkan akun Anda ke sebuah blok. Data dan kontrol tersedia setelah itu."

**Pemantauan:** "Pemantauan" · "Data terkini dari slave irigasi dan misting." · "Irigasi" · "Slave irigasi · Blok A" · "Misting" · "Slave misting · Blok A" · kartu: Kelembaban Tanah, Level Air, Level Pupuk, pH Tanah, pH Pupuk, TDS Pupuk, Suhu Udara, Kelembaban Udara, Indeks UV · "Diperbarui 2 menit lalu" · "Diperbarui 18 menit lalu" · "Terakhir terbaca 1 jam lalu" · "Slave dinonaktifkan" · badge "Data lama" / "Tidak terjangkau" / "Nonaktif".

**Riwayat:** "Riwayat" · "Data historis sensor irigasi dan misting." · "Sensor" · "Rentang waktu" · "1 jam" "6 jam" "24 jam" "7 hari" · "24 jam terakhir · satu titik tiap 5 menit" · "Diperbarui 09 Nov 2026 · 15:05 WIB" · "Terakhir" "Rata-rata" "Minimum" "Maksimum" · "Data terukur" · "10 data terbaru dari 288" · kolom "Waktu (WIB)" "Nilai" "Perubahan" · "Menampilkan 1–10 dari 288 data" · "Sebelumnya" "Berikutnya" · kosong: "Belum ada data pada rentang ini" / "Coba pilih rentang waktu yang lebih panjang atau sensor lain." · gagal: "Gagal memuat riwayat" / "Koneksi ke server terputus atau data belum bisa diambil."

**Kontrol:** "Kontrol" · "Kendalikan pompa irigasi dan misting secara manual." · "Pompa menyala" · "Pompa mati" · "Mode AUTO" · "Tidak terjangkau" · "Sumber" · "Durasi" · "2 menit (otomatis)" · "Mode" · "AUTO · mengikuti threshold" · "Durasi timer" · "3 menit (otomatis)" · "Nyalakan irigasi" · "Hentikan pompa" · "Menghentikan pompa…" · "Menunggu konfirmasi" · "Mulai timer misting" · "Batalkan timer" · teks bantu irigasi dan misting (6.4) · banner "Master tidak terhubung" / "Perintah tidak dapat dikirim sampai master kembali daring. Status yang tampil mungkin sudah tidak akurat." · tabel "Perintah terbaru" / "Status diperbarui otomatis dari master" · kolom "Waktu (WIB)" "Perintah" "Target" "Status" · stepper "Dikirim" "Diterima master" "Dikonfirmasi" "Gagal" · kosong "Belum ada perintah" / "Perintah yang Anda kirim akan muncul di sini beserta status pengirimannya."

**Konfigurasi:** "Konfigurasi" · "Atur jadwal irigasi dan threshold misting." · "Irigasi" · "Jadwal penyiraman, berulang setiap hari (WIB)" · "Tambah jadwal" · "Mulai (WIB)" "Selesai (WIB)" "Durasi" "Aksi" · "Status konfigurasi terakhir" · "3 dari 8 jadwal" · kosong "Belum ada jadwal penyiraman" / "Tambahkan jadwal agar irigasi berjalan otomatis setiap hari." · dialog "Tambah jadwal" / "Ubah jadwal" · "Mulai" "Selesai" "WIB" "Format 24 jam" "Maksimum 24:00" · "Durasi penyiraman" "Berulang" "Setiap hari" · "Simpan jadwal" · "Bertabrakan dengan jadwal 07:00–07:30" · "Hapus jadwal?" / "Jadwal 12:00 – 12:20 (20 menit) akan dihapus dari slave irigasi. Penyiraman pada jam itu tidak akan berjalan lagi." · "Hapus jadwal" · "Misting" · "Threshold untuk mode AUTO" · "Kelembaban udara" "Suhu udara" "Minimum" "Maksimum" "%" "°C" · "Rentang 0–100" "Rentang 0–60" · "Minimum harus lebih kecil dari maksimum" · "Perubahan belum disimpan" / badge "Belum disimpan" · "Batalkan perubahan" · "Simpan threshold" · toast "Konfigurasi dikirim" / "Menunggu konfirmasi dari slave misting." · toast "Gagal mengirim konfigurasi" / "Master tidak merespons. Coba lagi beberapa saat."

---

## Lampiran B — Pemetaan kelas Tailwind untuk pola yang sering dipakai

| Pola | Kelas |
|---|---|
| Kartu/panel | `bg-surface-card border border-border-default rounded-lg` |
| Kartu dengan padding standar | `p-6` (24) dengan `flex flex-col gap-4` atau `gap-6` |
| Blok status/kelompok dalam kartu | `bg-surface-muted rounded-md p-4 flex flex-col gap-3` |
| Container halaman | `mx-auto w-full max-w-page px-6` |
| Judul halaman | `type-display text-text-primary` |
| Subjudul halaman | `type-body text-text-secondary` |
| Judul panel | `type-title text-text-primary` |
| Keterangan | `type-small text-text-muted` |
| Input kolom | `h-12 px-4 rounded-md border border-border-strong bg-surface-card` |
| Garis pemisah | `border-b border-border-default` |
| Kotak ikon sensor | `size-10 rounded-md bg-accent-subtle grid place-items-center` |
| Lingkaran ikon kosong | `size-16 rounded-full bg-surface-muted grid place-items-center` |
| Bayangan overlay | `shadow-md` |

Selesai. Bila ada keraguan, prioritaskan Figma dan tabel pada bagian 6–7; tandai setiap keputusan baru sebagai `ASUMSI` di bagian 11.
