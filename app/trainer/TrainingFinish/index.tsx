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
  ChatBubbleBottomCenterTextIcon,
  UserIcon,
  PaperAirplaneIcon,
  ExclamationCircleIcon,
} from "react-native-heroicons/solid";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

const TrainingFinishScreen = () => {
  const router = useRouter();
  const { customerName, session, date, startHour, endHour, category } =
    useLocalSearchParams();

  const [feedback, setFeedback] = useState("");
  const [trainingList, setTrainingList] = useState<string[]>([]);
  const [needsList, setNeedsList] = useState<string[]>([]);
  const [photo, setPhoto] = useState<string | null>(null);
  const [inputTraining, setInputTraining] = useState("");
  const [inputNeed, setInputNeed] = useState("");
  const [loading, setLoading] = useState(false);

  // Tambah list latihan / kebutuhan
  const addToList = (type: "training" | "need") => {
    if (type === "training" && inputTraining.trim()) {
      setTrainingList([...trainingList, inputTraining]);
      setInputTraining("");
    } else if (type === "need" && inputNeed.trim()) {
      setNeedsList([...needsList, inputNeed]);
      setInputNeed("");
    }
  };

  // Ambil dari galeri
  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  // Ambil langsung dari kamera
  const takePhoto = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Izin Diperlukan", "Aktifkan izin kamera untuk mengambil foto.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });
    if (!result.canceled) setPhoto(result.assets[0].uri);
  };

  // Submit laporan
  const submitData = () => {
    if (!photo || trainingList.length === 0 || !feedback.trim()) {
      Alert.alert(
        "Lengkapi Data",
        "Pastikan Anda telah mengisi semua bagian dan mengunggah foto bukti pelatihan."
      );
      return;
    }
    setLoading(true);
    setTimeout(() => {
      setLoading(false);
      Alert.alert("Pelatihan Selesai 🎉", "Laporan berhasil dikirim ke admin ✅", [
        {
          text: "Kembali ke Dashboard",
          onPress: () => router.push("/trainer"),
        },
      ]);
    }, 1200);
  };

  return (
    <SafeAreaView className="flex-1 bg-black">
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        className="flex-1 px-5 pb-6"
      >
        {/* Header */}
        <View
          className="flex-row items-center justify-between"
          style={{ marginTop: hp(1), marginBottom: hp(2) }}
        >
          <TouchableOpacity
            onPress={() => router.back()}
            className="bg-[#111111] p-2 rounded-full border border-[#E7CA66]/30"
          >
            <ArrowLeftIcon size={wp(5)} color="#E7CA66" />
          </TouchableOpacity>
          <Text
            className="text-[#E7CA66] font-bold"
            style={{ fontSize: wp(4.5) }}
          >
            Laporan Pelatihan
          </Text>
          <View style={{ width: wp(8) }} />
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: hp(8) }}
        >
          {/* Detail Customer */}
          <View className="bg-[#121212] rounded-2xl border border-[#E7CA66]/20 p-5 mb-5">
            <View className="flex-row items-center mb-3">
              <UserIcon size={wp(5)} color="#E7CA66" />
              <Text
                className="text-[#E7CA66] font-bold ml-2"
                style={{ fontSize: wp(4) }}
              >
                {customerName}
              </Text>
            </View>
            <Text className="text-gray-400" style={{ fontSize: wp(3.2) }}>
              Sesi: <Text className="text-[#E7CA66]">{session}</Text>
            </Text>
            <Text className="text-gray-400" style={{ fontSize: wp(3.2) }}>
              Kategori: <Text className="text-[#E7CA66]">{category}</Text>
            </Text>
            <Text className="text-gray-400" style={{ fontSize: wp(3.2) }}>
              {date} | {startHour}:00 - {endHour}:00
            </Text>
          </View>

          {/* Daftar Latihan */}
          <View className="mb-5 p-4">
            <View className="flex-row items-center mb-2">
              <ClipboardDocumentListIcon size={wp(5)} color="#E7CA66" />
              <Text
                className="text-[#E7CA66] font-semibold ml-2"
                style={{ fontSize: wp(4) }}
              >
                Daftar Latihan
              </Text>
            </View>
            <View className="bg-[#121212] rounded-2xl p-4 border border-[#E7CA66]/20">
              {trainingList.length ? (
                trainingList.map((t, i) => (
                  <Text key={i} className="text-white mb-1" style={{ fontSize: wp(3.5) }}>
                    • {t}
                  </Text>
                ))
              ) : (
                <Text className="text-gray-500 italic" style={{ fontSize: wp(3.2) }}>
                  Belum ada latihan ditambahkan
                </Text>
              )}
              <View className="flex-row mt-3">
                <TextInput
                  placeholder="Tambah latihan..."
                  placeholderTextColor="#777"
                  value={inputTraining}
                  onChangeText={setInputTraining}
                  className="flex-1 bg-[#0D0D0D] text-white rounded-xl px-3 py-2 border border-[#E7CA66]/20"
                  style={{ fontSize: wp(3.5) }}
                />
                <TouchableOpacity
                  onPress={() => addToList("training")}
                  className="bg-[#E7CA66] ml-2 px-3 rounded-xl justify-center"
                >
                  <PlusIcon size={wp(5)} color="black" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Masukan */}
          <View className="mb-5 p-4">
            <View className="flex-row items-center mb-2">
              <ChatBubbleBottomCenterTextIcon size={wp(5)} color="#E7CA66" />
              <Text
                className="text-[#E7CA66] font-semibold ml-2"
                style={{ fontSize: wp(4) }}
              >
                Masukan Kepada Customer
              </Text>
            </View>
            <TextInput
              placeholder="Tuliskan masukan atau evaluasi..."
              placeholderTextColor="#777"
              multiline
              value={feedback}
              onChangeText={setFeedback}
              className="bg-[#121212] border border-[#E7CA66]/20 text-white rounded-2xl p-4 h-32"
              style={{ fontSize: wp(3.5) }}
            />
          </View>

          {/* Kebutuhan */}
          <View className="mb-5 p-4">
            <View className="flex-row items-center mb-2">
              <ExclamationCircleIcon size={wp(5)} color="#E7CA66" />
              <Text
                className="text-[#E7CA66] font-semibold ml-2"
                style={{ fontSize: wp(4) }}
              >
                Kebutuhan Customer
              </Text>
            </View>
            <View className="bg-[#121212] rounded-2xl p-4 border border-[#E7CA66]/20">
              {needsList.length ? (
                needsList.map((n, i) => (
                  <Text key={i} className="text-white mb-1" style={{ fontSize: wp(3.5) }}>
                    • {n}
                  </Text>
                ))
              ) : (
                <Text className="text-gray-500 italic" style={{ fontSize: wp(3.2) }}>
                  Belum ada kebutuhan ditambahkan
                </Text>
              )}
              <View className="flex-row mt-3">
                <TextInput
                  placeholder="Tambah kebutuhan..."
                  placeholderTextColor="#777"
                  value={inputNeed}
                  onChangeText={setInputNeed}
                  className="flex-1 bg-[#0D0D0D] text-white rounded-xl px-3 py-2 border border-[#E7CA66]/20"
                  style={{ fontSize: wp(3.5) }}
                />
                <TouchableOpacity
                  onPress={() => addToList("need")}
                  className="bg-[#E7CA66] ml-2 px-3 rounded-xl justify-center"
                >
                  <PlusIcon size={wp(5)} color="black" />
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* Bukti Pelatihan */}
          <View className="mb-5 p-4">
            <View className="flex-row items-center mb-2">
              <CameraIcon size={wp(5)} color="#E7CA66" />
              <Text
                className="text-[#E7CA66] font-semibold ml-2"
                style={{ fontSize: wp(4) }}
              >
                Bukti Pelatihan
              </Text>
            </View>

            {!photo ? (
              <View className="flex-row gap-3">
                <TouchableOpacity
                  onPress={takePhoto}
                  className="flex-1 bg-[#121212] border border-[#E7CA66]/30 rounded-2xl p-5 justify-center items-center"
                >
                  <CameraIcon size={wp(7)} color="#E7CA66" />
                  <Text className="text-gray-400 mt-2" style={{ fontSize: wp(3.2) }}>
                    Ambil Foto
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={pickImage}
                  className="flex-1 bg-[#121212] border border-[#E7CA66]/30 rounded-2xl p-5 justify-center items-center"
                >
                  <PhotoIcon size={wp(7)} color="#E7CA66" />
                  <Text className="text-gray-400 mt-2" style={{ fontSize: wp(3.2) }}>
                    Unggah dari Galeri
                  </Text>
                </TouchableOpacity>
              </View>
            ) : (
              <>
                <Image
                  source={{ uri: photo }}
                  className="w-full rounded-2xl mb-3"
                  style={{
                    height: hp(28),
                    borderColor: "#E7CA66",
                    borderWidth: 1,
                  }}
                  resizeMode="cover"
                />
                <TouchableOpacity
                  onPress={() => setPhoto(null)}
                  className="bg-[#E60404] py-2 rounded-xl"
                >
                  <Text
                    className="text-white text-center font-bold"
                    style={{ fontSize: wp(3.5) }}
                  >
                    Hapus Foto
                  </Text>
                </TouchableOpacity>
              </>
            )}
          </View>

          {/* Tombol Kirim */}
          <TouchableOpacity
            disabled={loading}
            onPress={submitData}
            className={`rounded-2xl py-4 ${
              loading ? "bg-gray-600" : "bg-[#E7CA66]"
            }`}
          >
            {loading ? (
              <ActivityIndicator color="black" />
            ) : (
              <View className="flex-row items-center justify-center">
                <PaperAirplaneIcon size={wp(4.5)} color="black" />
                <Text
                  className="ml-2 font-bold text-black"
                  style={{ fontSize: wp(4) }}
                >
                  Kirim Laporan ke Admin
                </Text>
              </View>
            )}
          </TouchableOpacity>
        </ScrollView>
      </LinearGradient>
    </SafeAreaView>
  );
};

export default TrainingFinishScreen;
