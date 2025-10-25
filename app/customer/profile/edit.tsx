import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, Alert } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon } from "react-native-heroicons/solid";
import { router } from "expo-router";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import * as ImagePicker from "expo-image-picker";
import { useScreenSize } from "@hooks/useScreenSize";
import { useProfile } from "@hooks/useProfile";
import { uploadAvatar, updateProfile } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

export default function EditProfile() {
  const { isTablet } = useScreenSize();
  const { loading, user, profile } = useProfile();

  // field data dari DB
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");

  // url avatar yang tersimpan di DB (public/signed url)
  const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR);

  // uri lokal (belum diupload). Kalau ada → pakai utk preview, nanti diupload saat SAVE
  const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);

  const btn = useFadeSlide(120, 22, 420);

  // isi form dari DB saat hook selesai
  useEffect(() => {
    if (!loading) {
      setName(profile?.full_name ?? user?.user_metadata?.full_name ?? "");
      setEmail(user?.email ?? "");
      setPhone(profile?.phone ?? user?.user_metadata?.phone ?? "");
      setAddress(profile?.address ?? "");
      setAvatarUrl(profile?.avatar_url || DEFAULT_AVATAR);
      // jangan setLocalAvatarUri di sini (biarkan null)
    }
  }, [loading, profile, user]);

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Izin dibutuhkan", "Berikan izin untuk mengakses galeri.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets?.[0]?.uri) {
      // ❗ Tidak upload di sini — hanya simpan untuk preview
      setLocalAvatarUri(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    try {
      if (!user?.id) {
        Alert.alert("Error", "Tidak ada user aktif.");
        return;
      }
      setSaving(true);

      let finalAvatarUrl = avatarUrl;

      // kalau user baru pilih gambar (localAvatarUri ada) → upload sekarang
      if (localAvatarUri) {
        finalAvatarUrl = await uploadAvatar(user.id, localAvatarUri, {
          useSignedUrl: false, // atau true jika mau signed
        });
      }

      // update profil sekali saja
      await updateProfile(user.id, {
        full_name: name || null,
        phone: phone || null,
        address: address || null,
        avatar_url: finalAvatarUrl || null,
      });

      await setCachedProfile({
        id: user.id,
        full_name: name || null,
        email: user.email ?? null, 
        avatar_url: finalAvatarUrl || null,
        updatedAt: Date.now(),
      });

      // sinkronkan state lokal
      setAvatarUrl(finalAvatarUrl);
      setLocalAvatarUri(null);

      // (Opsional) update email auth (akan kirim verif):
      // if (email && email !== user.email) {
      //   const { error } = await supabase.auth.updateUser({ email });
      //   if (error) throw error;
      // }

      Alert.alert("Sukses", "Profil tersimpan.");
      router.push("/customer/profile");
    } catch (e: any) {
      Alert.alert("Gagal", e?.message ?? "Tidak bisa menyimpan profil.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: "#fff" }}>Loading profile…</Text>
        </View>
      </LinearGradient>
    );
  }

  const previewUri = localAvatarUri || avatarUrl || DEFAULT_AVATAR; // ← hindari empty string

  return (
    <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: wp(7), paddingTop: hp(14), paddingBottom: hp(10) }}>
        {/* Header */}
        <View className="absolute top-2 left-0 right-0 flex-row justify-between items-center" style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}>
          <TouchableOpacity activeOpacity={0.8} className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }} onPress={() => router.push("/customer/profile")}>
            <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
          <TouchableOpacity activeOpacity={0.8} className="relative bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30" style={{ padding: wp(2.5) }}>
            <ChatBubbleOvalLeftEllipsisIcon size={wp(5)} color="#D6B24E" />
          </TouchableOpacity>
        </View>

        {/* TITLE */}
        <Text className="text-[#d6b25e] font-extrabold text-center" style={{ fontSize: wp(7), marginBottom: hp(4), letterSpacing: 1 }}>
          Edit Profile
        </Text>

        {/* PROFILE PHOTO */}
        <View className="items-center mb-12">
          <View className="items-center mt-6">
            <View className="relative">
              <Image
                source={{ uri: previewUri }}
                className="w-32 h-32 rounded-full"
                style={{ borderWidth: 2, borderColor: "#c6a15b" }}
              />
              <TouchableOpacity
                activeOpacity={0.9}
                className="absolute bottom-1 right-1 bg-[#c6a15b] w-8 h-8 rounded-full items-center justify-center"
                style={{ borderWidth: 1, borderColor: "#b68c45", opacity: saving ? 0.6 : 1 }}
                onPress={pickImage}
                disabled={saving}
              >
                <Feather name="camera" size={15} color="#0f0f0f" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* FORM */}
        <View className="space-y-8 mb-5">
          {[
            { label: "Nama Lengkap", value: name, set: setName, placeholder: "Masukkan nama kamu" },
            { label: "Email", value: email, set: setEmail, placeholder: "Masukkan email kamu" }, // (auth update optional)
            { label: "Nomor Handphone", value: phone, set: setPhone, placeholder: "Masukkan nomor HP kamu" },
            { label: "Alamat", value: address, set: setAddress, placeholder: "Masukkan alamat kamu" },
          ].map((f, i) => (
            <View key={i}>
              <Text className="text-[#c6a15b] font-semibold" style={{ fontSize: wp(4), marginBottom: hp(1.5) }}>
                {f.label}
              </Text>
              <TextInput
                value={f.value}
                onChangeText={f.set as any}
                placeholder={f.placeholder}
                placeholderTextColor="#777"
                className="text-white rounded-2xl px-5 py-4 mb-2 bg-[#161616] border border-[#2a2a2a] shadow-inner"
                style={{ fontSize: wp(3.8), borderRadius: 12, borderWidth: 1, borderColor: "#C8A94F50" }}
              />
            </View>
          ))}
        </View>

        {/* SAVE BUTTON */}
        <AnimatedContainer style={[btn, { width: wp("85%"), alignSelf: "center" }]}>
          <GradientButton title={saving ? "SAVING..." : "SAVE"} onPress={handleSave} disabled={saving} />
        </AnimatedContainer>
      </ScrollView>
    </LinearGradient>
  );
}
