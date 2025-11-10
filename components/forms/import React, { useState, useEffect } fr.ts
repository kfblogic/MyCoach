import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import {
  ChevronDownIcon,
  MapPinIcon,
  CheckIcon,
} from "react-native-heroicons/outline";

// ✅ Definisikan tipe aman untuk worldData
interface WorldData {
  [country: string]: {
    [province: string]: string[];
  };
}

interface AddressFormProps {
  mode?: "create" | "update";
  initialData?: {
    name?: string;
    phone?: string;
    country?: string;
    province?: string;
    city?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  };
  onSubmit: (data: any) => void;
  onCancel?: () => void;
}

const AddressForm: React.FC<AddressFormProps> = ({
  mode = "create",
  initialData = {},
  onSubmit,
  onCancel,
}) => {
  const [name, setName] = useState(initialData.name || "");
  const [phone, setPhone] = useState(initialData.phone || "");
  const [country, setCountry] = useState(initialData.country || "");
  const [province, setProvince] = useState(initialData.province || "");
  const [city, setCity] = useState(initialData.city || "");
  const [address, setAddress] = useState(initialData.address || "");
  const [region, setRegion] = useState({
    latitude: initialData.latitude || -6.1753924,
    longitude: initialData.longitude || 106.8271528,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });

  const [countries, setCountries] = useState<string[]>([]);
  const [provinces, setProvinces] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);

  // ✅ Tambahkan tipe WorldData di sini
  const worldData: WorldData = {
    Indonesia: {
      "Jawa Barat": ["Bandung", "Bogor", "Depok"],
      "DKI Jakarta": ["Jakarta Selatan", "Jakarta Barat", "Jakarta Timur"],
    },
    Malaysia: {
      Selangor: ["Shah Alam", "Petaling Jaya"],
      "Kuala Lumpur": ["Bukit Bintang", "Cheras"],
    },
  };

  useEffect(() => {
    setCountries(Object.keys(worldData));
  }, []);

  useEffect(() => {
    if (country && worldData[country]) {
      setProvinces(Object.keys(worldData[country]));
      setProvince("");
      setCity("");
      setCities([]);
    }
  }, [country]);

  useEffect(() => {
    if (country && province && worldData[country]?.[province]) {
      setCities(worldData[country][province]);
      setCity("");
    }
  }, [province]);

  const handleMapPress = (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setRegion((prev) => ({ ...prev, latitude, longitude }));
  };

  const handleSubmit = () => {
    if (!name || !phone || !country || !province || !city || !address) {
      Alert.alert("Lengkapi Data", "Semua kolom wajib diisi.");
      return;
    }

    onSubmit({
      name,
      phone,
      country,
      province,
      city,
      address,
      latitude: region.latitude,
      longitude: region.longitude,
    });
  };

  return (
    <View className="flex-1 px-4">
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: hp(15) }}
      >
        <Text className="text-[#E7CA66] font-semibold text-lg mt-4 mb-2">
          {mode === "create" ? "Tambah Alamat Baru" : "Perbarui Alamat"}
        </Text>

        {/* Input Nama */}
        <TextInput
          placeholder="Nama Lengkap"
          placeholderTextColor="#888"
          value={name}
          onChangeText={setName}
          className="bg-[#1a1a1a] text-gray-200 px-4 py-3 rounded-2xl border border-[#E7CA66]/30 mb-3"
        />

        {/* Nomor HP */}
        <TextInput
          placeholder="Nomor Handphone"
          placeholderTextColor="#888"
          keyboardType="phone-pad"
          value={phone}
          onChangeText={setPhone}
          className="bg-[#1a1a1a] text-gray-200 px-4 py-3 rounded-2xl border border-[#E7CA66]/30 mb-3"
        />

        {/* Negara */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            Alert.alert("Pilih Negara", "", countries.map((c) => ({
              text: c,
              onPress: () => setCountry(c),
            })))
          }
          className="flex-row justify-between items-center bg-[#1a1a1a] border border-[#E7CA66]/30 px-4 py-3 rounded-2xl mb-3"
        >
          <Text className="text-gray-200 text-sm">
            {country || "Pilih Negara"}
          </Text>
          <ChevronDownIcon size={wp(4)} color="#E7CA66" />
        </TouchableOpacity>

        {/* Provinsi */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            country
              ? Alert.alert("Pilih Provinsi", "", provinces.map((p) => ({
                  text: p,
                  onPress: () => setProvince(p),
                })))
              : Alert.alert("Info", "Pilih negara terlebih dahulu")
          }
          className="flex-row justify-between items-center bg-[#1a1a1a] border border-[#E7CA66]/30 px-4 py-3 rounded-2xl mb-3"
        >
          <Text className="text-gray-200 text-sm">
            {province || "Pilih Provinsi"}
          </Text>
          <ChevronDownIcon size={wp(4)} color="#E7CA66" />
        </TouchableOpacity>

        {/* Kota */}
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() =>
            province
              ? Alert.alert("Pilih Kota", "", cities.map((ct) => ({
                  text: ct,
                  onPress: () => setCity(ct),
                })))
              : Alert.alert("Info", "Pilih provinsi terlebih dahulu")
          }
          className="flex-row justify-between items-center bg-[#1a1a1a] border border-[#E7CA66]/30 px-4 py-3 rounded-2xl mb-3"
        >
          <Text className="text-gray-200 text-sm">{city || "Pilih Kota"}</Text>
          <ChevronDownIcon size={wp(4)} color="#E7CA66" />
        </TouchableOpacity>

        {/* Alamat Lengkap */}
        <TextInput
          placeholder="Alamat Lengkap (Nama Jalan, Nomor Rumah, dst.)"
          placeholderTextColor="#888"
          value={address}
          onChangeText={setAddress}
          multiline
          numberOfLines={3}
          className="bg-[#1a1a1a] text-gray-200 px-4 py-3 rounded-2xl border border-[#E7CA66]/30 mb-3"
        />

        {/* MAP */}
        <View className="mt-3 rounded-2xl overflow-hidden border border-[#E7CA66]/20">
          <MapView
            provider={PROVIDER_GOOGLE}
            style={{ width: "100%", height: hp(25) }}
            region={region}
            onPress={handleMapPress}
          >
            <Marker coordinate={region} title="Lokasi Anda" />
          </MapView>
        </View>

        {/* Tombol Submit */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleSubmit}
          style={{
            marginTop: hp(3),
            borderRadius: 50,
            overflow: "hidden",
            shadowColor: "#E7CA66",
            shadowOpacity: 0.4,
            shadowOffset: { width: 0, height: 3 },
            shadowRadius: 6,
            elevation: 6,
          }}
        >
          <LinearGradient
            colors={["#E7CA66", "#C79B44"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            className="py-3 rounded-full flex-row justify-center items-center"
          >
            <CheckIcon color="#111" size={wp(5)} />
            <Text className="text-[#111] font-bold text-base ml-2">
              {mode === "create" ? "Simpan Alamat" : "Perbarui Alamat"}
            </Text>
          </LinearGradient>
        </TouchableOpacity>

        {/* Tombol Batal */}
        {onCancel && (
          <TouchableOpacity
            onPress={onCancel}
            className="mt-3 py-3 bg-[#1a1a1a] rounded-full border border-[#E7CA66]/30"
          >
            <Text className="text-[#E7CA66] font-semibold text-center text-base">
              Batal
            </Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    </View>
  );
};

export default AddressForm;
