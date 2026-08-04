// components/forms/EditProfileForm.tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Image,
  ScrollView,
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
import * as ImageManipulator from "expo-image-manipulator";
import { useProfile } from "@hooks/useProfile";
import { uploadAvatar, updateProfile } from "@lib/profile";
import { setCachedProfile } from "@lib/profile-cache";
import { validateFaceCapture } from "@lib/verify/faceScanValidation";
import { showAppAlert } from "@components/ui/AppAlert";
import HeaderActions, { useHeaderContentTop } from "../ui/BackChatHeader";
import AddressHierarchyPicker, {
  AddressParts,
} from "@components/address-hierarchy-picker";

const DEFAULT_AVATAR = "https://i.pravatar.cc/300?img=15";

interface Props {
  role: "customer" | "trainer";
}

const DEFAULT_ADDRESS: AddressParts = {
  country: "Indonesia",
  provinceId: "",
  provinceName: "",
  cityId: "",
  cityName: "",
  districtId: "",
  districtName: "",
  villageId: "",
  villageName: "",
  postalCode: "",
  addressDetail: "",
  formattedAddress: "",
};

const InputField = ({ label, value, onChangeText, placeholder, locked = false, keyboardType = "default", multiline = false, note }: any) => (
  <View className="mb-4">
    <Text className="text-[#c6a15b] font-semibold mb-2" style={{ fontSize: wp(4) }}>
      {label}
    </Text>
    <View className="relative">
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#777"
        editable={!locked}
        multiline={multiline}
        keyboardType={keyboardType}
        className="text-white rounded-2xl px-5 py-4 bg-[#161616] border"
        style={{
          fontSize: wp(3.8),
          borderColor: locked ? "#C79B4460" : "#2a2a2a",
          opacity: locked ? 0.85 : 1,
          minHeight: multiline ? 100 : undefined,
          textAlignVertical: multiline ? "top" : "center",
        }}
      />
      {locked && (
        <View
          style={{
            position: "absolute",
            right: 16,
            top: "50%",
            transform: [{ translateY: -10 }],
            opacity: 0.7,
          }}
        >
          <Text style={{ color: "#C79B44", fontSize: wp(4) }}>🔒</Text>
        </View>
      )}
    </View>
    {note && (
      <Text className="text-white/50 mt-1" style={{ fontSize: wp(3) }}>
        {note}
      </Text>
    )}
  </View>
);

export const EditProfileForm: React.FC<Props> = ({ role }) => {
  const { loading, user, profile } = useProfile();
  const headerTop = useHeaderContentTop();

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

  const [addressParts, setAddressParts] =
    useState<AddressParts>(DEFAULT_ADDRESS);
  const [addressEditing, setAddressEditing] = useState(false);

  const btn = useFadeSlide(120, 22, 420);

  useEffect(() => {
    if (!loading) {
      const p = profile as any;
      const u = user as any;

      setName(p?.full_name ?? u?.user_metadata?.full_name ?? "");
      setEmail(u?.email ?? "");
      setPhone(p?.phone ?? u?.user_metadata?.phone ?? "");
      setBio(p?.bio ?? "");
      setGender(p?.gender ?? null);

      setWeight(p?.weight?.toString?.() ?? "");
      setHeight(p?.height?.toString?.() ?? "");

      setAvatarUrl(p?.avatar_url || DEFAULT_AVATAR);

      const nextAddress: AddressParts = {
        country: p?.country ?? "Indonesia",
        provinceId: "",
        provinceName: p?.province ?? "",
        cityId: "",
        cityName: p?.city ?? "",
        districtId: "",
        districtName: p?.district ?? "",
        villageId: "",
        villageName: p?.village ?? "",
        postalCode: p?.postal_code ?? "",
        addressDetail: p?.address_detail ?? "",
        formattedAddress: p?.address ?? "",
      };

      setAddressParts(nextAddress);

      const hasAddress =
        Boolean(nextAddress.formattedAddress) ||
        Boolean(nextAddress.addressDetail) ||
        Boolean(nextAddress.provinceName) ||
        Boolean(nextAddress.cityName) ||
        Boolean(nextAddress.districtName) ||
        Boolean(nextAddress.villageName) ||
        Boolean(nextAddress.postalCode);

      setAddressEditing(!hasAddress);
    }
  }, [loading, profile, user]);

  const pickImageFrom = async (source: "camera" | "library") => {
    const perm = source === "camera"
      ? await ImagePicker.requestCameraPermissionsAsync()
      : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (perm.status !== "granted") {
      showAppAlert({
        type: "warning",
        title: "Permission Required",
        message: source === "camera" ? "Please allow camera access." : "Please allow gallery access.",
      });
      return;
    }

    const pickOpts = { allowsEditing: true, aspect: [1, 1] as [number, number], quality: 0.85 };
    const result = source === "camera"
      ? await ImagePicker.launchCameraAsync(pickOpts)
      : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], ...pickOpts });

    if (!result.canceled && result.assets?.[0]?.uri) {
      const originalUri = result.assets[0].uri;
      let finalUri = originalUri;
      try {
        const manipResult = await ImageManipulator.manipulateAsync(
          originalUri,
          [{ resize: { width: 800 } }], // Resize gambar ke lebar max 800px
          { compress: 0.8, format: ImageManipulator.SaveFormat.JPEG }
        );
        finalUri = manipResult.uri;
      } catch (error) {
        console.error("Error manipulating image:", error);
      }

      const check = await validateFaceCapture(finalUri);
      if (!check.ok) {
        showAppAlert({
          type: "warning",
          title: "Foto Profil Belum Sesuai",
          message: check.reasons.map((r) => `•  ${r}`).join("\n\n"),
          actions: [{ label: "Coba Lagi" }],
        });
        return;
      }

      setLocalAvatarUri(finalUri);
    }
  };

  const pickImage = () => {
    showAppAlert({
      type: "info",
      title: "Ubah Foto Profil",
      actions: [
        { label: "Ambil Foto", onPress: () => pickImageFrom("camera") },
        { label: "Pilih dari Galeri", onPress: () => pickImageFrom("library") },
        { label: "Batal", style: "cancel" },
      ],
    });
  };

  const buildFullAddress = (a: AddressParts) => {
    return [
      a.addressDetail,
      a.villageName,
      a.districtName,
      a.cityName,
      a.provinceName,
      a.country ?? "Indonesia",
      a.postalCode ? `Kode Pos ${a.postalCode}` : "",
    ]
      .filter(Boolean)
      .join(", ");
  };

  const addressDisplay = useMemo(() => {
    return (
      addressParts.formattedAddress ||
      buildFullAddress(addressParts) ||
      "Alamat belum diisi"
    );
  }, [addressParts]);

  const handleSave = async () => {
    try {
      if (!user?.id) {
        showAppAlert({ type: "error", title: "Error", message: "User not found." });
        return;
      }

      setSaving(true);

      let finalAvatarUrl = avatarUrl;

      if (localAvatarUri) {
        const uploadedUrl = await uploadAvatar(user.id, localAvatarUri, {
          useSignedUrl: false,
        });

        const v = Date.now();
        finalAvatarUrl = `${uploadedUrl}${
          uploadedUrl.includes("?") ? "&" : "?"
        }v=${v}`;
      }

      const fullAddress = buildFullAddress(addressParts);

      const updateData: any = {
        full_name: name || null,
        phone: phone || null,
        bio: bio || null,
        gender: gender || null,
        weight: weight ? Number(weight) : null,
        height: height ? Number(height) : null,
        avatar_url: finalAvatarUrl || null,

        country: addressParts.country || null,
        province: addressParts.provinceName || null,
        city: addressParts.cityName || null,
        district: addressParts.districtName || null,
        village: addressParts.villageName || null,
        postal_code: addressParts.postalCode || null,
        address_detail: addressParts.addressDetail || null,
        address: fullAddress || null,
      };

      await updateProfile(user.id, updateData);

      await setCachedProfile({
        id: user.id,
        full_name: name || null,
        phone: phone || null,
        address: fullAddress || null,
        country: addressParts.country || null,
        province: addressParts.provinceName || null,
        city: addressParts.cityName || null,
        district: addressParts.districtName || null,
        village: addressParts.villageName || null,
        postal_code: addressParts.postalCode || null,
        address_detail: addressParts.addressDetail || null,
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

      showAppAlert({ type: "success", title: "Success", message: "Profile updated successfully." });
      router.replace(role === "trainer" ? "/trainer/profile" : "/customer/profile");
    } catch (e: any) {
      showAppAlert({ type: "error", title: "Failed", message: e?.message ?? "Could not save profile." });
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
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <LinearGradient
        colors={["#000000", "#1C1B1B", "#0D0D0D"]}
        style={{ flex: 1 }}
      >
        <HeaderActions
          backTo={role === "trainer" ? "/trainer" : "/customer/profile"}
          showChatDot={true}
          onPressChat={() => {
            role === "customer"
              ? router.push("/trainer/message/TrainerChatList")
              : router.push("/customer/message/CustomerChatList");
          }}
        />

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            paddingHorizontal: wp(7),
            paddingTop: headerTop,
            paddingBottom: hp(10),
          }}
        >
          <Text
            className="text-[#d6b25e] font-extrabold text-center mb-6 tracking-widest"
            style={{ fontSize: wp(6) }}
          >
            {role === "trainer" ? "Trainer Profile" : "Customer Profile"}
          </Text>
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

          <View className="space-y-8 mb-5">
            <InputField
              label="Full Name"
              value={name}
              onChangeText={setName}
              placeholder="Enter your full name"
            />
            <InputField
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="Enter your email"
              locked={true}
              note="Email digunakan sebagai identitas akun dan tidak dapat diubah."
            />
            <InputField
              label="Phone Number"
              value={phone}
              onChangeText={setPhone}
              placeholder="Enter your phone number"
              keyboardType="phone-pad"
            />

            <View className="mt-6">
              <Text
                className="text-[#c6a15b] font-semibold mb-3"
                style={{ fontSize: wp(4) }}
              >
                Body Information
              </Text>

              <View className="flex-row justify-between">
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
                      className={`flex-1 mx-2 py-3 rounded-2xl items-center justify-center border ${
                        isSelected
                          ? "border-[#E7CA66] bg-[#E7CA6620]"
                          : "border-[#3a3a3a] bg-[#161616]"
                      }`}
                    >
                      <Icon
                        size={wp(7)}
                        color={isSelected ? "#E7CA66" : "#888"}
                      />
                      <Text
                        className={`mt-2 ${
                          isSelected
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

            <View className="mt-6">
              <Text
                className="text-[#c6a15b] font-semibold mb-3"
                style={{ fontSize: wp(4) }}
              >
                Address
              </Text>

              {!addressEditing ? (
                <View
                  style={{
                    backgroundColor: "#161616",
                    borderWidth: 1,
                    borderColor: "#2a2a2a",
                    borderRadius: 20,
                    padding: wp(4),
                  }}
                >
                  <Text
                    style={{
                      color: "#fff",
                      fontSize: wp(3.8),
                      lineHeight: wp(5.2),
                    }}
                  >
                    {addressDisplay}
                  </Text>

                  <TouchableOpacity
                    activeOpacity={0.88}
                    onPress={() => setAddressEditing(true)}
                    style={{
                      marginTop: 14,
                      alignSelf: "flex-start",
                      backgroundColor: "#C79B4418",
                      borderWidth: 1,
                      borderColor: "#C79B4444",
                      borderRadius: 999,
                      paddingHorizontal: 14,
                      paddingVertical: 10,
                    }}
                  >
                    <Text
                      style={{
                        color: "#E7CA66",
                        fontSize: wp(3.4),
                        fontWeight: "700",
                      }}
                    >
                      Ubah Alamat
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View
                  style={{
                    backgroundColor: "#161616",
                    borderWidth: 1,
                    borderColor: "#2a2a2a",
                    borderRadius: 20,
                    padding: wp(4),
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: 12,
                    }}
                  >
                    <Text
                      style={{
                        color: "#fff",
                        fontSize: wp(3.8),
                        fontWeight: "700",
                      }}
                    >
                      Pilih / Ubah Alamat
                    </Text>

                    <TouchableOpacity
                      onPress={() => setAddressEditing(false)}
                      activeOpacity={0.85}
                      style={{
                        backgroundColor: "#C79B4418",
                        borderWidth: 1,
                        borderColor: "#C79B4444",
                        borderRadius: 999,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                      }}
                    >
                      <Text
                        style={{
                          color: "#E7CA66",
                          fontSize: wp(3.2),
                          fontWeight: "700",
                        }}
                      >
                        Selesai
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <AddressHierarchyPicker
                    value={addressParts}
                    onChange={setAddressParts}
                  />
                </View>
              )}
            </View>

            <View className="mt-6">
              <InputField
                label="Bio"
                value={bio}
                onChangeText={setBio}
                placeholder="Tell something about yourself..."
                multiline={true}
              />
            </View>
          </View>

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