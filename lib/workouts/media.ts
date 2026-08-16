// lib/workouts/media.ts
// Registry animasi Lottie per gerakan.
//
// Cara menambah animasi 3D untuk sebuah gerakan:
//   1. Taruh file `.json` hasil ekspor Lottie di `assets/workouts/`.
//      Nama file bebas, tapi pakai id gerakan supaya mudah dilacak
//      (mis. `squat.json` untuk exercise id "squat").
//   2. Daftarkan di peta di bawah — `require()` WAJIB ditulis literal karena
//      Metro me-resolve aset saat bundling, bukan saat runtime. Path dinamis
//      (`require(\`../../assets/workouts/${id}.json\`)`) TIDAK bisa.
//   3. Selesai. `ExerciseAnimation` otomatis memutar Lottie untuk id itu dan
//      tetap memakai figur vektor untuk gerakan yang belum punya file.
//
// Id gerakan yang tersedia ada di `EXERCISES` (lib/workouts/exercises.ts):
//   squat, push-up, jumping-jack, plank, lunge, crunch, glute-bridge,
//   high-knees, mountain-climber
//
// Catatan aset: file Lottie karakter 3D biasanya 50-200 KB. Pastikan lisensinya
// mengizinkan pemakaian komersial di dalam aplikasi sebelum dipasang.

// `require()` sebuah .json mengembalikan objek animasi Lottie apa adanya
// (bukan angka seperti require gambar), jadi tipenya dibiarkan longgar di sini.
const LOTTIE_BY_EXERCISE: Record<string, any> = {
  // Contoh setelah file dipasang:
  // squat: require("../../assets/workouts/squat.json"),
  // "push-up": require("../../assets/workouts/push-up.json"),
};

/** Sumber Lottie untuk sebuah gerakan, atau null bila belum ada asetnya. */
export function getWorkoutLottie(exerciseId: string): any | null {
  return LOTTIE_BY_EXERCISE[exerciseId] ?? null;
}

/** Dipakai layar daftar untuk menandai gerakan yang sudah punya animasi 3D. */
export function hasWorkoutLottie(exerciseId: string): boolean {
  return exerciseId in LOTTIE_BY_EXERCISE;
}
