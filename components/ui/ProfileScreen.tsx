//components/ui/ProfileScreen.tsx
import React, { useCallback } from "react";
import { View, Text, ScrollView, TouchableOpacity } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { Image as ExpoImage } from "expo-image";
import {
    ChevronRightIcon,
    PencilIcon,
    ChatBubbleOvalLeftEllipsisIcon,
    ArrowLeftIcon,
    UserIcon,
    HeartIcon,
    SunIcon,
    MoonIcon,
} from "react-native-heroicons/solid";
import MenuItem from "@ui/MenuItem";
import { useScreenSize } from "@hooks/useScreenSize";
import { useProfile } from "@hooks/useProfile";
import { router, useFocusEffect } from "expo-router";
import { handleLogout } from "@lib/profile";
import { Alert } from "react-native";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";

interface ProfileScreenProps {
    role: "customer" | "trainer";
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ role }) => {
    const { isTablet } = useScreenSize();
    const { loading, user, profile, refresh } = useProfile();
    const { theme, toggleTheme, colors } = useTheme();

    useFocusEffect(
        useCallback(() => {
            void refresh();
        }, [refresh])
    );

    // Data fallback
    const name = profile?.full_name || user?.user_metadata?.full_name || user?.email || " ";
    //   const email = user?.email || " ";
    const avatarBase = profile?.avatar_url || "https://i.pravatar.cc/150?img=15";
    const v = (profile as any)?.__cacheUpdatedAt ?? 0;
    const avatarUrl = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;
    const gender = profile?.gender || "-";
    const bio = profile?.bio || "Belum ada bio";

    const handleDeactivateAccount = () => {
        Alert.alert(
            "Deactivate Account",
            "Akun kamu akan dinonaktifkan dan tidak bisa digunakan untuk booking / menerima booking.\n\nKamu bisa menghubungi support jika ingin re-aktivasi.\n\nLanjutkan?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Deactivate",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { data, error } = await supabase.auth.getUser();
                            if (error || !data.user) {
                                Alert.alert("Error", "Gagal mendapatkan data user.");
                                return;
                            }

                            const userId = data.user.id;
                            const tableName = role === "customer" ? "customer" : "trainer";

                            const { error: updErr } = await supabase
                                .from(tableName)
                                .update({ is_active: false })
                                .eq("id", userId);

                            if (updErr) {
                                logErrorToServer({
                                    error: updErr,
                                    tag: "ProfileScreen:deactivate"
                                })
                                Alert.alert(
                                    "Error",
                                    "Gagal menonaktifkan akun. Coba lagi beberapa saat."
                                );
                                return;
                            }

                            Alert.alert(
                                "Account Deactivated",
                                "Akun kamu sudah dinonaktifkan. Kamu akan logout dari aplikasi.",
                                [
                                    {
                                        text: "OK",
                                        onPress: () => {
                                            // handleLogout biasa sudah ada
                                            handleLogout();
                                        },
                                    },
                                ]
                            );
                        } catch (e: any) {
                            logErrorToServer({
                                error: e,
                                tag: "ProfileScreen:deactivate(catch)"
                            })
                            Alert.alert(
                                "Error",
                                e?.message ?? "Terjadi kesalahan saat menonaktifkan akun."
                            );
                        }
                    },
                },
            ]
        );
    };


    // Text elements
    const NameText = (
        <Text
            className={`${theme === "light" ? "text-gray-900" : "text-white"} font-semibold`}
            style={{ fontSize: isTablet ? wp(1.6) : wp(4.6) }}
        >
            {loading ? " " : name}
        </Text>
    );

    return (
        <LinearGradient
            colors={colors.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1 }}
        >
            {/* HEADER */}
            <View
                className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
                style={{ paddingHorizontal: wp(6), paddingTop: hp(7), zIndex: 10 }}
            >
                <TouchableOpacity
                    activeOpacity={0.8}
                    className="rounded-full p-2.5"
                    style={{
                        backgroundColor: colors.iconSurface,
                        borderWidth: 1,
                        borderColor: colors.border,
                    }}
                    onPress={() => router.back()}
                >
                    <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
                </TouchableOpacity>
            </View>

            {/* CONTENT */}
            <View
                style={{
                    paddingHorizontal: wp(6),
                    paddingTop: hp(16),
                    paddingBottom: hp(10),
                }}
            >
                {/* PROFILE CARD */}
                <View
                    className="flex-row items-center justify-between rounded-2xl mb-8"
                    style={{
                        paddingVertical: hp(1.5),
                        paddingHorizontal: wp(4),
                        elevation: 5,
                    }}
                >
                    <View className="flex-row items-center">
                        <ExpoImage
                            source={{ uri: avatarUrl }}
                            style={{
                                width: wp(isTablet ? 7 : 16),
                                height: wp(isTablet ? 7 : 16),
                                borderRadius: 999,
                                marginRight: wp(3),
                                borderWidth: 1,
                                borderColor: "#D6B24E40",
                            }}
                            contentFit="cover"
                            cachePolicy="disk"
                            placeholder={require("@assets/avatar-placeholder.jpg")}
                            transition={150}
                        />
                        <View className="flex-col space-y-1 max-w-[70%]">
                            {NameText}

                            {/* Gender Row */}
                            <View className="flex-row items-center mt-1 space-x-2">
                                <UserIcon size={wp(4.5)} color="#D6B24E" />
                                <Text
                                    className={`${theme === "light" ? "text-gray-800" : "text-gray-300"} ml-2`}
                                    style={{ fontSize: wp(3.4) }}
                                >
                                    {gender === "male"
                                        ? "Laki-laki"
                                        : gender === "female"
                                            ? "Perempuan"
                                            : "-"}
                                </Text>
                            </View>

                            {/* Bio Row */}
                            <View className="flex-row items-start mt-2">
                                <HeartIcon size={wp(4.2)} color="#D6B24E" />
                                <Text
                                    numberOfLines={3}
                                    ellipsizeMode="tail"
                                    className={`${theme === "light" ? "text-gray-700" : "text-gray-300"} ml-2`}
                                    style={{
                                        fontSize: wp(3.2),
                                        lineHeight: wp(4.5),
                                        flexShrink: 1,
                                    }}
                                >
                                    {bio}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/profile/edit"
                                    : "/trainer/profile/edit"
                            )
                        }
                    >
                        <PencilIcon color="#d6b25e" size={isTablet ? wp(2.5) : wp(5)} />
                    </TouchableOpacity>
                </View>

                {/* MENU */}
                <Text
                    className={theme === "light" ? "text-gray-600" : "text-gray-400"}
                    style={{
                        fontSize: isTablet ? wp(1.3) : wp(3.3),
                        marginBottom: hp(1),
                    }}
                >
                    Akun
                </Text>

                <View>
                    <MenuItem
                        icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                        label="Address"
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/address"
                                    : "/trainer/address"
                            )
                        }
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />
                    <MenuItem
                        icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                        label="Privacy Policy"
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/profile/privacy"
                                    : "/trainer/profile/privacy"
                            )
                        }
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />
                    
                    {role === "customer" && (
                        <MenuItem
                            icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                            label="Dokumen Kesehatan (PAR-Q)"
                            textColor={theme === "light" ? "text-gray-900" : "text-white"}
                            onPress={() => router.push("/customer/health-document")}
                            chevron={
                                <ChevronRightIcon
                                    color="#d6b25e"
                                    size={isTablet ? wp(2.2) : wp(4)}
                                />
                            }
                        />
                    )}

                    {/* Theme Toggle MenuItem */}
                    <MenuItem
                        icon={
                            theme === "light" ? (
                                <SunIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />
                            ) : (
                                <MoonIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />
                            )
                        }
                        label={`Mode: ${theme === "light" ? "Terang" : "Gelap"}`}
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={toggleTheme}
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />

                    {role === "trainer" && (
                        <MenuItem
                            icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                            label="Specializtion"
                            textColor={theme === "light" ? "text-gray-900" : "text-white"}
                            onPress={() => router.push("/trainer/specialist")}
                            chevron={
                                <ChevronRightIcon
                                    color="#d6b25e"
                                    size={isTablet ? wp(2.2) : wp(4)}
                                />
                            }
                        />
                    )}
                    {role === "trainer" && (
                        <MenuItem
                            icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                            label="Certificate"
                            textColor={theme === "light" ? "text-gray-900" : "text-white"}
                            onPress={() => router.push("/trainer/certificate")}
                            chevron={
                                <ChevronRightIcon
                                    color="#d6b25e"
                                    size={isTablet ? wp(2.2) : wp(4)}
                                />
                            }
                        />
                    )}
                    {role === "trainer" && (
                        <MenuItem
                            icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                            label="Bank Trainer"
                            textColor={theme === "light" ? "text-gray-900" : "text-white"}
                            onPress={() => router.push("/trainer/bankconfig")}
                            chevron={
                                <ChevronRightIcon
                                    color="#d6b25e"
                                    size={isTablet ? wp(2.2) : wp(4)}
                                />
                            }
                        />
                    )}

                    <MenuItem
                        icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                        label="Verification Data"
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/profile/verify"
                                    : "/trainer/profile/verify"
                            )
                        }
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />
                    <MenuItem
                        icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                        label="FAQ"
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/FAQ"
                                    : "/trainer/FAQ"
                            )
                        }
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />
                    <MenuItem
                        icon={<ChevronRightIcon color="#d6b25e" size={0} />}
                        label="Rate This App"
                        textColor={theme === "light" ? "text-gray-900" : "text-white"}
                        onPress={() =>
                            router.push(
                                role === "customer"
                                    ? "/customer/rate-this-app"
                                    : "/trainer/rate-this-app"
                            )
                        }
                        chevron={
                            <ChevronRightIcon
                                color="#d6b25e"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                    />
                    <MenuItem
                        icon={<ChevronRightIcon color="orange" size={0} />}
                        label="Deactivate Account"
                        textColor="text-orange-400"
                        chevron={
                            <ChevronRightIcon
                                color="orange"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                        onPress={handleDeactivateAccount}
                    />
                    <MenuItem
                        icon={<ChevronRightIcon color="red" size={0} />}
                        label="Logout"
                        textColor="text-red-500"
                        chevron={
                            <ChevronRightIcon
                                color="red"
                                size={isTablet ? wp(2.2) : wp(4)}
                            />
                        }
                        onPress={handleLogout}
                    />
                </View>
            </View>
        </LinearGradient>
    );
};
