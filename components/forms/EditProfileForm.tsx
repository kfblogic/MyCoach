import React, { useEffect, useState } from "react";
import { View, Text, TextInput, TouchableOpacity, Image, ScrollView, Alert } from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { ArrowLeftIcon, ChatBubbleOvalLeftEllipsisIcon, UserIcon, UserCircleIcon } from "react-native-heroicons/solid";
import { router } from "expo-router";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import * as ImagePicker from "expo-image-picker";
import { useProfile } from "@hooks/useProfile";
import { uploadAvatar, updateProfile } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

interface Props {
    role: "customer" | "trainer";
}

export const EditProfileForm: React.FC<Props> = ({ role }) => {
    const { loading, user, profile } = useProfile();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [address, setAddress] = useState("");
    const [bio, setBio] = useState("");
    const [gender, setGender] = useState<"male" | "female" | null>(null);

    const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR);
    const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const btn = useFadeSlide(120, 22, 420);

    useEffect(() => {
        if (!loading) {
            setName(profile?.full_name ?? user?.user_metadata?.full_name ?? "");
            setEmail(user?.email ?? "");
            setPhone(profile?.phone ?? user?.user_metadata?.phone ?? "");
            setAddress(profile?.address ?? "");
            setBio(profile?.bio ?? "");
            setGender(profile?.gender ?? null);
            setAvatarUrl(profile?.avatar_url || DEFAULT_AVATAR);
        }
    }, [loading, profile, user]);

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
            Alert.alert("Izin dibutuhkan", "Berikan izin untuk mengakses galeri.");
            return;
        }
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            quality: 0.85,
        });
        if (!result.canceled && result.assets?.[0]?.uri) {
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
            if (localAvatarUri) {
                finalAvatarUrl = await uploadAvatar(user.id, localAvatarUri, { useSignedUrl: false });
            }

            const updateData: any = {
                full_name: name || null,
                phone: phone || null,
                address: address || null,
                bio: bio || null,
                gender: gender || null,
                avatar_url: finalAvatarUrl || null,
            };

            await updateProfile(user.id, updateData);

            await setCachedProfile({
                id: user.id,
                full_name: name || null,
                email: user.email ?? null,
                avatar_url: finalAvatarUrl || null,
                updatedAt: Date.now(),
            });

            setAvatarUrl(finalAvatarUrl);
            setLocalAvatarUri(null);

            Alert.alert("Sukses", "Profil tersimpan.");
            router.push(role === "trainer" ? "/trainer/profile" : "/customer/profile");
        } catch (e: any) {
            Alert.alert("Gagal", e?.message ?? "Tidak bisa menyimpan profil.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
                <View className="flex-1 items-center justify-center">
                    <Text className="text-white">Loading profile…</Text>
                </View>
            </LinearGradient>
        );
    }

    const previewUri = localAvatarUri || avatarUrl || DEFAULT_AVATAR;

    return (
        <LinearGradient colors={["#000000", "#1C1B1B", "#0D0D0D"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ flex: 1 }}>
            <ScrollView
                showsVerticalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: wp(7), paddingTop: hp(14), paddingBottom: hp(10) }}
            >
                {/* HEADER */}
                <View
                    className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
                    style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}
                >
                    <TouchableOpacity
                        activeOpacity={0.8}
                        className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30 p-2.5"
                        onPress={() =>
                            role === "trainer" ? router.back() : router.push("/customer/profile")
                        }
                    >
                        <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
                    </TouchableOpacity>

                    <TouchableOpacity
                        activeOpacity={0.8}
                        className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30 p-2.5"
                    >
                        <ChatBubbleOvalLeftEllipsisIcon size={wp(5)} color="#D6B24E" />
                    </TouchableOpacity>
                </View>

                {/* TITLE */}
                <Text className="text-[#d6b25e] font-extrabold text-center mb-8 tracking-widest" style={{ fontSize: wp(7) }}>
                    {role === "trainer" ? "Edit Trainer Profile" : "Edit Profile"}
                </Text>

                {/* AVATAR */}
                <View className="items-center mb-12">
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

                {/* FORM */}
                <View className="space-y-8 mb-5">
                    {[
                        { label: "Nama Lengkap", value: name, set: setName, placeholder: "Masukkan nama kamu" },
                        { label: "Email", value: email, set: setEmail, placeholder: "Masukkan email kamu" },
                        { label: "Nomor Handphone", value: phone, set: setPhone, placeholder: "Masukkan nomor HP kamu" },
                        { label: "Alamat", value: address, set: setAddress, placeholder: "Masukkan alamat kamu" },
                    ].map((f, i) => (
                        <View key={i}>
                            <Text className="text-[#c6a15b] font-semibold mb-1.5" style={{ fontSize: wp(4) }}>
                                {f.label}
                            </Text>
                            <TextInput
                                value={f.value}
                                onChangeText={f.set as any}
                                placeholder={f.placeholder}
                                placeholderTextColor="#777"
                                className="text-white rounded-2xl px-5 py-4 bg-[#161616] border border-[#2a2a2a] shadow-inner"
                                style={{ fontSize: wp(3.8), borderColor: "#C8A94F50", borderWidth: 1 }}
                            />
                        </View>
                    ))}

                    {/* GENDER */}
                    <View className="mt-3">
                        <Text className="text-[#c6a15b] font-semibold mb-3" style={{ fontSize: wp(4) }}>
                            Jenis Kelamin
                        </Text>
                        <View className="flex-row justify-between px-2">
                            {[
                                { id: "male", label: "Laki-laki", icon: UserIcon },
                                { id: "female", label: "Perempuan", icon: UserCircleIcon },
                            ].map((g) => {
                                const Icon = g.icon;
                                const isSelected = gender === g.id;
                                return (
                                    <TouchableOpacity
                                        key={g.id}
                                        activeOpacity={0.9}
                                        onPress={() => setGender(g.id as "male" | "female")}
                                        className={`flex-1 mx-2 py-3 rounded-2xl items-center justify-center border ${isSelected ? "border-[#E7CA66] bg-[#E7CA6620]" : "border-[#3a3a3a] bg-[#161616]"
                                            }`}
                                        style={{ shadowColor: "#E7CA66", shadowOpacity: isSelected ? 0.3 : 0 }}
                                    >
                                        <Icon size={wp(7)} color={isSelected ? "#E7CA66" : "#888"} />
                                        <Text className={`mt-2 ${isSelected ? "text-[#E7CA66] font-semibold" : "text-gray-400"}`}>{g.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </View>

                    {/* BIO */}
                    <View className="mt-6">
                        <Text className="text-[#c6a15b] font-semibold mb-2" style={{ fontSize: wp(4) }}>
                            Bio
                        </Text>
                        <TextInput
                            value={bio}
                            onChangeText={setBio}
                            placeholder="Ceritakan sedikit tentang dirimu..."
                            placeholderTextColor="#777"
                            multiline
                            numberOfLines={4}
                            textAlignVertical="top"
                            className="text-white rounded-2xl px-5 py-4 bg-[#161616] border border-[#2a2a2a] shadow-inner"
                            style={{
                                fontSize: wp(3.8),
                                borderColor: "#C8A94F50",
                                borderWidth: 1,
                            }}
                        />
                    </View>

                    {/* TRAINER ONLY FIELD */}
                </View>

                {/* SAVE BUTTON */}
                <AnimatedContainer style={[btn, { width: wp("85%"), alignSelf: "center" }]}>
                    <GradientButton title={saving ? "SAVING..." : "SAVE"} onPress={handleSave} disabled={saving} />
                </AnimatedContainer>
            </ScrollView>
        </LinearGradient>
    );
};
