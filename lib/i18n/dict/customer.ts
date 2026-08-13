// lib/i18n/dict/customer.ts
// Kamus terjemahan layar CUSTOMER — English (default, mengikuti Figma) + Indonesia.
// Section diberi prefix "c" supaya tidak bentrok dengan section trainer yang
// namanya mirip (home/bookings/chat). Section lintas-role ada di ./shared.ts.
export const customerDict = {
  cAuth: {
    // Onboarding
    onboard1Title: { en: "ONE APP FOR EVERY SPORT", id: "SATU APLIKASI UNTUK SEMUA OLAHRAGA" },
    onboard1Body: {
      en: "Discover a wide range of sports and connect with certified coaches to achieve your personal goals.",
      id: "Temukan beragam olahraga dan terhubung dengan pelatih bersertifikat untuk mencapai tujuanmu.",
    },
    onboard2Title: { en: "TRAIN WITH CERTIFIED COACHES", id: "LATIHAN BERSAMA PELATIH BERSERTIFIKAT" },
    onboard2Body: {
      en: "Book professional coaches near you and train with a program built around your goals.",
      id: "Pesan pelatih profesional di dekatmu dan berlatih dengan program yang disusun sesuai tujuanmu.",
    },
    onboard3Title: { en: "TRACK YOUR PROGRESS", id: "PANTAU PERKEMBANGANMU" },
    onboard3Body: {
      en: "Follow every session, review your coach's notes, and see how far you have come.",
      id: "Ikuti setiap sesi, baca catatan pelatihmu, dan lihat sejauh mana kamu berkembang.",
    },

    // Sign In
    welcomeBack: { en: "WELCOME BACK!", id: "SELAMAT DATANG KEMBALI!" },
    signInSubtitle: {
      en: "Sign in to access your account and continue your fitness journey",
      id: "Masuk untuk mengakses akunmu dan lanjutkan perjalanan kebugaranmu",
    },
    signInGoogle: { en: "Sign In with Google", id: "Masuk dengan Google" },
    signInApple: { en: "Sign In with Apple", id: "Masuk dengan Apple" },

    // Select Sign Up
    selectSignUp: { en: "Select Sign Up", id: "Pilih Pendaftaran" },
    members: { en: "MEMBERS", id: "MEMBER" },
    membersDesc: {
      en: "Find and book professional coaches, join training sessions, and track your coaching journey",
      id: "Cari dan pesan pelatih profesional, ikuti sesi latihan, dan pantau perjalanan latihanmu",
    },
    coach: { en: "COACH", id: "PELATIH" },
    coachDesc: {
      en: "Offer your coaching services, manage bookings, and build your client base",
      id: "Tawarkan jasa kepelatihanmu, kelola booking, dan bangun basis klienmu",
    },

    // Complete Registration
    completeRegistration: { en: "Complete Registration", id: "Lengkapi Pendaftaran" },
    tellUsTitle: { en: "TELL US ABOUT YOURSELF", id: "CERITAKAN TENTANG DIRIMU" },
    tellUsSubtitle: {
      en: "This information helps us calculate your health metrics and personalize your fitness plan",
      id: "Informasi ini membantu kami menghitung metrik kesehatan dan menyesuaikan rencana kebugaranmu",
    },
    qName: { en: "What is your name?", id: "Siapa namamu?" },
    phName: { en: "Enter Your Name", id: "Masukkan namamu" },
    qAge: { en: "What is your age?", id: "Berapa usiamu?" },
    phBirthdate: { en: "Enter Birthdate", id: "Masukkan tanggal lahir" },
    qGender: { en: "What is your gender?", id: "Apa jenis kelaminmu?" },
    male: { en: "Male", id: "Laki-laki" },
    female: { en: "Female", id: "Perempuan" },
    qBody: { en: "What's your current body profile?", id: "Bagaimana profil tubuhmu saat ini?" },
    personalizeTitle: { en: "PERSONALIZE YOUR EXPERIENCE", id: "PERSONALISASI PENGALAMANMU" },
    personalizeSubtitle: {
      en: "Help us recommend activities that fit your lifestyle and health needs",
      id: "Bantu kami merekomendasikan aktivitas yang cocok dengan gaya hidup dan kebutuhan kesehatanmu",
    },
    multiSelectHint: { en: "Multiple selections allowed", id: "Boleh pilih lebih dari satu" },

    // Member Profile Ready
    memberReadyTitle: { en: "YOUR MEMBER PROFILE IS READY!", id: "PROFIL MEMBER KAMU SIAP!" },
    memberReadyBody: {
      en: "Your account has been created successfully. Start exploring coaches and book your first training session.",
      id: "Akunmu berhasil dibuat. Mulai jelajahi pelatih dan pesan sesi latihan pertamamu.",
    },

    // OTP
    otp: { en: "OTP", id: "OTP" },
    otpTitle: { en: "VERIFY YOUR ACCOUNT", id: "VERIFIKASI AKUNMU" },
    otpSubtitle: {
      en: "Input the 6-digit verification code to proceed",
      id: "Masukkan 6 digit kode verifikasi untuk melanjutkan",
    },
    otpSubmit: { en: "Submit Code", id: "Kirim Kode" },
    otpNotReceived: { en: "Didn't receive the code?", id: "Tidak menerima kode?" },
    otpResend: { en: "Resend", id: "Kirim Ulang" },

    // WhatsApp (BLOCKED — no provider yet)
    waTitle: { en: "INPUT YOUR WHATSAPP NUMBER", id: "MASUKKAN NOMOR WHATSAPP KAMU" },
    waSubtitle: {
      en: "Enter your registered WhatsApp number to receive a verification code",
      id: "Masukkan nomor WhatsApp terdaftar untuk menerima kode verifikasi",
    },
    waPlaceholder: { en: "WhatsApp Number", id: "Nomor WhatsApp" },
    waComingSoon: {
      en: "WhatsApp verification is not active yet.",
      id: "Verifikasi WhatsApp belum aktif.",
    },
  },

  cPin: {
    createPin: { en: "Create PIN", id: "Buat PIN" },
    changePin: { en: "Change PIN", id: "Ubah PIN" },
    forgotPin: { en: "Forgot PIN", id: "Lupa PIN" },
    inputPin: { en: "Input PIN", id: "Masukkan PIN" },
    createTitle: { en: "CREATE YOUR NEW PIN", id: "BUAT PIN BARUMU" },
    confirmTitle: { en: "CONFIRM YOUR NEW PIN", id: "KONFIRMASI PIN BARUMU" },
    inputNewTitle: { en: "INPUT YOUR NEW PIN", id: "MASUKKAN PIN BARUMU" },
    inputCurrentTitle: { en: "INPUT YOUR CURRENT PIN", id: "MASUKKAN PIN SAAT INI" },
    verifyTitle: { en: "INPUT YOUR PIN", id: "MASUKKAN PIN KAMU" },
    verifySubtitle: {
      en: "Enter your PIN to authorize this transaction",
      id: "Masukkan PIN untuk mengotorisasi transaksi ini",
    },
    changedTitle: { en: "PIN CHANGED SUCCESSFULLY", id: "PIN BERHASIL DIUBAH" },
    createdTitle: { en: "PIN CREATED SUCCESSFULLY", id: "PIN BERHASIL DIBUAT" },
    changedBody: {
      en: "Your PIN has been updated. Use it to authorize payments and top ups.",
      id: "PIN kamu sudah diperbarui. Gunakan untuk mengotorisasi pembayaran dan top up.",
    },
    mismatch: { en: "PIN does not match. Try again.", id: "PIN tidak cocok. Coba lagi." },
    wrongPin: { en: "Wrong PIN.", id: "PIN salah." },
    attemptsLeft: { en: "{n} attempts remaining", id: "Sisa {n} percobaan" },
    locked: {
      en: "Too many attempts. Try again in 15 minutes.",
      id: "Terlalu banyak percobaan. Coba lagi 15 menit.",
    },
    forgotLink: { en: "Forgot PIN?", id: "Lupa PIN?" },
    otpTitle: { en: "VERIFY YOUR ACCOUNT", id: "VERIFIKASI AKUNMU" },
    otpSubtitle: {
      en: "Input the 6-digit verification code to proceed",
      id: "Masukkan 6 digit kode verifikasi untuk melanjutkan",
    },
    submitCode: { en: "Submit Code", id: "Kirim Kode" },
    resendPrompt: { en: "Didn't receive the code?", id: "Belum menerima kode?" },
    resend: { en: "Resend", id: "Kirim ulang" },
    continue: { en: "Continue", id: "Lanjutkan" },
  },
  cProfile: {
    title: { en: "PROFILE", id: "PROFIL" },
    sectionActivity: { en: "Activity", id: "Aktivitas" },
    sectionPersonal: { en: "Personal", id: "Pribadi" },
    sectionApp: { en: "App", id: "Aplikasi" },
    healthAssessment: { en: "Health Assessment", id: "Penilaian Kesehatan" },
    goalsSettings: { en: "Goals Settings", id: "Pengaturan Tujuan" },
    gymHub: { en: "Gym Hub", id: "Gym Hub" },
    changePin: { en: "Change PIN", id: "Ubah PIN" },
    profileSetting: { en: "Profile Setting", id: "Pengaturan Profil" },
    savedAddress: { en: "Saved Address", id: "Alamat Tersimpan" },
    transactionHistory: { en: "Transaction History", id: "Riwayat Transaksi" },
    verificationData: { en: "Verification Data", id: "Data Verifikasi" },
    helpSupport: { en: "Help & Support", id: "Bantuan & Dukungan" },
    privacyPolicy: { en: "Privacy Policy", id: "Kebijakan Privasi" },
    rateApp: { en: "Rate This App", id: "Beri Nilai Aplikasi" },
  },

  cHome: {
    greetMorning: { en: "Good Morning,", id: "Selamat Pagi," },
    greetAfternoon: { en: "Good Afternoon,", id: "Selamat Siang," },
    greetEvening: { en: "Good Evening,", id: "Selamat Malam," },
    points: { en: "Points", id: "Poin" },
    packageSessions: { en: "Package Sessions", id: "Sesi Paket" },
    searchPlaceholder: { en: "Search Coach, Category or Videos...", id: "Cari pelatih, kategori, atau video..." },
    others: { en: "Others", id: "Lainnya" },
    upcomingSessions: { en: "Upcoming Sessions", id: "Sesi Mendatang" },
    bestCoach: { en: "Best Coach", id: "Pelatih Terbaik" },
    seeNearby: { en: "See Nearby", id: "Lihat Terdekat" },
    popularVideos: { en: "Popular Coach Videos", id: "Video Pelatih Populer" },
    seeAll: { en: "See All", id: "Lihat Semua" },
    noCoach: { en: "No coach available around your location yet.", id: "Belum ada pelatih di sekitar lokasimu." },
    loadingCoach: { en: "Finding the best coaches...", id: "Mencari coach terbaik..." },
    forYou: { en: "For You", id: "Untukmu" },
    otherCategories: { en: "Other Categories", id: "Kategori Lainnya" },
  },

  cBookings: {
    title: { en: "BOOKINGS", id: "PESANAN" },
    tabActive: { en: "Active", id: "Aktif" },
    tabNeedPayment: { en: "Need Payment", id: "Perlu Bayar" },
    tabCompleted: { en: "Completed", id: "Selesai" },
    tabCancelled: { en: "Cancelled", id: "Dibatalkan" },
    empty: { en: "No bookings in this tab yet.", id: "Belum ada pesanan di tab ini." },
    loading: { en: "Loading your bookings...", id: "Memuat pesananmu..." },
    payNow: { en: "Pay Now", id: "Bayar Sekarang" },
    bookAgain: { en: "Book Again", id: "Booking Lagi" },
  },

  cChat: {
    title: { en: "CHAT", id: "CHAT" },
    searchPlaceholder: { en: "Search Chats", id: "Cari Chat" },
    filterAll: { en: "All", id: "Semua" },
    filterUnread: { en: "Unread", id: "Belum Dibaca" },
    filterActive: { en: "Active", id: "Aktif" },
    empty: {
      en: "No chat history with a coach yet.\nTap + to start a chat with a coach you have booked.",
      id: "Belum ada riwayat chat dengan coach.\nTekan tombol + untuk memulai chat dengan trainer yang sudah kamu booking.",
    },
    noMatch: { en: "No chat matches your search.", id: "Tidak ada chat yang cocok dengan pencarian." },
    noNewCoachTitle: { en: "No new coach", id: "Tidak ada trainer baru" },
    noNewCoachBody: {
      en: "Every coach you booked already has a chat.",
      id: "Semua trainer yang kamu booking sudah punya chat.",
    },
    tapToStart: { en: "Tap to start chat", id: "Tap untuk mulai chat" },
    sharedLocation: { en: "Shared location", id: "Lokasi dibagikan" },
    openLocation: { en: "Open location", id: "Buka lokasi" },
    typeMessage: { en: "Type a message...", id: "Tulis pesan..." },
    read: { en: "Read", id: "Dibaca" },
  },
  cCoach: {
    title: { en: "Coach Profile", id: "Profil Pelatih" },
    yearsExperience: { en: "{n} Years Experience", id: "Pengalaman {n} Tahun" },
    certification: { en: "Certification", id: "Sertifikasi" },
    review: { en: "Review", id: "Ulasan" },
    noReviews: { en: "No reviews yet.", id: "Belum ada ulasan." },
    services: { en: "{n} Services", id: "{n} Layanan" },
    videos: { en: "{n} Videos", id: "{n} Video" },
    photos: { en: "Photos", id: "Foto" },
    socialMedia: { en: "Social Media", id: "Media Sosial" },
    askAvailability: { en: "Ask Availability", id: "Tanya Ketersediaan" },
    startFrom: { en: "Start from", id: "Mulai dari" },
    searchResult: { en: "Search Result", id: "Hasil Pencarian" },
    tabCoach: { en: "Coach", id: "Pelatih" },
    tabVideos: { en: "Videos", id: "Video" },
    noResult: { en: "No coach matches your search.", id: "Tidak ada pelatih yang cocok." },
  },
  cBookingDetail: {
    waitingYourConfirm: { en: "Waiting for your confirmation", id: "Menunggu konfirmasi kamu" },
    waitingCoach: { en: "Waiting for coach confirmation", id: "Menunggu konfirmasi coach" },
    inProgress: { en: "Session in progress", id: "Sesi sedang berjalan" },
    cancelled: { en: "Cancelled", id: "Dibatalkan" },
    confirmDone: { en: "Confirm & Give Feedback", id: "Konfirmasi & Beri Feedback" },
    cancelSession: { en: "Cancel Session", id: "Batalkan Sesi" },
    cancelTitle: { en: "Cancel this session?", id: "Batalkan sesi ini?" },
    cancelConfirm: {
      en: "Your coach will be notified. Cancelling is only possible at least 1 hour before the session starts.",
      id: "Coach kamu akan diberi tahu. Pembatalan hanya bisa dilakukan minimal 1 jam sebelum sesi dimulai.",
    },
    cancelDone: { en: "The session has been cancelled.", id: "Sesi sudah dibatalkan." },
    cancelFailed: { en: "Cancellation failed", id: "Pembatalan gagal" },
  },
  cWorkout: {
    title: { en: "Home Workout", id: "Latihan di Rumah" },
    subtitle: {
      en: "Animated movement guides you can follow at home. Each one shows exactly which muscles are working.",
      id: "Panduan gerakan beranimasi yang bisa kamu ikuti di rumah. Tiap gerakan menunjukkan otot mana yang bekerja.",
    },
    searchPlaceholder: { en: "Search movement or muscle", id: "Cari gerakan atau otot" },
    levelAll: { en: "All", id: "Semua" },
    beginner: { en: "Beginner", id: "Pemula" },
    intermediate: { en: "Intermediate", id: "Menengah" },
    advanced: { en: "Advanced", id: "Lanjutan" },
    empty: { en: "No movement matches your search.", id: "Tidak ada gerakan yang cocok." },
    notFound: { en: "Movement not found.", id: "Gerakan tidak ditemukan." },
    back: { en: "Back", id: "Kembali" },
    play: { en: "Play", id: "Mulai" },
    pause: { en: "Pause", id: "Jeda" },
    restart: { en: "Restart", id: "Ulangi" },
    reps: { en: "Reps", id: "Repetisi" },
    musclesWorked: { en: "Muscles Worked", id: "Otot yang Dilatih" },
    primary: { en: "Primary", id: "Utama" },
    secondary: { en: "Supporting", id: "Pendukung" },
    howTo: { en: "How To Do It", id: "Cara Melakukan" },
    formTips: { en: "Form Tips", id: "Tips Gerakan" },
    disclaimer: {
      en: "This guide is general information, not medical advice. Stop if you feel pain and consult your coach or a health professional.",
      id: "Panduan ini bersifat umum, bukan saran medis. Hentikan bila terasa nyeri dan konsultasikan ke coach atau tenaga kesehatan.",
    },
  },
} as const;
