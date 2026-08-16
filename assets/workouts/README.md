# Animasi gerakan (Lottie)

Taruh file animasi karakter 3D hasil ekspor Lottie (`.json`) di folder ini, lalu
daftarkan di [`lib/workouts/media.ts`](../../lib/workouts/media.ts).

```ts
const LOTTIE_BY_EXERCISE: Record<string, number> = {
  squat: require("../../assets/workouts/squat.json"),
  "push-up": require("../../assets/workouts/push-up.json"),
};
```

`require()` harus ditulis literal — Metro me-resolve aset saat bundling, jadi
path yang disusun saat runtime tidak akan ketemu.

## Id gerakan

`squat`, `push-up`, `jumping-jack`, `plank`, `lunge`, `crunch`, `glute-bridge`,
`high-knees`, `mountain-climber` (sumber: `lib/workouts/exercises.ts`).

## Yang perlu diperhatikan saat membeli/memesan aset

- **Lisensi** harus mengizinkan pemakaian komersial di dalam aplikasi.
- **Ukuran** wajar 50–200 KB per gerakan. File di atas ~1 MB akan memberatkan
  bundel aplikasi.
- **Kanvas persegi** dan gerakan yang berulang mulus (loop seamless), karena
  pemutar memutarnya terus-menerus.
- **Latar transparan** supaya menyatu dengan kartu gelap aplikasi.

Gerakan yang belum punya file di sini tetap memakai figur vektor bawaan
(`components/customer/ExerciseAnimation.tsx`) — tidak ada yang rusak bila
sebagian saja yang terpasang.
