// components/security/AppLockGate.tsx
// Kunci aplikasi berbasis PIN. Dipasang di layout role (saat ini trainer):
//  - terkunci begitu layout mount (jadi setiap habis login / buka app harus PIN),
//  - terkunci lagi setiap app kembali dari BACKGROUND (bukan dari picker/dialog
//    sistem yang cuma membuat app `inactive`),
//  - terkunci lagi setelah IDLE_MINUTES menit tanpa sentuhan sama sekali.
//
// Anak-anaknya tetap ter-mount di balik overlay supaya state layar tidak hilang
// setiap kali terkunci.
import { installPickerGuard, isSystemPickerOpen } from "@lib/security/pickerGuard";
import { setActivityHandler } from "@lib/security/activityBus";
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  AppState,
  BackHandler,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { router, usePathname } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";

import PinBoxInput from "@ui/PinBoxInput";
import { showAppAlert } from "@ui/AppAlert";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { svgIcon } from "@lib/icons";
import PinSvg from "@icons/pin.svg";

const LockIcon = svgIcon(PinSvg);

/** Idle tanpa interaksi sebelum app mengunci diri (permintaan produk: 15 menit). Ubah di sini. */
export const IDLE_MINUTES = 15;
export const IDLE_MS = IDLE_MINUTES * 60 * 1000;

installPickerGuard();

type Role = "trainer" | "customer";
type Step = "verify" | "create" | "confirm";

const RPC = {
  trainer: { has: "trainer_has_pin", verify: "trainer_verify_pin", set: "trainer_set_pin" },
  customer: { has: "customer_has_pin", verify: "customer_verify_pin", set: "customer_set_pin" },
} as const;

const PIN_LENGTH: Record<Role, number> = { trainer: 6, customer: 4 };

const FORGOT_ROUTE: Record<Role, string> = {
  trainer: "/trainer/profile/privacy/forgot-pin",
  customer: "/customer/pin?mode=forgot",
};

/**
 * True selama layar kunci menutupi app. Overlay-nya sebuah View absolut, jadi
 * apa pun yang di-render lewat <Modal> akan muncul DI ATAS-nya — konsumen
 * seperti pop-up event harus menahan diri selama masih terkunci.
 */
export const AppLockedContext = createContext(false);
export const useAppLocked = () => useContext(AppLockedContext);

/**
 * Sentuhan di dalam <Modal> tidak sampai ke View akar (Modal = window native
 * terpisah), jadi timer idle tidak ter-reset saat trainer lama mengisi form di
 * modal. Modal panjang memanggil `touch` dari `onTouchStart` container-nya.
 */
export const AppLockActivityContext = createContext<() => void>(() => {});
export const useAppLockActivity = () => useContext(AppLockActivityContext);

/**
 * User id yang sudah membuka kunci di sesi app ini, per role. Subtree bisa di-remount
 * tanpa app ditutup (mis. ganti "Ukuran Tampilan" di root layout) — tanpa ini gate
 * mulai lagi dari `locked=true` dan minta PIN ulang. Dicocokkan ke user aktif di
 * refreshPinState, jadi ganti akun / logout tetap terkunci.
 */
const unlockedUser: Partial<Record<Role, string>> = {};
supabase.auth.onAuthStateChange((event) => {
  if (event === "SIGNED_OUT") for (const k of Object.keys(unlockedUser)) delete unlockedUser[k as Role];
});

export default function AppLockGate({
  role,
  children,
}: {
  role: Role;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  // Satu-satunya layar yang boleh dibuka saat terkunci: alur Forgot PIN. Overlay
  // disembunyikan selama berada di sana, lalu muncul lagi begitu rute berpindah —
  // jadi app tidak pernah benar-benar terbuka tanpa PIN.
  const onForgotRoute = !!pathname && pathname.includes("forgot");

  const [locked, setLocked] = useState(() => !unlockedUser[role]);
  const [checking, setChecking] = useState(true);
  const [hasPin, setHasPin] = useState<boolean | null>(null);
  const [step, setStep] = useState<Step>("verify");
  const [value, setValue] = useState("");
  const [firstPin, setFirstPin] = useState("");
  const [busy, setBusy] = useState(false);
  const shake = useRef(new Animated.Value(0)).current;
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const length = PIN_LENGTH[role];
  const rpc = RPC[role];

  const lock = useCallback(() => {
    setValue("");
    setFirstPin("");
    delete unlockedUser[role];
    setLocked(true);
  }, [role]);

  const markUnlocked = useCallback(async () => {
    const { data } = await supabase.auth.getUser();
    if (data.user) unlockedUser[role] = data.user.id;
    setLocked(false);
  }, [role]);

  // Apakah akun ini sudah punya PIN? Kalau belum, overlay langsung minta membuat
  // (bukan melepas kunci) supaya tidak ada jalan masuk tanpa PIN sama sekali.
  const refreshPinState = useCallback(async () => {
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) {
        // Belum login — layout auth yang mengurus, jangan tampilkan overlay.
        setHasPin(null);
        delete unlockedUser[role];
        setLocked(false);
        return;
      }
      if (unlockedUser[role] && unlockedUser[role] !== auth.user.id) {
        delete unlockedUser[role];
        setLocked(true);
      }
      const { data, error } = await supabase.rpc(rpc.has);
      if (error) throw error;
      const exists = !!data;
      setHasPin(exists);
      setStep(exists ? "verify" : "create");
    } catch (e) {
      logErrorToServer({ error: e, tag: `AppLockGate:${role}:hasPin` });
      // Gagal memeriksa (mis. offline). Jangan mengunci permanen tanpa cara masuk.
      setHasPin(null);
      setLocked(false);
    } finally {
      setChecking(false);
    }
  }, [role, rpc.has]);

  useEffect(() => {
    void refreshPinState();
  }, [refreshPinState]);

  // Kembali dari BACKGROUND -> kunci lagi. Picker/kamera/dialog izin cuma membuat
  // state `inactive` (iOS) atau pause-resume singkat, dan itu tidak boleh mengunci.
  const prevAppState = useRef(AppState.currentState);
  const backgroundedAt = useRef(0);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      const cameFromBackground = prevAppState.current === "background";
      if (state === "background" && prevAppState.current !== "background") backgroundedAt.current = Date.now();
      prevAppState.current = state;
      if (state === "active" && cameFromBackground) {
        void refreshPinState();
        // Kembali dari picker/kamera sistem: jangan kunci — kecuali sudah lebih lama dari batas idle.
        const away = Date.now() - backgroundedAt.current;
        if (isSystemPickerOpen() && away < IDLE_MS) return;
        lock();
      }
    });
    return () => sub.remove();
  }, [lock, refreshPinState]);

  const resetIdle = useCallback(() => {
    if (locked) return;
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(lock, IDLE_MS);
  }, [locked, lock]);

  useEffect(() => {
    resetIdle();
    return () => {
      if (idleTimer.current) clearTimeout(idleTimer.current);
    };
  }, [resetIdle]);

  // Sentuhan di <Modal> (lib/ScaledModal.tsx) juga mereset idle.
  useEffect(() => {
    setActivityHandler(resetIdle);
    return () => setActivityHandler(null);
  }, [resetIdle]);

  // Tombol back Android tidak boleh melewati overlay.
  useEffect(() => {
    if (!locked) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => true);
    return () => sub.remove();
  }, [locked]);

  const shakeNow = useCallback(() => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 6, duration: 50, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  }, [shake]);

  const submit = useCallback(
    async (pin: string) => {
      if (busy) return;

      if (step === "verify") {
        setBusy(true);
        try {
          const { data, error } = await supabase.rpc(rpc.verify, { p_pin: pin });
          if (error) {
            const isLocked = String(error.message || "").includes("PIN locked");
            shakeNow();
            setValue("");
            showAppAlert({
              type: "error",
              title: "PIN salah",
              message: isLocked ? "Terlalu banyak percobaan. Coba lagi 15 menit." : error.message,
            });
            return;
          }
          if (!data) {
            shakeNow();
            setValue("");
            showAppAlert({ type: "error", title: "PIN salah", message: "PIN tidak cocok. Coba lagi." });
            return;
          }
          setValue("");
          await markUnlocked();
        } finally {
          setBusy(false);
        }
        return;
      }

      if (step === "create") {
        setFirstPin(pin);
        setValue("");
        setStep("confirm");
        return;
      }

      if (pin !== firstPin) {
        shakeNow();
        setValue("");
        setFirstPin("");
        setStep("create");
        showAppAlert({ type: "error", title: "PIN tidak cocok", message: "Ulangi pembuatan PIN." });
        return;
      }

      setBusy(true);
      try {
        const { error } = await supabase.rpc(rpc.set, { p_old_pin: null, p_new_pin: pin });
        if (error) throw error;
        setValue("");
        setHasPin(true);
        setStep("verify");
        await markUnlocked();
      } catch (e: any) {
        logErrorToServer({ error: e, tag: `AppLockGate:${role}:setPin` });
        showAppAlert({ type: "error", title: "Gagal", message: e?.message ?? "Tidak dapat menyimpan PIN." });
      } finally {
        setBusy(false);
      }
    },
    [busy, step, firstPin, rpc.set, rpc.verify, role, shakeNow]
  );

  const onChangeValue = useCallback(
    (v: string) => {
      setValue(v);
      if (v.length === length) void submit(v);
    },
    [length, submit]
  );

  const heading =
    step === "verify" ? "INPUT YOUR PIN"
    : step === "create" ? "CREATE YOUR PIN"
    : "CONFIRM YOUR PIN";

  const subtitle =
    step === "verify"
      ? "Masukkan PIN untuk membuka aplikasi"
      : step === "create"
        ? "Akun ini belum punya PIN. Buat PIN untuk mengamankan akunmu."
        : "Ulangi PIN yang tadi kamu buat";

  return (
    <View
      style={{ flex: 1 }}
      // Capture tanpa mengambil alih gesture: cuma untuk mereset timer idle.
      onStartShouldSetResponderCapture={() => {
        resetIdle();
        return false;
      }}
      onMoveShouldSetResponderCapture={() => {
        resetIdle();
        return false;
      }}
    >
      <AppLockActivityContext.Provider value={resetIdle}>
        <AppLockedContext.Provider value={locked && !onForgotRoute}>
          {children}
        </AppLockedContext.Provider>
      </AppLockActivityContext.Provider>

      {/* Overlay absolut, BUKAN <Modal>: di Android autofocus TextInput di dalam
          Modal sering diabaikan sistem sehingga keyboard tidak pernah muncul. */}
      {locked && !checking && !onForgotRoute ? (
        <KeyboardAvoidingView
          // Android: window sudah adjustResize; behavior "height" menyisakan tinggi lama setelah keyboard
          // tertutup sehingga overlay tidak menutup penuh (konten di bawahnya bocor).
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: C.bg,
            zIndex: 999,
            elevation: 999,
          }}
        >
          <ScrollView
            contentContainerStyle={{ flexGrow: 1, justifyContent: "center", paddingHorizontal: cw(4.3) }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <SafeAreaView edges={["top"]} />
            <View style={{ alignItems: "center", marginBottom: cw(6) }}>
              <LockIcon size={cw(16)} color={C.primary} />
            </View>

            <Text
              style={{
                fontFamily: F.heading,
                fontSize: cw(7),
                color: C.textPrimary,
                textAlign: "center",
                letterSpacing: 0.5,
              }}
            >
              {heading}
            </Text>
            <Text
              style={{
                fontFamily: F.body,
                fontSize: cw(3.4),
                color: C.textSecondary,
                textAlign: "center",
                marginTop: cw(2),
                marginBottom: cw(8),
                lineHeight: cw(5),
              }}
            >
              {subtitle}
            </Text>

            <Animated.View style={{ transform: [{ translateX: shake }] }}>
              {/* key ikut `locked` supaya field di-mount ulang (dan keyboard terbuka)
                  setiap kali app terkunci lagi, bukan cuma saat ganti step. */}
              <PinBoxInput
                key={`${step}-${locked}`}
                value={value}
                onChangeText={onChangeValue}
                length={length}
                focusDelayMs={250}
              />
            </Animated.View>

            {step === "verify" ? (
              <TouchableOpacity
                onPress={() => router.push(FORGOT_ROUTE[role] as never)}
                style={{ marginTop: cw(6) }}
              >
                <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textPrimary, textAlign: "center" }}>
                  Forgot PIN?
                </Text>
              </TouchableOpacity>
            ) : null}

            {busy ? <ActivityIndicator color={C.primary} style={{ marginTop: cw(6) }} /> : null}
            <SafeAreaView edges={["bottom"]} />
          </ScrollView>
        </KeyboardAvoidingView>
      ) : null}
    </View>
  );
}
