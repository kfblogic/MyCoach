// app/customer/booking/pick-location.tsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    ActivityIndicator,
    Platform,
    FlatList,
    Pressable,
} from "react-native";
import MapView, {
    Marker,
    Circle,
    Region,
    PROVIDER_GOOGLE,
} from "react-native-maps";
import * as Location from "expo-location";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { supabase } from "@lib/supabase";
import { logErrorToServer } from "@lib/errorLogger";
import HeaderActions from "my-coach/components/ui/BackChatHeader";

type Params = {
    categoryId?: string;
    category?: string;
    returnTo?: string;
};

type Suggestion = {
    placeId: string;
    text: string;
    secondaryText?: string;
};

type SearchPlace = {
    id: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude: number; longitude: number };
    primaryType?: string;
    rating?: number;
    googleMapsUri?: string;
};

type SelectedPoint = {
    latitude: number;
    longitude: number;
    address: string;
    placeId?: string | null;
};

const GOOGLE_KEY = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

function makeSessionToken() {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random()
        .toString(36)
        .slice(2)}`;
}

export default function LocationPickerScreen() {
    const params = useLocalSearchParams<Params>();
    const mapRef = useRef<MapView>(null);
    const sessionTokenRef = useRef<string>(makeSessionToken());
    const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [searching, setSearching] = useState(false);

    const [query, setQuery] = useState("");
    const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
    const [searchResults, setSearchResults] = useState<SearchPlace[]>([]);
    const [permissionDenied, setPermissionDenied] = useState(false);

    const [region, setRegion] = useState<Region>({
        latitude: -6.200000,
        longitude: 106.816666,
        latitudeDelta: 0.02,
        longitudeDelta: 0.02,
    });

    const [selected, setSelected] = useState<SelectedPoint | null>(null);

    const currentCenter = useMemo(
        () => ({
            latitude: region.latitude,
            longitude: region.longitude,
        }),
        [region.latitude, region.longitude]
    );

    const reverseGeocode = async (latitude: number, longitude: number) => {
        try {
            const result = await Location.reverseGeocodeAsync({ latitude, longitude });
            const first = result?.[0];

            if (!first) return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

            const parts = [
                first.street,
                first.district,
                first.city,
                first.region,
                first.postalCode,
                first.country,
            ].filter(Boolean);

            return parts.length
                ? parts.join(", ")
                : `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
        } catch {
            return `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
        }
    };

    const setPoint = async (
        latitude: number,
        longitude: number,
        address?: string,
        placeId?: string | null
    ) => {
        const finalAddress = address ?? (await reverseGeocode(latitude, longitude));

        setSelected({
            latitude,
            longitude,
            address: finalAddress,
            placeId: placeId ?? null,
        });

        const nextRegion: Region = {
            latitude,
            longitude,
            latitudeDelta: region.latitudeDelta,
            longitudeDelta: region.longitudeDelta,
        };

        setRegion(nextRegion);
        mapRef.current?.animateToRegion(nextRegion, 250);
    };

    useEffect(() => {
        const init = async () => {
            try {
                setLoading(true);

                const { status } = await Location.requestForegroundPermissionsAsync();
                if (status !== "granted") {
                    setPermissionDenied(true);
                    return;
                }

                const current = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Highest,
                });

                const latitude = current.coords.latitude;
                const longitude = current.coords.longitude;
                const address = await reverseGeocode(latitude, longitude);

                const initialRegion: Region = {
                    latitude,
                    longitude,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.02,
                };

                setRegion(initialRegion);
                setSelected({
                    latitude,
                    longitude,
                    address,
                    placeId: null,
                });
            } catch (e) {
                await logErrorToServer({
                    error: e,
                    tag: "location-picker:init",
                });
            } finally {
                setLoading(false);
            }
        };

        init();
    }, []);

    const fetchAutocomplete = async (text: string) => {
        if (!GOOGLE_KEY || text.trim().length < 3) {
            setSuggestions([]);
            return;
        }

        try {
            const res = await fetch("https://places.googleapis.com/v1/places:autocomplete", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "X-Goog-Api-Key": GOOGLE_KEY,
                    "X-Goog-FieldMask":
                        "suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat.secondaryText.text",
                },
                body: JSON.stringify({
                    input: text,
                    sessionToken: sessionTokenRef.current,
                    locationBias: {
                        circle: {
                            center: {
                                latitude: currentCenter.latitude,
                                longitude: currentCenter.longitude,
                            },
                            radius: 30000,
                        },
                    },
                }),
            });

            const json = await res.json();

            const items: Suggestion[] = (json?.suggestions ?? [])
                .map((s: any) => s?.placePrediction)
                .filter(Boolean)
                .map((p: any) => ({
                    placeId: String(p.placeId),
                    text: String(p.text?.text ?? ""),
                    secondaryText: p.structuredFormat?.secondaryText?.text,
                }));

            setSuggestions(items);
        } catch (e) {
            console.log("autocomplete error:", e);
            setSuggestions([]);
        }
    };

    const searchPlaces = async (text: string) => {
        const q = text.trim();
        if (!GOOGLE_KEY || q.length < 2) {
            setSearchResults([]);
            return;
        }

        try {
            setSearching(true);

            const res = await fetch(
                "https://places.googleapis.com/v1/places:searchText",
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        "X-Goog-Api-Key": GOOGLE_KEY,
                        "X-Goog-FieldMask":
                            "places.id,places.displayName,places.formattedAddress,places.location,places.primaryType,places.rating,places.userRatingCount",
                    },
                    body: JSON.stringify({
                        textQuery: q,
                        pageSize: 20,

                        // 🔥 INI YANG BIKIN MIRIP GOOGLE MAPS
                        locationBias: {
                            circle: {
                                center: currentCenter,
                                radius: 50000, // 50km
                            },
                        },

                        // 🔥 ranking terbaik dulu
                        rankPreference: "RELEVANCE",
                    }),
                }
            );

            const json = await res.json();
            const items: SearchPlace[] = json?.places ?? [];

            setSearchResults(items);

            // 🔥 AUTO FOCUS KE HASIL PERTAMA
            if (items.length > 0) {
                const first = items[0];
                if (first.location) {
                    mapRef.current?.animateToRegion(
                        {
                            latitude: first.location.latitude,
                            longitude: first.location.longitude,
                            latitudeDelta: 0.01,
                            longitudeDelta: 0.01,
                        },
                        400
                    );
                }
            }
        } catch (e) {
            console.log("search error:", e);
            setSearchResults([]);
        } finally {
            setSearching(false);
        }
    };
    const quickSearch = async (type: string) => {
        await searchPlaces(type);
    };
    const onChangeQuery = (text: string) => {
        setQuery(text);

        if (debounceRef.current) {
            clearTimeout(debounceRef.current);
        }

        debounceRef.current = setTimeout(() => {
            fetchAutocomplete(text);
        }, 300);
    };

    const selectSuggestion = async (placeId: string) => {
        if (!GOOGLE_KEY) return;

        try {
            setLoading(true);

            const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "X-Goog-Api-Key": GOOGLE_KEY,
                    "X-Goog-FieldMask": "id,displayName,formattedAddress,location",
                },
            });

            const json = await res.json();

            const lat = json?.location?.latitude;
            const lng = json?.location?.longitude;
            const address =
                json?.formattedAddress ??
                json?.displayName?.text ??
                query.trim() ??
                "Selected location";

            if (typeof lat !== "number" || typeof lng !== "number") {
                throw new Error("Koordinat lokasi tidak ditemukan.");
            }

            await setPoint(lat, lng, address, placeId);
            setSuggestions([]);
            setSearchResults([]);
            setQuery(address);
        } catch (e: any) {
            await logErrorToServer({
                error: e,
                tag: "location-picker:selectSuggestion",
            });
        } finally {
            setLoading(false);
        }
    };

    const selectSearchResult = async (place: SearchPlace) => {
        const lat = place.location?.latitude;
        const lng = place.location?.longitude;

        if (!lat || !lng) return;

        await setPoint(lat, lng, place.formattedAddress, place.id);

        // 🔥 zoom lebih dekat
        mapRef.current?.animateToRegion(
            {
                latitude: lat,
                longitude: lng,
                latitudeDelta: 0.005,
                longitudeDelta: 0.005,
            },
            400
        );
    };

    const confirmLocation = async () => {
        if (!selected) return;

        try {
            setSaving(true);

            const { data: userData, error: userErr } = await supabase.auth.getUser();
            if (userErr || !userData.user) {
                throw new Error("User belum login.");
            }

            const user = userData.user;

            const { error: upsertErr } = await supabase
                .from("customer")
                .upsert(
                    {
                        id: user.id,
                        workout_address: selected.address,
                        workout_latitude: selected.latitude,
                        workout_longitude: selected.longitude,
                        workout_place_id: selected.placeId,
                    },
                    { onConflict: "id" }
                );

            if (upsertErr) throw upsertErr;

            router.push({
                pathname: "/customer/trainer",
                params: {
                    categoryId: params.categoryId,
                    category: params.category,
                },
            });
        } catch (e: any) {
            await logErrorToServer({
                error: e,
                tag: "location-picker:confirmLocation",
            });
        } finally {
            setSaving(false);
        }
    };

    if (loading && !selected) {
        return (
            <SafeAreaView
                style={{
                    flex: 1,
                    backgroundColor: "#0D0D0D",
                    justifyContent: "center",
                    alignItems: "center",
                }}
            >
                <ActivityIndicator color="#E7CA66" />
                <Text style={{ color: "#fff", marginTop: 12 }}>Memuat peta...</Text>
            </SafeAreaView>
        );
    }

    if (permissionDenied) {
        return (
            <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D", padding: 20 }}>
                <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>
                    Izin lokasi ditolak
                </Text>
                <Text style={{ color: "#CFCFCF", marginTop: 8 }}>
                    Aktifkan izin lokasi agar aplikasi bisa memilih titik latihan secara akurat.
                </Text>
                <TouchableOpacity
                    onPress={() => Location.requestForegroundPermissionsAsync()}
                    style={{
                        marginTop: 16,
                        backgroundColor: "#E7CA66",
                        paddingVertical: 14,
                        borderRadius: 14,
                        alignItems: "center",
                    }}
                >
                    <Text style={{ color: "#000", fontWeight: "700" }}>Coba lagi</Text>
                </TouchableOpacity>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={{ flex: 1, backgroundColor: "#0D0D0D" }}>
            <HeaderActions
                backTo="/customer"
                showChatDot={true}
                onPressChat={() => router.push("/customer/message/TrainerChatList")}
            />
            <View style={{ padding: 16, gap: 24, paddingTop: 64 }}>
                <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>
                    Pilih lokasi latihan
                </Text>

                <View
                    style={{
                        backgroundColor: "#1C1B1B",
                        borderColor: "#C79B44",
                        borderWidth: 1,
                        borderRadius: 16,
                        paddingHorizontal: 14,
                        paddingVertical: 10,
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 10,
                    }}
                >
                    <Ionicons name="search" size={18} color="#E7CA66" />
                    <TextInput
                        value={query}
                        onChangeText={onChangeQuery}
                        placeholder="Cari hotel, gedung, mall, gym, alamat..."
                        placeholderTextColor="#9C8B5A"
                        style={{ color: "#fff", flex: 1 }}
                        returnKeyType="search"
                        onSubmitEditing={() => searchPlaces(query)}
                    />
                    <TouchableOpacity onPress={() => searchPlaces(query)}>
                        <Text style={{ color: "#E7CA66", fontWeight: "700" }}>Cari</Text>
                    </TouchableOpacity>
                </View>

                {!!suggestions.length && (
                    <View
                        style={{
                            backgroundColor: "#141414",
                            borderWidth: 1,
                            borderColor: "rgba(255,255,255,0.1)",
                            borderRadius: 16,
                            overflow: "hidden",
                            maxHeight: 220,
                        }}
                    >
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            {["gym", "hotel", "cafe", "mall"].map((item) => (
                                <TouchableOpacity
                                    key={item}
                                    onPress={() => quickSearch(item)}
                                    style={{
                                        backgroundColor: "#1E1E1E",
                                        paddingHorizontal: 14,
                                        paddingVertical: 8,
                                        borderRadius: 20,
                                        marginRight: 8,
                                    }}
                                >
                                    <Text style={{ color: "#fff" }}>{item}</Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    </View>
                )}

                {!!searchResults.length && (
                    <View
                        style={{
                            backgroundColor: "#141414",
                            borderWidth: 1,
                            borderColor: "rgba(255,255,255,0.1)",
                            borderRadius: 16,
                            overflow: "hidden",
                            maxHeight: 250,
                        }}
                    >
                        <View style={{ paddingHorizontal: 14, paddingVertical: 10 }}>
                            <Text style={{ color: "#E7CA66", fontWeight: "700" }}>
                                Hasil pencarian
                            </Text>
                        </View>

                        <FlatList
                            data={searchResults}
                            keyboardShouldPersistTaps="handled"
                            keyExtractor={(item) => item.id}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    onPress={() => selectSearchResult(item)}
                                    style={{
                                        paddingHorizontal: 14,
                                        paddingVertical: 12,
                                        borderTopWidth: 1,
                                        borderTopColor: "rgba(255,255,255,0.06)",
                                    }}
                                >
                                    <Text style={{ color: "#fff", fontWeight: "600" }} numberOfLines={2}>
                                        {item.displayName?.text ?? "Untitled place"}
                                    </Text>
                                    <Text style={{ color: "#A3A3A3", fontSize: 11, marginTop: 3 }} numberOfLines={2}>
                                        {item.formattedAddress ?? ""}
                                    </Text>
                                </TouchableOpacity>
                            )}
                        />
                    </View>
                )}
            </View>

            <View
                style={{
                    flex: 1,
                    borderTopLeftRadius: 28,
                    borderTopRightRadius: 28,
                    overflow: "hidden",
                }}
            >
                <MapView
                    ref={mapRef}
                    style={{ flex: 1 }}
                    provider={Platform.OS === "android" ? PROVIDER_GOOGLE : undefined}
                    initialRegion={region}
                    region={region}
                    onRegionChangeComplete={(r) => setRegion(r)}
                    onPress={async (e) => {
                        const { latitude, longitude } = e.nativeEvent.coordinate;
                        const address = await reverseGeocode(latitude, longitude);
                        await setPoint(latitude, longitude, address, null);
                    }}
                    showsUserLocation
                    showsMyLocationButton
                >
                    {selected && (
                        <>
                            <Marker
                                coordinate={{
                                    latitude: selected.latitude,
                                    longitude: selected.longitude,
                                }}
                                draggable
                                onDragEnd={async (e) => {
                                    const { latitude, longitude } = e.nativeEvent.coordinate;
                                    const address = await reverseGeocode(latitude, longitude);
                                    await setPoint(latitude, longitude, address, selected.placeId ?? null);
                                }}
                            />
                            <Circle
                                center={{
                                    latitude: selected.latitude,
                                    longitude: selected.longitude,
                                }}
                                radius={50}
                                strokeColor="rgba(231,202,102,0.8)"
                                fillColor="rgba(231,202,102,0.18)"
                            />
                        </>
                    )}
                    {searchResults.map((place) => {
                        if (!place.location) return null;

                        return (
                            <Marker
                                key={place.id}
                                coordinate={{
                                    latitude: place.location.latitude,
                                    longitude: place.location.longitude,
                                }}
                                title={place.displayName?.text}
                                description={place.formattedAddress}
                                pinColor="#E7CA66"
                            />
                        );
                    })}
                </MapView>

                <View
                    style={{
                        position: "absolute",
                        left: 16,
                        right: 16,
                        bottom: 16,
                        backgroundColor: "#111111",
                        borderRadius: 20,
                        borderWidth: 1,
                        borderColor: "rgba(255,255,255,0.08)",
                        padding: 16,
                    }}
                >
                    <Text style={{ color: "#E7CA66", fontWeight: "700", fontSize: 12 }}>
                        Titik terpilih
                    </Text>
                    <Text style={{ color: "#fff", marginTop: 6 }} numberOfLines={3}>
                        {selected?.address ?? "Belum ada titik yang dipilih"}
                    </Text>

                    {selected && (
                        <Text style={{ color: "#9CA3AF", fontSize: 11, marginTop: 4 }}>
                            {selected.latitude.toFixed(6)}, {selected.longitude.toFixed(6)}
                        </Text>
                    )}

                    <TouchableOpacity
                        onPress={confirmLocation}
                        disabled={!selected || saving}
                        style={{
                            marginTop: 12,
                            backgroundColor: "#E7CA66",
                            paddingVertical: 14,
                            borderRadius: 14,
                            alignItems: "center",
                            opacity: !selected || saving ? 0.7 : 1,
                        }}
                    >
                        {saving ? (
                            <ActivityIndicator color="#000" />
                        ) : (
                            <Text style={{ color: "#000", fontWeight: "800" }}>
                                Pakai lokasi ini
                            </Text>
                        )}
                    </TouchableOpacity>
                </View>
            </View>
        </SafeAreaView>
    );
}