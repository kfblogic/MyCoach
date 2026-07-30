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
  },
} as const;
