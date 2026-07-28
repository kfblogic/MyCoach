// Layar pemilihan jadwal untuk reschedule yang dimulai TRAINER.
//
// Screen-nya sendiri sama persis dengan milik customer, tapi tidak bisa dibuka lewat
// /customer/booking/calendarsessions: seluruh route /customer dijaga
// <Protected requiredRole="customer"> sehingga trainer langsung di-redirect ke /login.
// Di sini file yang sama dipasang ulang di bawah layout trainer.
export { default } from "../customer/booking/calendarsessions";
