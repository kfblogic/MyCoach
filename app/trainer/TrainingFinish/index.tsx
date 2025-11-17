import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Image,
  Alert,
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
  ClipboardDocumentListIcon,
  ChatBubbleLeftEllipsisIcon,
  FireIcon,
  ClockIcon,
  UserIcon,
  ShieldCheckIcon,
  ClipboardIcon,
  BoltIcon,
  ExclamationCircleIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { GradientButton } from "my-coach/components/ui/GradientButton";

export default function TrainingFinishScreen() {
  const router = useRouter();
  const { customerName, date, startHour, endHour, category, session } = useLocalSearchParams();

  // field states
  const [feedback, setFeedback] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);

  const [areaBody, setAreaBody] = useState("");
  const [duration, setDuration] = useState("");
  const [calorie, setCalorie] = useState("");

  const [trainingList, setTrainingList] = useState<string[]>([]);
  const [inputTraining, setInputTraining] = useState("");

  const [needsList, setNeedsList] = useState<string[]>([]);
  const [inputNeed, setInputNeed] = useState("");

  const [loading, setLoading] = useState(false);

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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const takePhoto = async () => {
    let permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Izin Diperlukan", "Aktifkan izin kamera terlebih dahulu.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  const submit = () => {
    if (!areaBody || !duration || !calorie || !photo || !feedback.trim()) {
      Alert.alert("Lengkapi Data", "Semua form wajib diisi.");
      return;
    }
    if (trainingList.length === 0) {
      Alert.alert("Daftar Latihan Kosong", "Mohon isi daftar latihan yang dilakukan.");
      return;
    }

    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Alert.alert("Sukses", "Laporan berhasil dikirim!", [
        { text: "Tutup", onPress: () => router.push("/trainer") },
      ]);
    }, 1200);
  };

  return (
    <LinearGradient
      colors={["#000000", "#0D0D0D", "#1A1A1A"]}
      style={{ flex: 1 }}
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
                <UserIcon size={wp(7)} color="#E7CA66" />
                <View className="ml-3">
                  <Text
                    className="text-[#E7CA66] font-semibold"
                    style={{ fontSize: wp(4.4) }}
                  >
                    {customerName}
                  </Text>
                  <Text className="text-gray-400" style={{ fontSize: wp(3.1) }}>
                    {date} • {startHour}:00 - {endHour}:00
                  </Text>
                </View>
              </View>

              <View className="mt-2 space-y-1">
                <Text className="text-gray-400" style={{ fontSize: wp(3.3) }}>
                  Sesi: <Text className="text-[#E7CA66]">{session}</Text>
                </Text>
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

                {!photo ? (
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
                    <Image
                      source={{ uri: photo }}
                      className="w-full rounded-3xl mb-3"
                      style={{ height: hp(28), borderColor: "#E7CA66", borderWidth: 1 }}
                      resizeMode="cover"
                    />

                    <TouchableOpacity
                      onPress={() => setPhoto(null)}
                      className="bg-[#E60404] py-3 rounded-xl"
                    >
                      <Text className="text-white font-semibold text-center" style={{ fontSize: wp(3.5) }}>
                        Hapus Foto
                      </Text>
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>

            {/* SUBMIT BUTTON */}
            <GradientButton
              title="Kirim"
              onPress={submit}
            />

            <View style={{ height: hp(8) }} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
