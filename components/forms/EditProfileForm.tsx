//componentsforms/EditProfileForm.tsx
import React, { useEffect, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    Image,
    ScrollView,
    Alert,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { Feather } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { UserIcon, UserCircleIcon } from "react-native-heroicons/solid";
import { router } from "expo-router";
import { AnimatedContainer, useFadeSlide } from "@ui/Ani";
import { GradientButton } from "@ui/GradientButton";
import * as ImagePicker from "expo-image-picker";
import { useProfile } from "@hooks/useProfile";
import { uploadAvatar, updateProfile } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";
import HeaderActions from "../ui/BackChatHeader";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

interface Props {
    role: "customer" | "trainer";
}

export const EditProfileForm: React.FC<Props> = ({ role }) => {
    const { loading, user, profile } = useProfile();

    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [phone, setPhone] = useState("");
    const [bio, setBio] = useState("");
    const [gender, setGender] = useState<"male" | "female" | null>(null);

    const [weight, setWeight] = useState("");
    const [height, setHeight] = useState("");

    const [avatarUrl, setAvatarUrl] = useState<string>(DEFAULT_AVATAR);
    const [localAvatarUri, setLocalAvatarUri] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);

    const btn = useFadeSlide(120, 22, 420);

    useEffect(() => {
        if (!loading) {
            setName(profile?.full_name ?? user?.user_metadata?.full_name ?? "");
            setEmail(user?.email ?? "");
            setPhone(profile?.phone ?? user?.user_metadata?.phone ?? "");
            setBio(profile?.bio ?? "");
            setGender(profile?.gender ?? null);

            setWeight(profile?.weight?.toString() ?? "");
            setHeight(profile?.height?.toString() ?? "");

            setAvatarUrl(profile?.avatar_url || DEFAULT_AVATAR);
        }
    }, [loading, profile, user]);

    const pickImage = async () => {
        const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (status !== "granted") {
            Alert.alert("Permission Required", "Please allow gallery access.");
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
                Alert.alert("Error", "User not found.");
                return;
            }
            setSaving(true);

            let finalAvatarUrl = avatarUrl;
            if (localAvatarUri) {
                const uploadedUrl = await uploadAvatar(user.id, localAvatarUri, {
                    useSignedUrl: false,
                });

                // ✅ cache buster supaya gambar baru kepakai
                const v = Date.now();
                finalAvatarUrl = `${uploadedUrl}${uploadedUrl.includes("?") ? "&" : "?"}v=${v}`;
            }

            const updateData: any = {
                full_name: name || null,
                phone: phone || null,
                bio: bio || null,
                gender: gender || null,
                weight: weight || null,
                height: height || null,
                avatar_url: finalAvatarUrl || null,
            };

            await updateProfile(user.id, updateData);

            await setCachedProfile({
                id: user.id,
                full_name: name || null,
                phone: phone || null,
                address: profile?.address ?? null,
                weight: weight ? Number(weight) : null,
                height: height ? Number(height) : null,
                bio: bio || null,
                gender: gender || null,
                email: user.email ?? null,
                avatar_url: finalAvatarUrl || null,
                updatedAt: Date.now(),
            });


            setAvatarUrl(finalAvatarUrl);
            setLocalAvatarUri(null);

            Alert.alert("Success", "Profile updated successfully.");
            router.replace(role === "trainer" ? "/trainer/profile" : "/customer/profile");
        } catch (e: any) {
            Alert.alert("Failed", e?.message ?? "Could not save profile.");
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <LinearGradient
                colors={["#000000", "#1C1B1B", "#0D0D0D"]}
                style={{ flex: 1 }}
            >
                <View className="flex-1 items-center justify-center">
                    <Text className="text-white">Loading profile…</Text>
                </View>
            </LinearGradient>
        );
    }

    const previewUri = localAvatarUri || avatarUrl || DEFAULT_AVATAR;

    return (
        <KeyboardAvoidingView
            behavior={Platform.OS === "ios" ? "padding" : "height"}
            style={{ flex: 1 }}
        >
            <LinearGradient
                colors={["#000000", "#1C1B1B", "#0D0D0D"]}
                style={{ flex: 1 }}
            >
                {/* HEADER */}
                <HeaderActions
                    backTo={role === "trainer" ? "/trainer" : "/customer/profile"}
                    showChatDot={true}
                    onPressChat={() => {
                        role === "customer"
                            ? router.push("/trainer/message/TrainerChatList")
                            : router.push("/customer/message/CustomerChatList");
                    }}
                />

                {/* TITLE */}
                <Text
                    className="text-[#d6b25e] font-extrabold text-center mt-20 mb-2 tracking-widest"
                    style={{ fontSize: wp(6) }}
                >
                    {role === "trainer" ? "Trainer Profile" : "Customer Profile"}
                </Text>

                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingHorizontal: wp(7),
                        paddingTop: hp(4),
                        paddingBottom: hp(10),
                    }}
                >
                    {/* AVATAR */}
                    <View className="items-center mb-12">
                        <View className="relative">
                            <Image
                                key={previewUri}
                                source={{ uri: previewUri }}
                                className="w-32 h-32 rounded-full"
                                style={{ borderWidth: 2, borderColor: "#c6a15b" }}
                            />
                            <TouchableOpacity
                                activeOpacity={0.9}
                                className="absolute bottom-1 right-1 bg-[#c6a15b] w-8 h-8 rounded-full items-center justify-center"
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
                            {
                                label: "Full Name",
                                value: name,
                                set: setName,
                                placeholder: "Enter your full name",
                                isDisabled: true,
                            },
                            {
                                label: "Email",
                                value: email,
                                set: setEmail,
                                placeholder: "Enter your email",
                                isDisabled: false,
                                locked: true, // ⬅️ hanya penanda UI
                            },
                            {
                                label: "Phone Number",
                                value: phone,
                                set: setPhone,
                                placeholder: "Enter your phone number",
                                isDisabled: true,
                            },
                        ].map((f, i) => {
                            const isEmailLocked = f.label === "Email";

                            return (
                                <View key={i} className="mb-4">
                                    {/* ===== LABEL ROW ===== */}
                                    <View className="flex-row items-center justify-between mb-2">
                                        <Text
                                            className="text-[#c6a15b] font-semibold"
                                            style={{ fontSize: wp(4) }}
                                        >
                                            {f.label}
                                        </Text>
                                    </View>

                                    {/* ===== INPUT WRAPPER ===== */}
                                    <View className="relative">
                                        <TextInput
                                            value={f.value}
                                            onChangeText={f.set}
                                            placeholder={f.placeholder}
                                            placeholderTextColor="#777"
                                            editable={f.isDisabled}
                                            className={`text-white rounded-2xl px-5 py-4 bg-[#161616] border`}
                                            style={{
                                                fontSize: wp(3.8),
                                                borderColor: isEmailLocked ? "#C79B4460" : "#2a2a2a",
                                                opacity: isEmailLocked ? 0.85 : 1,
                                            }}
                                        />

                                        {/* ICON LOCK DI DALAM INPUT (EMAIL SAJA) */}
                                        {isEmailLocked && (
                                            <View
                                                style={{
                                                    position: "absolute",
                                                    right: 16,
                                                    top: "50%",
                                                    transform: [{ translateY: -10 }],
                                                    opacity: 0.7,
                                                }}
                                            >
                                                <Text style={{ color: "#C79B44", fontSize: wp(4) }}>
                                                    🔒
                                                </Text>
                                            </View>
                                        )}
                                    </View>

                                    {/* HINT TEXT */}
                                    {isEmailLocked && (
                                        <Text
                                            className="text-white/50 mt-1"
                                            style={{ fontSize: wp(3) }}
                                        >
                                            Email digunakan sebagai identitas akun dan tidak dapat
                                            diubah.
                                        </Text>
                                    )}
                                </View>
                            );
                        })}

                        {/* WEIGHT & HEIGHT — NEW SECTION */}
                        {/* BODY INFO */}
                        <View className="mt-6">
                            <Text
                                className="text-[#c6a15b] font-semibold mb-3"
                                style={{ fontSize: wp(4) }}
                            >
                                Body Information
                            </Text>

                            <View className="flex-row justify-between">
                                {/* WEIGHT */}
                                <View style={{ width: "48%" }}>
                                    <Text
                                        className="text-gray-400 mb-1"
                                        style={{ fontSize: wp(3.5) }}
                                    >
                                        Weight
                                    </Text>

                                    <View className="flex-row items-center bg-[#161616] border border-[#2a2a2a] rounded-2xl px-5 py-4">
                                        <TextInput
                                            value={weight}
                                            onChangeText={setWeight}
                                            keyboardType="numeric"
                                            placeholder="70"
                                            placeholderTextColor="#777"
                                            className="text-white flex-1"
                                            style={{ fontSize: wp(3.8) }}
                                        />
                                        <Text
                                            className="text-[#d6b25e] ml-2"
                                            style={{ fontSize: wp(3.8) }}
                                        >
                                            kg
                                        </Text>
                                    </View>
                                </View>

                                {/* HEIGHT */}
                                <View style={{ width: "48%" }}>
                                    <Text
                                        className="text-gray-400 mb-1"
                                        style={{ fontSize: wp(3.5) }}
                                    >
                                        Height
                                    </Text>

                                    <View className="flex-row items-center bg-[#161616] border border-[#2a2a2a] rounded-2xl px-5 py-4">
                                        <TextInput
                                            value={height}
                                            onChangeText={setHeight}
                                            keyboardType="numeric"
                                            placeholder="170"
                                            placeholderTextColor="#777"
                                            className="text-white flex-1"
                                            style={{ fontSize: wp(3.8) }}
                                        />
                                        <Text
                                            className="text-[#d6b25e] ml-2"
                                            style={{ fontSize: wp(3.8) }}
                                        >
                                            cm
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </View>

                        {/* GENDER */}
                        <View className="mt-3">
                            <Text
                                className="text-[#c6a15b] font-semibold mb-3"
                                style={{ fontSize: wp(4) }}
                            >
                                Gender
                            </Text>

                            <View className="flex-row justify-between px-2">
                                {[
                                    { id: "male", label: "Male", icon: UserIcon },
                                    { id: "female", label: "Female", icon: UserCircleIcon },
                                ].map((g) => {
                                    const Icon = g.icon;
                                    const isSelected = gender === g.id;

                                    return (
                                        <TouchableOpacity
                                            key={g.id}
                                            onPress={() => setGender(g.id as "male" | "female")}
                                            className={`flex-1 mx-2 py-3 rounded-2xl items-center justify-center border ${isSelected
                                                ? "border-[#E7CA66] bg-[#E7CA6620]"
                                                : "border-[#3a3a3a] bg-[#161616]"
                                                }`}
                                        >
                                            <Icon
                                                size={wp(7)}
                                                color={isSelected ? "#E7CA66" : "#888"}
                                            />
                                            <Text
                                                className={`mt-2 ${isSelected
                                                    ? "text-[#E7CA66] font-semibold"
                                                    : "text-gray-400"
                                                    }`}
                                            >
                                                {g.label}
                                            </Text>
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* BIO */}
                        <View className="mt-6">
                            <Text
                                className="text-[#c6a15b] font-semibold mb-2"
                                style={{ fontSize: wp(4) }}
                            >
                                Bio
                            </Text>
                            <TextInput
                                value={bio}
                                onChangeText={setBio}
                                placeholder="Tell something about yourself..."
                                placeholderTextColor="#777"
                                multiline
                                numberOfLines={4}
                                textAlignVertical="top"
                                className="text-white rounded-2xl px-5 py-4 bg-[#161616] border border-[#2a2a2a]"
                                style={{
                                    fontSize: wp(3.8),
                                    borderColor: "#C8A94F50",
                                }}
                            />
                        </View>
                    </View>

                    {/* SAVE BUTTON */}
                    <AnimatedContainer
                        style={[btn, { width: wp("85%"), alignSelf: "center" }]}
                    >
                        <GradientButton
                            title={saving ? "SAVING..." : "SAVE"}
                            onPress={handleSave}
                            disabled={saving}
                        />
                    </AnimatedContainer>
                </ScrollView>
            </LinearGradient>
        </KeyboardAvoidingView>
    );
};
