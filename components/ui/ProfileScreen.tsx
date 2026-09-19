//components/ui/ProfileScreen.tsx
import StatusTag from "@components/trainer/StatusTag";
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
    EditIcon as PencilIcon,
    ChatIcon as ChatBubbleOvalLeftEllipsisIcon,
    BackIconFigma as ArrowLeftIcon,
    UserFigmaIcon as UserIcon,
    HeartIcon,
    CopyIcon as DocumentDuplicateIcon,
    VerifiedIcon as ShieldCheckIcon,
    ClockIcon,
    LockSquareIcon as LockClosedIcon,
    LanguageIcon as GlobeAltIcon,
    StarIcon,
    MoneyInIcon as BanknotesIcon,
    BankIcon as BuildingLibraryIcon,
    LocationIcon as MapPinIcon,
    SettingsIcon as Cog6ToothIcon,
    HelpIcon as QuestionMarkCircleIcon,
    NotesIcon as DocumentTextIcon,
    ThumbUpIcon as HandThumbUpIcon,
    FlagIcon,
} from "@lib/icons";
import MenuItem from "@ui/MenuItem";
import { TAB_BAR_SPACER_HEIGHT } from "@ui/AppTabBar";
import { svgIcon } from "@lib/icons";
import { DISPLAY_SIZES, setDisplaySize, useDisplaySize } from "@lib/displayScale";
import AssesmentSvg from "@icons/assesment.svg";
import GoalsSvg from "@icons/goals.svg";
import TrainingSvg from "@icons/training.svg";
import LockSquareSvg from "@icons/lock-square.svg";
import UserFigmaSvg from "@icons/user.svg";
import BookmarkSvg from "@icons/bookmark.svg";
import NotesSvg from "@icons/notes.svg";
import HelpSvg from "@icons/help.svg";
import SessionPlanSvg from "@icons/session-plan.svg";
import ChevronRightSvg from "@icons/chevron-right.svg";
import LanguageSvg from "@icons/language.svg";
import StarOutlineSvg from "@icons/star-outline.svg";
import CrossSvg from "@icons/cross.svg";

// Menu customer memakai ikon Figma (assets/icons), bukan heroicons.
const CAssessmentIcon = svgIcon(AssesmentSvg);
const CGoalsIcon = svgIcon(GoalsSvg);
const CGymIcon = svgIcon(TrainingSvg);
const CPinIcon = svgIcon(LockSquareSvg);
const CProfileSettingIcon = svgIcon(UserFigmaSvg);
const CAddressIcon = svgIcon(BookmarkSvg);
const CTransactionIcon = svgIcon(NotesSvg);
const CHelpIcon = svgIcon(HelpSvg);
const CPolicyIcon = svgIcon(SessionPlanSvg);
const CChevronIcon = svgIcon(ChevronRightSvg);
const CLanguageIcon = svgIcon(LanguageSvg);
const CRateIcon = svgIcon(StarOutlineSvg);
const CDeactivateIcon = svgIcon(CrossSvg);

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
import { useTranslation } from "@lib/i18n/useTranslation";
import { showAppAlert } from "@components/ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { loadTrainerVideos, getVideoPublicUrl, type TrainerVideo } from "@lib/trainer/videoActions";
import { getGroupStyleByHash } from "@components/auth/categoryGroupStyle";
import {
    StarOutlineIcon,
    PointsIcon,
    BankIcon,
    LogoutIcon,
    TodoIcon,
    LockSquareIcon,
    LocationIcon,
    UserFigmaIcon,
    VerifiedIcon,
    HelpIcon,
    NotesIcon,
} from "@lib/icons";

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
    const { theme, colors } = useTheme();
    const { status: verifStatus } = useVerificationStatus({ withCertificate: role === "trainer" });
    const { t, language } = useTranslation();
    const displaySize = useDisplaySize();
    const displayLabel = DISPLAY_SIZES.find((d) => d.key === displaySize)?.label ?? "Normal";
    // ketuk = putar Kecil -> Normal -> Besar (root layout remount lewat key)
    const cycleDisplaySize = () => {
        const i = DISPLAY_SIZES.findIndex((d) => d.key === displaySize);
        void setDisplaySize(DISPLAY_SIZES[(i + 1) % DISPLAY_SIZES.length].key);
    };
    const [refreshing, setRefreshing] = useState(false);
    const [videos, setVideos] = useState<TrainerVideo[]>([]);

    // Trainer sekarang dark-only paksa (token C/F, sama pola dengan Home folder) —
    // customer tetap ikut useTheme() apa adanya, tidak disentuh.
    const effectiveTheme = role === "trainer" ? "dark" : theme;
    const cardColors = role === "trainer" ? {
        gradient: [C.bg, C.bg] as [string, string],
        text: C.textPrimary,
        subtext: C.textSecondary,
        bg: C.bg,
        accent: C.primary,
        surface: C.surface,
        surfaceAlt: C.surfaceAlt,
        surfaceMuted: C.surface,
        border: C.border,
        input: C.surface,
        placeholder: C.placeholder,
        iconSurface: C.surfaceAlt,
        shadow: "#000000",
    } : colors;

    const loadVideos = useCallback(async () => {
        if (role !== "trainer" || !user?.id) return;
        try {
            const rows = await loadTrainerVideos(user.id);
            setVideos(rows.slice(0, 2));
        } catch (e) {
            logErrorToServer({ error: e, tag: "ProfileScreen:loadVideos" });
        }
    }, [role, user?.id]);

    useFocusEffect(
        useCallback(() => {
            void refresh();
            void loadVideos();
        }, [refresh, loadVideos])
    );

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        try {
            await Promise.all([refresh(), loadVideos()]);
        } finally {
            setRefreshing(false);
        }
    }, [refresh, loadVideos]);

    const copyUserId = async () => {
        if (!user?.id) return;
        await Clipboard.setStringAsync(shortUserCode(user.id));
        showAppAlert({ type: "success", title: "Disalin", message: "User ID berhasil disalin." });
    };

    // Data fallback. `loading` dijaga di sini juga (bukan cuma NameText) supaya
    // avatar/gender tidak sempat flash ke placeholder acak/"-" sebelum profil asli
    // termuat — sebelumnya cuma nama yang dijaga, avatar & gender tidak, jadi tetap
    // kelihatan salah sesaat di setiap mount pertama.
    const name = profile?.full_name || user?.user_metadata?.full_name || user?.email || " ";
    //   const email = user?.email || " ";
    const avatarBase = profile?.avatar_url || (loading ? null : "https://i.pravatar.cc/150?img=15");
    const v = (profile as any)?.__cacheUpdatedAt ?? 0;
    const avatarUrl = avatarBase ? `${avatarBase}${avatarBase.includes("?") ? "&" : "?"}v=${v}` : null;
    const gender = profile?.gender || (loading ? "" : "-");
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
            className={`${effectiveTheme === "light" ? "text-gray-900" : "text-white"} font-semibold`}
            style={{ fontSize: isTablet ? wp(1.6) : wp(4.6) }}
        >
            {loading ? " " : name}
        </Text>
    );

    return (
        <LinearGradient
            colors={[C.bg, C.bg]}
            style={{ flex: 1 }}
        >
            {/* HEADER — trainer: Akun sekarang tab-root (sejajar CHAT/CALENDAR/BOOKINGS), judul besar tanpa tombol back */}
            {/* Customer: Profile kini juga tab-root (sejajar HOME/CHAT/BOOKINGS),
                jadi ikut pola judul besar tanpa tombol back seperti trainer. */}
            {role === "trainer" || role === "customer" ? (
                <Text
                    style={{
                        color: cardColors.text,
                        fontSize: wp(7),
                        fontWeight: "800",
                        fontFamily: role === "trainer" ? F.heading : undefined,
                        letterSpacing: role === "trainer" ? 1 : undefined,
                        paddingHorizontal: wp(6),
                        paddingTop: insets.top + hp(1.5),
                        // ponytail: jarak ke ScrollView — tanpa ini baris pertama konten
                        // terpotong tepat di bawah judul dan terbaca seperti menimpa judul
                        paddingBottom: hp(1.5),
                    }}
                >
                    {role === "customer" ? t("cProfile", "title") : t("akun", "title")}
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
                    className="flex-row items-center justify-between rounded-2xl"
                    style={{
                        paddingVertical: hp(1),
                        paddingHorizontal: wp(4),
                        // Figma: jarak kartu profil ke label section pertama rapat,
                        // bukan celah kosong sebesar 8 satuan tailwind.
                        marginBottom: hp(0.5),
                    }}
                >
                    <View className="flex-row items-center" style={{ flex: 1 }}>
                        <ExpoImage
                            source={avatarUrl ? { uri: avatarUrl } : require("@assets/avatar-placeholder.jpg")}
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
                        <View className="flex-col space-y-1" style={{ flex: 1 }}>
                            {role === "trainer" ? (
                                <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    {NameText}
                                    {verifStatus === "approved" && (
                                        <TouchableOpacity onPress={() => router.push("/trainer/profile/verify")} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                                            <VerifiedIcon size={wp(4.2)} color={C.primary} />
                                        </TouchableOpacity>
                                    )}
                                </View>
                            ) : (
                                NameText
                            )}

                            {/* Figma_Customer/Profile/Profile.png: di bawah nama hanya ada
                                "Member since <bulan tahun>" dan "User ID <kode>" + tombol salin —
                                bukan baris gender/bio seperti versi lama. */}
                            {role === "customer" && user && (
                                <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: wp(3), marginTop: hp(0.6) }}>
                                    <Text style={{ color: cardColors.subtext, fontSize: wp(3.2) }}>
                                        Member since{" "}
                                        {new Date(user.created_at).toLocaleDateString("en-GB", {
                                            month: "short",
                                            year: "numeric",
                                        })}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={copyUserId}
                                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                        style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
                                    >
                                        <Text style={{ color: cardColors.subtext, fontSize: wp(3.2) }}>
                                            User ID{" "}
                                            <Text style={{ color: C.textPrimary, fontWeight: "700" }}>
                                                {shortUserCode(user.id)}
                                            </Text>
                                        </Text>
                                        <DocumentDuplicateIcon size={wp(3.6)} color={C.primary} />
                                    </TouchableOpacity>
                                </View>
                            )}

                            {false && (
                                <>
                                    {/* Gender Row */}
                                    <View className="flex-row items-center mt-1 space-x-2">
                                        <UserIcon size={wp(4.5)} color="#D6B24E" />
                                        <Text
                                            className={`${effectiveTheme === "light" ? "text-gray-800" : "text-gray-300"} ml-2`}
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
                                            className={`${effectiveTheme === "light" ? "text-gray-700" : "text-gray-300"} ml-2`}
                                            style={{
                                                fontSize: wp(3.2),
                                                lineHeight: wp(4.5),
                                                flexShrink: 1,
                                            }}
                                        >
                                            {bio}
                                        </Text>
                                    </View>
                                </>
                            )}
                        </View>
                    </View>

                    {/* Figma "Profile.png" (trainer & customer): tidak ada tombol pencil di
                        kartu nama — edit profil dijangkau lewat menu "Profile Setting". */}
                </View>

                {role === "trainer" && user && (
                    <View style={{ marginBottom: hp(2) }}>
                        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: hp(1.5) }}>
                            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                                <Text style={{ color: cardColors.subtext, fontSize: wp(3) }}>
                                    Joined {new Date(user.created_at).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
                                </Text>
                                <TouchableOpacity onPress={copyUserId} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                                    <Text style={{ color: cardColors.subtext, fontSize: wp(3) }}>
                                        User ID <Text style={{ color: C.textPrimary, fontWeight: "700" }}>{shortUserCode(user.id)}</Text>
                                    </Text>
                                    <DocumentDuplicateIcon size={wp(3.4)} color={C.primary} />
                                </TouchableOpacity>
                            </View>
                            <TouchableOpacity
                                onPress={() => router.push("/trainer/profile-preview")}
                                style={{ backgroundColor: C.primarySurface, borderRadius: 10, paddingHorizontal: wp(4), paddingVertical: hp(1) }}
                            >
                                <Text style={{ color: C.primary, fontWeight: "700" }}>{t("akun", "seeProfile")}</Text>
                            </TouchableOpacity>
                        </View>

                        <StatusTag trainerId={user.id} showLibur={false} style={{ marginBottom: hp(1.5) }} />

                        {/* Figma "Profile.png" cuma tampilkan banner gold ini untuk trainer yang BELUM
                            verifikasi — tidak ada baris menu "Verify Account" terpisah di list bawah
                            (itu tambahan sesi sebelumnya, sudah dihapus) dan tidak ada state "sudah
                            verified" di Figma. Trainer approved cukup ditandai ceklis di sebelah nama
                            (lihat NameText di atas), bukan kartu info terpisah. */}
                        {verifStatus === "pending" ? (
                            <View
                                style={{ flexDirection: "row", alignItems: "center", backgroundColor: "#2F2821", borderWidth: 1, borderColor: "#E0974D50", borderRadius: 16, padding: wp(4), marginBottom: hp(2), gap: 10 }}
                            >
                                <ClockIcon size={22} color="#E0974D" />
                                <View style={{ flex: 1 }}>
                                    <Text style={{ color: "#E0974D", fontWeight: "700" }}>Verifikasi Sedang Diproses</Text>
                                    <Text style={{ color: cardColors.subtext, fontSize: wp(3), marginTop: 2 }}>
                                        Data verifikasi kamu sudah terkirim, menunggu persetujuan admin.
                                    </Text>
                                </View>
                            </View>
                        ) : verifStatus !== "approved" && (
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
                            <Text style={{ color: cardColors.text, fontWeight: "700" }}>{t("akun", "myVideos")}</Text>
                            <TouchableOpacity onPress={() => router.push("/trainer/videos")}>
                                <Text style={{ color: C.textPrimary, fontWeight: "600", fontSize: wp(3.2) }}>{t("akun", "manageVideos")}</Text>
                            </TouchableOpacity>
                        </View>
                        {videos.length === 0 ? (
                            <TouchableOpacity
                                onPress={() => router.push("/trainer/videos/upload")}
                                style={{ borderRadius: 16, borderWidth: 1, borderColor: C.border, borderStyle: "dashed", paddingVertical: hp(3), alignItems: "center" }}
                            >
                                <Text style={{ color: cardColors.subtext, fontSize: wp(3.2) }}>{t("akun", "noVideosYet")}</Text>
                            </TouchableOpacity>
                        ) : (
                            <View style={{ flexDirection: "row", gap: wp(3) }}>
                                {videos.map((v) => (
                                    <TouchableOpacity
                                        key={v.id}
                                        onPress={() => router.push("/trainer/videos")}
                                        style={{ flex: 1, borderRadius: 14, overflow: "hidden", backgroundColor: C.surface }}
                                    >
                                        <Image
                                            source={{ uri: v.thumbnail_path ? getVideoPublicUrl(v.thumbnail_path) : undefined }}
                                            style={{ width: "100%", height: wp(22), backgroundColor: C.surfaceAlt }}
                                        />
                                        <View style={{ padding: wp(2.5) }}>
                                            {!!v.category_name && (
                                                <Text style={{ color: getGroupStyleByHash(v.category_id || v.category_name).fg, fontSize: wp(2.8), fontWeight: "700" }} numberOfLines={1}>
                                                    {v.category_name}
                                                </Text>
                                            )}
                                            <Text style={{ color: cardColors.text, fontSize: wp(3.2), fontWeight: "600", marginTop: 2 }} numberOfLines={2}>
                                                {v.title}
                                            </Text>
                                            <Text style={{ color: cardColors.subtext, fontSize: wp(2.8), marginTop: 2 }}>
                                                {v.views} Views
                                            </Text>
                                        </View>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        )}
                    </View>
                )}

                {/* MENU */}
                <View>
                    {role === "customer" && (
                        <>
                            {/* Figma Profile.png: Activity / Personal / App */}
                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>{t("cProfile", "sectionActivity")}</CustomerSectionLabel>
                            <MenuItem
                                icon={<CAssessmentIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "healthAssessment")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/health-document")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CGoalsIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "goalsSettings")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/goals")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <MenuItem
                                icon={<CGymIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "gymHub")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/gym")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>{t("cProfile", "sectionPersonal")}</CustomerSectionLabel>
                            <MenuItem
                                icon={<CPinIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "changePin")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/pin?mode=change")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CProfileSettingIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "profileSetting")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/profile/edit")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CAddressIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "savedAddress")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/address?manage=1")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CTransactionIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "transactionHistory")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/transactions")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            {/* Verifikasi data DIHAPUS untuk customer: booking tidak lagi
                                mensyaratkan verifikasi identitas (keputusan produk). Layar
                                app/customer/profile/verify/* ikut dihapus. */}

                            <CustomerSectionLabel theme={theme} isTablet={isTablet}>{t("cProfile", "sectionApp")}</CustomerSectionLabel>
                            <MenuItem
                                icon={<CHelpIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "helpSupport")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/FAQ")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CPolicyIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "privacyPolicy")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/privacy-policy")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CLanguageIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`${t("akun", "language")}: ${language === "en" ? "English" : "Bahasa Indonesia"}`}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/language")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<Cog6ToothIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`Ukuran Tampilan: ${displayLabel}`}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={cycleDisplaySize}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<CRateIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("cProfile", "rateApp")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/customer/rate-this-app")}
                                chevron={<CChevronIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                        </>
                    )}

                    {role === "trainer" && (
                        <>
                            <Text className={effectiveTheme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginBottom: hp(1) }}>{t("akun", "sectionService")}</Text>
                            <MenuItem
                                icon={<TodoIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "serviceSetting")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/specializations")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<StarOutlineIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "myRatings")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/ratings")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <Text className={effectiveTheme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginTop: hp(1.5), marginBottom: hp(1) }}>{t("akun", "sectionPersonal")}</Text>
                            <MenuItem
                                icon={<PointsIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "earnings")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/withdraw")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<BankIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "savedBankAccount")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/bankconfig")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<LockSquareIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "changePin")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/profile/privacy/pin")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<LocationIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "address")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/address")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<UserFigmaIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "profileSetting")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/profile/edit")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />

                            <Text className={effectiveTheme === "light" ? "text-gray-600" : "text-gray-400"} style={{ fontSize: isTablet ? wp(1.3) : wp(3.3), marginTop: hp(1.5), marginBottom: hp(1) }}>{t("akun", "sectionApp")}</Text>
                            <MenuItem
                                icon={<HelpIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "helpSupport")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/FAQ")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<NotesIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "privacyPolicy")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/privacy-policy")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<GlobeAltIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`${t("akun", "language")}: ${language === "en" ? "English" : "Bahasa Indonesia"}`}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/language")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<Cog6ToothIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={`Ukuran Tampilan: ${displayLabel}`}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={cycleDisplaySize}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                            <MenuItem
                                icon={<HandThumbUpIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4.5)} />}
                                label={t("akun", "rateApp")}
                                textColor={effectiveTheme === "light" ? "text-gray-900" : "text-white"}
                                onPress={() => router.push("/trainer/rate-this-app")}
                                chevron={<ChevronRightIcon color="#ffff" size={isTablet ? wp(2.2) : wp(4)} />}
                            />
                        </>
                    )}

                    <MenuItem
                        icon={<CDeactivateIcon color="orange" size={isTablet ? wp(2.2) : wp(4.5)} />}
                        label={t("akun", "deactivateAccount")}
                        textColor="text-orange-400"
                        chevron={<CChevronIcon color="orange" size={isTablet ? wp(2.2) : wp(4)} />}
                        onPress={handleDeactivateAccount}
                    />
                    {/* Figma Profile.png: Logout punya ikon keluar sama seperti baris menu lain. */}
                    <MenuItem
                        icon={<LogoutIcon color={role === "trainer" ? cardColors.text : "#ffff"} size={isTablet ? wp(2.2) : wp(4.5)} />}
                        label={t("akun", "logout")}
                        textColor={role === "trainer" ? "text-white" : "text-red-500"}
                        chevron={
                            role === "trainer" ? (
                                <ChevronRightIcon color={cardColors.subtext} size={isTablet ? wp(2.2) : wp(4)} />
                            ) : (
                                <CChevronIcon color="red" size={isTablet ? wp(2.2) : wp(4)} />
                            )
                        }
                        onPress={handleLogout}
                    />
                </View>
            </ScrollView>
        </LinearGradient>
    );
};
