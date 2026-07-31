//components/ui/ProfileScreen.tsx
import React, { useCallback, useEffect, useState } from "react";
import { View, Text, ScrollView, TouchableOpacity, Image, RefreshControl } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { Image as ExpoImage } from "expo-image";
import * as Clipboard from "expo-clipboard";
import {
    ChevronRightIcon,
    PencilIcon,
    ChatBubbleOvalLeftEllipsisIcon,
    ArrowLeftIcon,
    UserIcon,
    HeartIcon,
    SunIcon,
    MoonIcon,
    DocumentDuplicateIcon,
    ShieldCheckIcon,
    PlayIcon,
    LockClosedIcon,
    GlobeAltIcon,
    ClipboardDocumentListIcon,
    StarIcon,
    BanknotesIcon,
    BuildingLibraryIcon,
    MapPinIcon,
    Cog6ToothIcon,
    QuestionMarkCircleIcon,
    DocumentTextIcon,
    HandThumbUpIcon,
    FlagIcon,
} from "react-native-heroicons/solid";
import MenuItem from "@ui/MenuItem";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";

/** Label section menu customer (Figma Profile.png: Activity / Personal / App). */
function CustomerSectionLabel({
    children,
    theme,
    isTablet,
}: {
    children: React.ReactNode;
    theme: string;
    isTablet: boolean;
}) {
    return (
        <Text
            className={theme === "light" ? "text-gray-600" : "text-gray-400"}
            style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginTop: hp(2), marginBottom: hp(1) }}
        >
            {children}
        </Text>
    );
}
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useScreenSize } from "@hooks/useScreenSize";
import { useProfile } from "@hooks/useProfile";
import { router, useFocusEffect } from "expo-router";
import { handleLogout } from "@lib/profile";
import { supabase } from "@lib/supabase";
import { useTheme } from "@hooks/useTheme";
import { useVerificationStatus } from "@hooks/useVerificationStatus";
import LocalVideoDemoModal from "@components/trainer/LocalVideoDemoModal";
import { useTranslation } from "@lib/i18n/useTranslation";
import { showAppAlert } from "@components/ui/AppAlert";

function shortUserCode(userId: string) {
    let hash = 0;
    for (let i = 0; i < userId.length; i++) {
        hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
    }
    return String(1000000 + (hash % 9000000));
}

interface ProfileScreenProps {
    role: "customer" | "trainer";
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({ role }) => {
    const { isTablet } = useScreenSize();
    const insets = useSafeAreaInsets();
    const { loading, user, profile, refresh } = useProfile();
    const { theme, toggleTheme, colors } = useTheme();
    const { status: verifStatus } = useVerificationStatus({ withCertificate: role === "trainer" });
    const { t, language, setLanguage } = useTranslation();
    const [refreshing, setRefreshing] = useState(false);
    const [videoDemoVisible, setVideoDemoVisible] = useState(false);

    useFocusEffect(
        useCallback(() => {
            void refresh();
        }, [refresh])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await refresh();
        } finally {
            setRefreshing(false);
        }
    }, [refresh]);

    const copyUserId = async () => {
        if (!user?.id) return;
        await Clipboard.setStringAsync(shortUserCode(user.id));
        showAppAlert({ type: "success", title: "Disalin", message: "User ID berhasil disalin." });
    };

    // Data fallback
    const name = profile?.full_name || user?.user_metadata?.full_name || user?.email || " ";
    //   const email = user?.email || " ";
    const avatarBase = profile?.avatar_url || "https://i.pravatar.cc/150?img=15";
    const v = (profile as any)?.__cacheUpdatedAt ?? 0;
    const avatarUrl = `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}`;
    const gender = profile?.gender || "-";
    const bio = profile?.bio || "Belum ada bio";

    const handleDeactivateAccount = () => {
        showAppAlert({
            type: "warning",
            title: "Deactivate Account",
            message: "Akun kamu akan dinonaktifkan dan tidak bisa digunakan untuk booking / menerima booking.\n\nKamu bisa menghubungi support jika ingin re-aktivasi.\n\nLanjutkan?",
            actions: [
                { label: "Cancel", style: "cancel" },
                {
                    label: "Deactivate",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            const { data, error } = await supabase.auth.getUser();
                            if (error || !data.user) {
                                showAppAlert({ type: "error", title: "Error", message: "Gagal mendapatkan data user." });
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
                                showAppAlert({
                                    type: "error",
                                    title: "Error",
                                    message: "Gagal menonaktifkan akun. Coba lagi beberapa saat.",
                                });
                                return;
                            }

                            showAppAlert({
                                type: "success",
                                title: "Account Deactivated",
                                message: "Akun kamu sudah dinonaktifkan. Kamu akan logout dari aplikasi.",
                                actions: [
                                    {
                                        label: "OK",
                                        onPress: () => {
                                            // handleLogout biasa sudah ada
                                            handleLogout();
                                        },
                                    },
                                ],
                            });
                        } catch (e: any) {
                            logErrorToServer({
                                error: e,
                                tag: "ProfileScreen:deactivate(catch)"
                            })
                            showAppAlert({
                                type: "error",
                                title: "Error",
                                message: e?.message ?? "Terjadi kesalahan saat menonaktifkan akun.",
                            });
                        }
                    },
                },
            ],
        });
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
            {/* HEADER — trainer: Akun sekarang tab-root (sejajar CHAT/CALENDAR/BOOKINGS), judul besar tanpa tombol back */}
            {/* Customer: Profile kini juga tab-root (sejajar HOME/CHAT/BOOKINGS),
                jadi ikut pola judul besar tanpa tombol back seperti trainer. */}
            {role === "trainer" || role === "customer" ? (
                <Text
                    style={{
                        color: colors.text,
                        fontSize: wp(7),
                        fontWeight: "800",
                        paddingHorizontal: wp(6),
                        paddingTop: insets.top + hp(1.5),
                        // ponytail: jarak ke ScrollView — tanpa ini baris pertama konten
                        // terpotong tepat di bawah judul dan terbaca seperti menimpa judul
                        paddingBottom: hp(1.5),
                    }}
                >
                    {role === "customer" ? "PROFILE" : t("akun", "title")}
                </Text>
            ) : (
                <View
                    pointerEvents="box-none"
                    className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
                    style={{ paddingHorizontal: wp(6), paddingTop: insets.top + hp(1), zIndex: 10 }}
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
            )}

            {/* CONTENT */}
            <ScrollView
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#E7CA66" colors={["#E7CA66"]} />
                }
                contentContainerStyle={{
                    paddingHorizontal: wp(6),
                    // Keduanya kini tab-root dengan judul di alur normal, jadi tidak
                    // ada lagi header absolute yang perlu di-clear. hp(16) untuk
                    // customer adalah sisa pola lama dan menyisakan celah kosong
                    // sebesar 16% tinggi layar antara judul dan avatar.
                    paddingTop: hp(2),
                    // Tab bar menutupi baris terakhir kalau ruang bawahnya kurang.
                    paddingBottom: TAB_BAR_SPACER_HEIGHT,
                }}
            >
                {/* PROFILE CARD */}
                <View
                    className="flex-row items-center justify-between rounded-2xl mb-8"
                    style={{
                        paddingVertical: hp(1.5),
                        paddingHorizontal: wp(4),
                        // elevation: 5,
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
                                // borderColor: "#D6B24E40",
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

                {role === "trainer" && user && (
                    <View style={{ marginBottom: hp(2) }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(1.5) }}>
                            <View>
                                <Text style={{ color: colors.subtext, fontSize: wp(3) }}>
                                    Joined {new Date(user.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                                </Text>
                                <TouchableOpacity onPress={copyUserId} style={{ flexDirection: "row", alignItems: "center", gap: 6, marginTop: 2 }}>
                                    <Text style={{ color: colors.subtext, fontSize: wp(3) }}>User ID {shortUserCode(user.id)}</Text>
                                    <DocumentDuplicateIcon size={wp(3.4)} color="#d6b25e" />
                                </TouchableOpacity>
                            </View>
                            <TouchableOpacity
                                onPress={() => router.push("/trainer/profile-preview")}
                                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: wp(4), paddingVertical: hp(1) }}
                            >
                                <Text style={{ color: "#d6b25e", fontWeight: "700" }}>{t("akun", "seeProfile")}</Text>
                            </TouchableOpacity>
                        </View>

                        {verifStatus === "approved" ? (
                            <TouchableOpacity
                                onPress={() => router.push("/trainer/profile/verify")}
                                style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#1D2D22", borderWidth: 1, borderColor: "#2AC65950", borderRadius: 16, padding: wp(4), marginBottom: hp(2), gap: 10 }}
                            >
                                <ShieldCheckIcon size={22} color="#2AC659" />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: "#2AC659", fontWeight: "700" }}>{t("home", "verifiedTitle")}</Text>
                                    <Text style={{ color: colors.subtext, fontSize: wp(3), marginTop: 2 }}>
                                        {t("home", "verifiedDesc")}
                                    </Text>
                                </View>
                                <ChevronRightIcon size={16} color="#2AC659" />
                            </TouchableOpacity>
                        ) : (
                            <TouchableOpacity
                                onPress={() => router.push("/trainer/profile/verify")}
                                style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#EFD36A", borderRadius: 16, padding: wp(4), marginBottom: hp(2), gap: 10 }}
                            >
                                <ShieldCheckIcon size={22} color="#1C1C1C" />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: "#1C1C1C", fontWeight: "700" }}>Verify your ID</Text>
                                    <Text style={{ color: "#1C1C1C", fontSize: wp(3), marginTop: 2 }}>
                                        Verify your identity to ensure a safe and trusted experience for everyone on the platform
                                    </Text>
                                </View>
                                <ChevronRightIcon size={16} color="#1C1C1C" />
                            </TouchableOpacity>
                        )}

                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(1) }}>
                            <Text style={{ color: colors.text, fontWeight: "700" }}>{t("akun", "myVideos")}</Text>
                            <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
                                <Text style={{ color: "#d6b25e", fontSize: wp(2.6), fontWeight: "700" }}>{t("akun", "comingSoon")}</Text>
                            </View>
                        </View>
                        {/* Spoiler teaser: grid thumbnail abstrak (gradient, bukan foto asli) di-scrim gelap +
                            lock icon, kesan "konten ada tapi terkunci" — bukan kotak kosong FilmIcon polos. */}
                        <TouchableOpacity
                            activeOpacity={0.85}
                            onPress={() => setVideoDemoVisible(true)}
                            style={{ borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: colors.border }}
                        >
                            <View style={{ flexDirection: "row", gap: 4 }}>
                                {[
                                    ["#3a2f0f", "#1c1808"],
                                    ["#2a1f0a", "#12100a"],
                                    ["#332a12", "#161208"],
                                ].map((colorsPair, i) => (
                                    <LinearGradient
                                        key={i}
                                        colors={colorsPair as [string, string]}
                                        style={{ flex: 1, height: wp(22), alignItems: "center", justifyContent: "center" }}
                                    >
                                        <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(255,255,255,0.12)", alignItems: "center", justifyContent: "center" }}>
                                            <PlayIcon size={14} color="rgba(255,255,255,0.55)" />
                                        </View>
                                    </LinearGradient>
                                ))}
                            </View>
                            <View
                                style={{
                                    position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
                                    backgroundColor: "rgba(10,10,10,0.74)",
                                    alignItems: "center", justifyContent: "center",
                                }}
                            >
                                <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: "rgba(231,202,102,0.18)", alignItems: "center", justifyContent: "center", marginBottom: 8 }}>
                                    <LockClosedIcon size={20} color="#E7CA66" />
                                </View>
                                <Text style={{ color: "#fff", fontWeight: "800", fontSize: wp(3.6) }}>{t("akun", "comingSoon")}</Text>
                                <Text style={{ color: "rgba(255,255,255,0.65)", fontSize: wp(2.8), marginTop: 2, textAlign: "center", paddingHorizontal: wp(6) }}>
                                    {t("akun", "tapPreview")}
                                </Text>
                            </View>
                        </TouchableOpacity>
                    </View>
                )}

                {/* MENU */}
                <View>
                    {role === "customer" && (
                        <>
                            {/* Figma Profile.png: Activity / Personal / App */}
                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>Activity</CustomerSectionLabel>
                            <MenuItem
                                icon={<HeartIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Health Assesment"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/health-document")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<FlagIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Goals Settings"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/health-document")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <MenuItem
                                icon={<BuildingLibraryIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Gym Hub"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/gym")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>Personal</CustomerSectionLabel>
                            <MenuItem
                                icon={<LockClosedIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Change PIN"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/pin?mode=change")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<Cog6ToothIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Profile Setting"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/profile/edit")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<MapPinIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Saved Address"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/address")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<BanknotesIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Transaction History"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/transactions")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<ShieldCheckIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Verification Data"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/profile/verify")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>App</CustomerSectionLabel>
                            <MenuItem
                                icon={<QuestionMarkCircleIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Help & Support"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/FAQ")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<DocumentTextIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Privacy Policy"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/privacy-policy")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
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
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<HandThumbUpIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label="Rate This App"
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/rate-this-app")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                        </>
                    )}

                    {role === "trainer" && (
                        <>
                            <Text className={theme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginBottom: hp(1) }}>{t("akun", "sectionService")}</Text>
                            <MenuItem
                                icon={<ClipboardDocumentListIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "serviceSetting")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/specializations")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<StarIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "myRatings")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/ratings")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <Text className={theme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginTop: hp(1.5), marginBottom: hp(1) }}>{t("akun", "sectionPersonal")}</Text>
                            <MenuItem
                                icon={<BanknotesIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "earnings")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/withdraw")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<BuildingLibraryIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "savedBankAccount")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/bankconfig")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<LockClosedIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "changePin")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/profile/privacy/pin")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<MapPinIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "address")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/address")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<Cog6ToothIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "profileSetting")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/profile/edit")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<ShieldCheckIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`${t("akun", "verifyAccount")}${verifStatus === "approved" ? ` (${t("akun", "verified")})` : verifStatus === "pending" ? ` (${t("akun", "pending")})` : verifStatus === "rejected" ? ` (${t("akun", "rejected")})` : ""}`}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/profile/verify")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <Text className={theme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginTop: hp(1.5), marginBottom: hp(1) }}>{t("akun", "sectionApp")}</Text>
                            <MenuItem
                                icon={<QuestionMarkCircleIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "helpSupport")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/FAQ")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<DocumentTextIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "privacyPolicy")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/privacy-policy")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<GlobeAltIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`${t("akun", "language")}: ${language === "en" ? "English" : "Indonesia"}`}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => setLanguage(language === "en" ? "id" : "en")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={
                                    theme === "light" ? (
                                        <SunIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />
                                    ) : (
                                        <MoonIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />
                                    )
                                }
                                label={`${theme === "light" ? t("akun", "lightMode") : t("akun", "darkMode")}`}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={toggleTheme}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<HandThumbUpIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "rateApp")}
                                textColor={theme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/rate-this-app")}
                                chevron={<ChevronRightIcon color="#d6b25e" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                        </>
                    )}

                    <MenuItem
                        icon={<ChevronRightIcon color="orange" size={0} />}
                        label={t("akun", "deactivateAccount")}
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
                        label={t("akun", "logout")}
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
            </ScrollView>

            {role === "trainer" && (
                <LocalVideoDemoModal visible={videoDemoVisible} onClose={() => setVideoDemoVisible(false)} />
            )}
        </LinearGradient>
    );
};
