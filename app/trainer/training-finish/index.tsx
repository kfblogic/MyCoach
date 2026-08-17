// trainer/TrainingFinish/index.tsx
import React, { useState } from "react";
import { CategoryLoader } from "@ui/CategoryLoader";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import { SafeAreaView } from "react-native-safe-area-context";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import {
  ArrowLeftIcon,
  PlusIcon,
  CameraIcon,
  PhotoIcon,
  ChatBubbleLeftEllipsisIcon,
  FireIcon,
  ClockIcon,
  UserIcon,
  BoltIcon,
  ExclamationCircleIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { GradientButton } from "@ui/GradientButton";

import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { showAppAlert } from "@components/ui/AppAlert";
import ShareNotesModal, { type NoteParticipant } from "./ShareNotesModal";
import { C } from "@components/auth/AuthTokens";

const TRAINING_REPORT_BUCKET = "training-session-photos"; // ganti sesuai bucket kamu

async function uploadTrainingPhotos(
  uris: string[],
  trainerId: string,
  bookingId: string
): Promise<string[]> {
  const paths: string[] = [];

  for (const uri of uris) {
    const resp = await fetch(uri);
    const bytes = await resp.arrayBuffer();

    const ext = "jpg";
    const filePath = `trainer-${trainerId}/${bookingId}-${Date.now()}-${Math
      .random()
      .toString(36)
      .slice(2)}.${ext}`;

    const { error } = await supabase.storage
      .from(TRAINING_REPORT_BUCKET)
      .upload(filePath, bytes, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (error) throw error;
    paths.push(filePath);
  }

  return paths;
}


export default function TrainingFinishScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const {
    bookingId,
    customerName,
    date,
    startHour,
    endHour,
    category,
    session,
    day,
    customerId: customerIdParam,
  } = useLocalSearchParams<{
    bookingId?: string;
    customerName?: string;
    date?: string;
    startHour?: string;
    endHour?: string;
    category?: string;
    session?: string;
    day?: string;
    customerId?: string;
  }>();


  // field states
  const [feedback, setFeedback] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  const [duration, setDuration] = useState("");
  const [calorie, setCalorie] = useState("");

  const [trainingList, setTrainingList] = useState<string[]>([]);
  const [inputTraining, setInputTraining] = useState("");

  const [needsList, setNeedsList] = useState<string[]>([]);
  const [inputNeed, setInputNeed] = useState("");

  const [loading, setLoading] = useState(false);

  const [shareNotesVisible, setShareNotesVisible] = useState(false);
  const [shareParticipants, setShareParticipants] = useState<NoteParticipant[]>([]);
  const [notesSession, setNotesSession] = useState<{ bookingId: string; date: string; time: string; trainerId: string } | null>(null);

  const finishAndGoHome = () => {
    showAppAlert({
      type: "success",
      title: "Laporan Terkirim",
      message: "Laporan pelatihan berhasil dikirim. Customer akan mengkonfirmasi selesai pelatihan.",
      actions: [{ label: "Tutup", onPress: () => router.push("/trainer") }],
    });
  };

  const addTraining = () => {
    if (!inputTraining.trim()) return;
    setTrainingList([...trainingList, inputTraining.trim()]);
    setInputTraining("");
  };

  const addNeed = () => {
    if (!inputNeed.trim()) return;
    setNeedsList([...needsList, inputNeed.trim()]);
    setInputNeed("");
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    });

    if (!result.canceled) {
      setPhotos((prev) => [
        ...prev,
        ...result.assets.map((a) => a.uri),
      ]);
    }
  };

  const takePhoto = async () => {
    let permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      showAppAlert({ type: "warning", title: "Izin Diperlukan", message: "Aktifkan izin kamera terlebih dahulu." });
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled) {
      setPhotos((prev) => [...prev, result.assets[0].uri]);
    }
  };


  const submit = async () => {
    if (!duration || !calorie || photos.length === 0 || !feedback.trim()) {
      showAppAlert({ type: "warning", title: "Lengkapi Data", message: "Semua form wajib diisi." });
      return;
    }

    if (trainingList.length === 0) {
      showAppAlert({
        type: "warning",
        title: "Daftar Latihan Kosong",
        message: "Mohon isi daftar latihan yang dilakukan.",
      });
      return;
    }
    if (!bookingId || !date || !startHour) {
      showAppAlert({
        type: "warning",
        title: "Data kurang",
        message: "Booking / jadwal sesi tidak lengkap. Mohon kembali dan pilih dari calendar.",
      });
      return;
    }

    // parsing angka
    const durationInt = parseInt(duration, 10);
    const calorieInt = parseInt(calorie, 10);
    if (isNaN(durationInt) || isNaN(calorieInt)) {
      showAppAlert({
        type: "warning",
        title: "Format angka salah",
        message: "Durasi dan kalori harus berupa angka.",
      });
      return;
    }

    // parsing index sesi kalau mau disimpan
    let sessionIndex: number | null = null;
    if (session) {
      const m = String(session).match(/\d+/);
      if (m) {
        sessionIndex = parseInt(m[0], 10);
      }
    }

    try {
      setLoading(true);

      // 1) Ambil user (trainer)
      const {
        data: { user },
        error: userErr,
      } = await supabase.auth.getUser();
      if (userErr || !user) {
        logErrorToServer({
          error: userErr,
          tag: "TrainingFinish:auth getUser"
        })
        showAppAlert({ type: "error", title: "Error", message: "Tidak dapat menemukan data trainer." });
        return;
      }
      const trainerId = user.id;

      // 2) Ambil customer_id dari bookings
      const { data: bookingRow, error: bookingErr } = await supabase
        .from("bookings")
        .select("customer_id, booking_type, members")
        .eq("id", bookingId)
        .maybeSingle();

      if (bookingErr || !bookingRow) {
        logErrorToServer({
          error: bookingErr,
          tag: "TrainingFinish:fetch booking error"
        })
        showAppAlert({ type: "error", title: "Error", message: "Data booking tidak ditemukan." });
        return;
      }
      const customerId = bookingRow.customer_id as string;

      // 2b) Ambil avatar_url dari profiles
      const { data: profile, error: profileErr } = await supabase
        .from("profiles")
        .select("avatar_url")
        .eq("id", customerId)
        .maybeSingle();

      if (!profileErr && profile?.avatar_url) {
        setAvatarUrl(profile.avatar_url);
      }

      // 2c) Peserta buat Share Notes (single customer, atau resolve member couple/group)
      const memberIds: string[] = bookingRow.members?.member_ids ?? [];
      let participants: NoteParticipant[] = [];
      if (bookingRow.booking_type && bookingRow.booking_type !== "single" && memberIds.length) {
        for (const code of memberIds) {
          const { data: customerRow } = await supabase.from("customer").select("id").eq("customer_id", code).maybeSingle();
          if (!customerRow) continue;
          const { data: memberProfile } = await supabase.from("profiles").select("full_name, avatar_url").eq("id", String(customerRow.id)).maybeSingle();
          const name = memberProfile?.full_name || "Customer";
          participants.push({
            id: String(customerRow.id), name,
            avatar: memberProfile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`,
          });
        }
      } else {
        participants = [{
          id: customerId, name: customerName || "Customer",
          avatar: profile?.avatar_url || `https://ui-avatars.com/api/?name=${encodeURIComponent(customerName || "Customer")}`,
        }];
      }


      // 3) Upload semua foto ke storage
      const photoPaths = await uploadTrainingPhotos(photos, trainerId, bookingId);

      // normalisasi waktu jadi "HH:MM"
      const normalizedStart = String(startHour).slice(0, 5);

      // 4) Insert ke training_session_reports
      const { error: reportErr } = await supabase
        .from("training_session_reports")
        .insert({
          booking_id: bookingId,
          trainer_id: trainerId,
          customer_id: customerId,
          session_date: date,          // "YYYY-MM-DD"
          session_time: normalizedStart,
          session_index: sessionIndex,
          duration_minutes: durationInt,
          calories_burned: calorieInt,
          trainings: trainingList,
          needs: needsList,
          feedback: feedback.trim(),
          photo_path: photoPaths,      // << array string JSONB
        });


      if (reportErr) {
        logErrorToServer({
          error: reportErr,
          tag: "TrainingFinish:insert training_session_reports"
        })
        showAppAlert({
          type: "error",
          title: "Gagal",
          message: reportErr.message || "Gagal menyimpan laporan sesi.",
        });
        return;
      }

      // 5) Update status sesi ke waiting_customer_confirm
      const { data: currentBooking } = await supabase
        .from("bookings")
        .select("sessions")
        .eq("id", bookingId)
        .maybeSingle();

      if (currentBooking?.sessions) {
        const updatedSessions = (currentBooking.sessions as any[]).map((s: any) => {
          const sTime = String(s.time ?? "").slice(0, 5);
          if (s.date === date && sTime === normalizedStart && ["in_progress", "ongoing"].includes(s.status ?? "")) {
            return { ...s, status: "waiting_customer_confirm", done_at: new Date().toISOString() };
          }
          return s;
        });
        await supabase
          .from("bookings")
          .update({ sessions: updatedSessions, updated_at: new Date().toISOString() })
          .eq("id", bookingId);
      }

      // 6) Notifikasi ke customer
      await supabase.from("notifications").insert({
        user_id: customerId,
        role: "customer",
        type: "training_done",
        title: "Pelatihan Selesai — Konfirmasi Diperlukan",
        message: "Trainer telah menyelesaikan sesi. Silakan konfirmasi dan beri feedback.",
        data: {
          booking_id: bookingId,
          trainer_id: trainerId,
          session_date: date,
          session_time: normalizedStart,
        },
        is_read: false,
      }).then(undefined, () => {});

      setShareParticipants(participants);
      setNotesSession({ bookingId: bookingId as string, date, time: normalizedStart, trainerId });
      setShareNotesVisible(true);
    } catch (e: any) {
      logErrorToServer({
        error: e,
        tag: "TrainingFinish:TrainingFinish submit"
      })
      showAppAlert({ type: "error", title: "Error", message: "Terjadi kesalahan saat mengirim laporan." });
    } finally {
      setLoading(false);
    }
  };


  return (
    <LinearGradient
      colors={[C.bg, C.bg]}
      style={{ flex: 1, position: "relative" }}
    >
      <SafeAreaView className="flex-1">

        {/* HEADER */}
        <View className="flex-row items-center justify-between py-3 mt-1 mb-3">
          <TouchableOpacity
            onPress={() => router.back()}
            className="bg-[#111]/80 p-2 rounded-full border border-[#C9A44B]/30"
          >
            <ArrowLeftIcon size={wp(5)} color="#E7CA66" />
          </TouchableOpacity>

          <Text
            className="text-[#E7CA66] font-bold tracking-wide"
            style={{ fontSize: wp(4.8) }}
          >
            Laporan Pelatihan
          </Text>

          <View style={{ width: wp(8) }} />
        </View>

        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <ScrollView showsVerticalScrollIndicator={false}>

            {/* CUSTOMER CARD */}
            <View className="bg-[#121212] rounded-3xl border border-[#E7CA66]/25 p-5 mb-7 shadow-xl shadow-black/40">
              <View className="flex-row items-center mb-4">
                {avatarUrl ? (
                  <Image
                    source={{ uri: avatarUrl }}
                    className="w-12 h-12 rounded-full border border-[#E7CA66]/60"
                    resizeMode="cover"
                  />
                ) : (
                  <UserIcon size={wp(7)} color="#E7CA66" />
                )}

                <View className="ml-3">
                  <Text
                    className="text-[#E7CA66] font-semibold"
                    style={{ fontSize: wp(4.4) }}
                  >
                    {customerName}
                  </Text>
                  <Text className="text-gray-400" style={{ fontSize: wp(3.1) }}>
                    {/* day optional */}
                    {day ? `${day}, ` : ""}
                    {date} • {startHour} {endHour ? `- ${endHour}` : ""}
                  </Text>
                </View>
              </View>


              <View className="mt-2 space-y-1">
                <Text className="text-gray-400" style={{ fontSize: wp(3.3) }}>
                  Kategori: <Text className="text-[#E7CA66]">{category}</Text>
                </Text>
              </View>
            </View>

            {/* DURASI + KALORI */}
            <View className="mb-7 p-3">
              <Text className="text-[#E7CA66] font-bold mb-2" style={{ fontSize: wp(4.4) }}>
                Informasi Sesi
              </Text>
              <Text className="text-gray-500 mb-3" style={{ fontSize: wp(3.1) }}>
                Masukan durasi dan estimasi kalori yang terbakar.
              </Text>

              <View className="bg-[#111] rounded-2xl p-5 border border-[#E7CA66]/20">
                {/* Durasi */}
                <View className="mb-4">
                  <View className="flex-row items-center mb-1">
                    <ClockIcon size={wp(5)} color="#E7CA66" />
                    <Text className="text-gray-300 ml-2" style={{ fontSize: wp(3.6) }}>
                      Durasi Latihan (menit)
                    </Text>
                  </View>
                  <TextInput
                    value={duration}
                    onChangeText={setDuration}
                    keyboardType="numeric"
                    placeholder="Contoh: 60"
                    placeholderTextColor="#666"
                    className="bg-[#0D0D0D] text-white px-4 py-3 rounded-xl border border-[#E7CA66]/20"
                    style={{ fontSize: wp(3.6) }}
                  />
                </View>

                {/* Kalori */}
                <View className="">
                  <View className="flex-row items-center mb-1">
                    <FireIcon size={wp(5)} color="#E7CA66" />
                    <Text className="text-gray-300 ml-2" style={{ fontSize: wp(3.6) }}>
                      Kalori Terbakar
                    </Text>
                  </View>
                  <TextInput
                    value={calorie}
                    onChangeText={setCalorie}
                    keyboardType="numeric"
                    placeholder="Contoh: 450"
                    placeholderTextColor="#666"
                    className="bg-[#0D0D0D] text-white px-4 py-3 rounded-xl border border-[#E7CA66]/20"
                    style={{ fontSize: wp(3.6) }}
                  />
                </View>
              </View>
            </View>

            {/* DAFTAR LATIHAN */}
            <View className="mb-7 p-3">
              <Text className="text-[#E7CA66] font-bold mb-2" style={{ fontSize: wp(4.4) }}>
                Latihan yang Dilakukan
              </Text>
              <Text className="text-gray-500 mb-3" style={{ fontSize: wp(3.1) }}>
                Berisi list latihan yang dilakukan customer pada sesi ini.
              </Text>

              <View className="bg-[#111] rounded-2xl p-5 border border-[#E7CA66]/20">
                {/* existing list */}
                {trainingList.length > 0 ? (
                  <View className="mb-4">
                    {trainingList.map((t, i) => (
                      <View key={i} className="flex-row items-center mb-2">
                        <BoltIcon size={wp(4)} color="#E7CA66" />
                        <Text className="text-white ml-3" style={{ fontSize: wp(3.5) }}>
                          {t}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text className="text-gray-600 italic mb-4" style={{ fontSize: wp(3.2) }}>
                    Belum ada latihan ditambahkan
                  </Text>
                )}

                {/* add new */}
                <View className="flex-row">
                  <TextInput
                    placeholder="Tambah latihan..."
                    placeholderTextColor="#666"
                    value={inputTraining}
                    onChangeText={setInputTraining}
                    className="flex-1 bg-[#0D0D0D] text-white px-4 py-3 rounded-xl border border-[#E7CA66]/20"
                    style={{ fontSize: wp(3.5) }}
                  />
                  <TouchableOpacity
                    onPress={addTraining}
                    className="ml-3 bg-[#E7CA66] rounded-xl px-4 items-center justify-center"
                  >
                    <PlusIcon size={wp(5)} color="black" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* KEBUTUHAN CUSTOMER */}
            <View className="mb-7 p-3">
              <Text className="text-[#E7CA66] font-bold mb-2" style={{ fontSize: wp(4.4) }}>
                Kebutuhan Customer
              </Text>
              <Text className="text-gray-500 mb-3" style={{ fontSize: wp(3.1) }}>
                Tambahkan kebutuhan atau catatan tambahan mengenai customer.
              </Text>

              <View className="bg-[#111] rounded-2xl p-5 border border-[#E7CA66]/20">
                {/* list */}
                {needsList.length > 0 ? (
                  <View className="mb-4">
                    {needsList.map((n, i) => (
                      <View key={i} className="flex-row items-center mb-2">
                        <ExclamationCircleIcon size={wp(4)} color="#E7CA66" />
                        <Text className="text-white ml-3" style={{ fontSize: wp(3.5) }}>
                          {n}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text className="text-gray-600 italic mb-4" style={{ fontSize: wp(3.2) }}>
                    Belum ada kebutuhan
                  </Text>
                )}

                {/* add need */}
                <View className="flex-row">
                  <TextInput
                    placeholder="Tambah kebutuhan..."
                    placeholderTextColor="#666"
                    value={inputNeed}
                    onChangeText={setInputNeed}
                    className="flex-1 bg-[#0D0D0D] text-white px-4 py-3 rounded-xl border border-[#E7CA66]/20"
                    style={{ fontSize: wp(3.5) }}
                  />
                  <TouchableOpacity
                    onPress={addNeed}
                    className="ml-3 bg-[#E7CA66] rounded-xl px-4 items-center justify-center"
                  >
                    <PlusIcon size={wp(5)} color="black" />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* FEEDBACK */}
            <View className="mb-7 p-3">
              <Text className="text-[#E7CA66] font-bold mb-2" style={{ fontSize: wp(4.4) }}>
                Feedback Profesional untuk Customer
              </Text>
              <Text className="text-gray-500 mb-3" style={{ fontSize: wp(3.1) }}>
                Tulis evaluasi secara profesional dan jelas.
              </Text>

              <View className="bg-[#111] rounded-3xl p-5 border border-[#E7CA66]/20">
                <View className="flex-row items-center mb-2">
                  <ChatBubbleLeftEllipsisIcon size={wp(5)} color="#E7CA66" />
                  <Text className="text-gray-300 ml-2" style={{ fontSize: wp(3.6) }}>
                    Masukan & Evaluasi
                  </Text>
                </View>

                <TextInput
                  value={feedback}
                  onChangeText={setFeedback}
                  multiline
                  placeholder="Berikan komentar profesional dan detail..."
                  placeholderTextColor="#666"
                  className="bg-[#0D0D0D] text-white px-4 py-4 rounded-2xl h-32 border border-[#E7CA66]/20"
                  style={{ fontSize: wp(3.5) }}
                />
              </View>
            </View>

            {/* PHOTO */}
            <View className="mb-10 p-3">
              <Text className="text-[#E7CA66] font-bold mb-2" style={{ fontSize: wp(4.4) }}>
                Bukti Pelatihan
              </Text>
              <Text className="text-gray-500 mb-3" style={{ fontSize: wp(3.1) }}>
                Unggah minimal satu foto sebagai bukti sesi berlangsung.
              </Text>

              <View className="bg-[#111] p-5 border border-[#E7CA66]/20 rounded-3xl">

                {photos.length === 0 ? (
                  <View className="flex-row gap-3">

                    <TouchableOpacity
                      onPress={takePhoto}
                      className="flex-1 bg-[#0D0D0D] border border-[#E7CA66]/30 rounded-3xl py-7 items-center"
                    >
                      <CameraIcon size={wp(8)} color="#E7CA66" />
                      <Text className="text-gray-400 mt-2" style={{ fontSize: wp(3.2) }}>
                        Ambil Foto
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={pickImage}
                      className="flex-1 bg-[#0D0D0D] border border-[#E7CA66]/30 rounded-3xl py-7 items-center"
                    >
                      <PhotoIcon size={wp(8)} color="#E7CA66" />
                      <Text className="text-gray-400 mt-2" style={{ fontSize: wp(3.2) }}>
                        Unggah Foto
                      </Text>
                    </TouchableOpacity>

                  </View>
                ) : (
                  <>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      className="mb-3"
                    >
                      {photos.map((uri, idx) => (
                        <View key={idx} className="mr-3">
                          <Image
                            source={{ uri }}
                            className="rounded-2xl"
                            style={{
                              width: wp(40),
                              height: hp(22),
                              borderColor: "#E7CA66",
                              borderWidth: 1,
                            }}
                            resizeMode="cover"
                          />
                          <TouchableOpacity
                            onPress={() =>
                              setPhotos((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="mt-2 bg-[#E60404] py-1.5 rounded-xl"
                          >
                            <Text
                              className="text-white text-center text-xs font-semibold"
                            >
                              Hapus
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </ScrollView>

                    <View className="flex-row gap-3">
                      <TouchableOpacity
                        onPress={takePhoto}
                        className="flex-1 bg-[#0D0D0D] border border-[#E7CA66]/30 rounded-3xl py-4 items-center"
                      >
                        <CameraIcon size={wp(6)} color="#E7CA66" />
                        <Text
                          className="text-gray-400 mt-1"
                          style={{ fontSize: wp(3.1) }}
                        >
                          Tambah Foto Kamera
                        </Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={pickImage}
                        className="flex-1 bg-[#0D0D0D] border border-[#E7CA66]/30 rounded-3xl py-4 items-center"
                      >
                        <PhotoIcon size={wp(6)} color="#E7CA66" />
                        <Text
                          className="text-gray-400 mt-1"
                          style={{ fontSize: wp(3.1) }}
                        >
                          Tambah dari Galeri
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            </View>

            {/* SUBMIT BUTTON */}
            {/* SUBMIT BUTTON */}
            <GradientButton
              title={loading ? "Mengirim..." : "Kirim"}
              onPress={loading ? undefined : submit}
              disabled={loading}
            />


            <View style={{ height: hp(8) }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
      {loading && (
        <View className="absolute inset-0 bg-black/50 justify-center items-center">
          <CategoryLoader size={150} label="" />
          <Text className="text-[#E7CA66] mt-3 font-semibold">
            Mengirim laporan...
          </Text>
        </View>
      )}

      {notesSession && (
        <ShareNotesModal
          visible={shareNotesVisible}
          bookingId={notesSession.bookingId}
          sessionDate={notesSession.date}
          sessionTime={notesSession.time}
          trainerId={notesSession.trainerId}
          participants={shareParticipants}
          onClose={() => { setShareNotesVisible(false); finishAndGoHome(); }}
        />
      )}
    </LinearGradient>
  );
}
