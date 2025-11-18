import React, { useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  ScrollView,
  TouchableOpacity,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { MagnifyingGlassIcon } from "react-native-heroicons/outline";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";

// =============================
// LIST BAHASA LENGKAP 120+
// =============================
const FULL_LANGUAGES = [
  "English", "Spanish", "French", "German", "Italian", "Portuguese",
  "Russian", "Ukrainian", "Polish", "Czech", "Dutch", "Swedish",
  "Norwegian", "Danish", "Finnish", "Turkish", "Arabic", "Hebrew",
  "Persian", "Hindi", "Urdu", "Bengali", "Punjabi", "Gujarati",
  "Tamil", "Telugu", "Kannada", "Malayalam", "Marathi", "Nepali",
  "Thai", "Vietnamese", "Indonesian", "Malay", "Filipino", "Chinese",
  "Japanese", "Korean", "Mongolian", "Swahili", "Zulu", "Xhosa",
  "Afrikaans", "Greek", "Latin", "Irish", "Welsh", "Scottish Gaelic",
  "Hungarian", "Romanian", "Bulgarian", "Serbian", "Croatian",
  "Slovenian", "Slovak", "Estonian", "Latvian", "Lithuanian",
  "Icelandic", "Basque", "Catalan", "Galician",

  // Bahasa daerah Indonesia
  "Bahasa Indonesia", "Jawa", "Sunda", "Madura", "Bali",
  "Minangkabau", "Batak", "Betawi", "Bugis", "Makassar",
  "Dayak", "Aceh", "Lampung", "Sasak", "Toraja", "Papuan",

  // Internasional tambahan
  "Esperanto", "Haitian Creole", "Kurdish", "Pashto", "Amharic",
  "Somali", "Yoruba", "Igbo", "Hausa", "Tigrinya", "Armenian",
  "Georgian", "Khmer", "Lao", "Burmese", "Fijian", "Tongan",
  "Samoan", "Maori", "Hawaiian", "Inuktitut",
];

export default function LanguageList({
  title = "Languages",
  languages = FULL_LANGUAGES,
  onSelect = (lang: string) => {},
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    return languages.filter((l) =>
      l.toLowerCase().includes(search.toLowerCase())
    );
  }, [search, languages]);

  return (
    <LinearGradient
      colors={["#000000", "#1A1A1A", "#0D0D0D"]}
      style={{
        flex: 1,
        paddingHorizontal: wp("6%"),
        paddingTop: hp("0%"),
      }}
    >

      {/* SEARCH BAR */}
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: "rgba(255,255,255,0.05)",
          borderRadius: wp("3%"),
          paddingVertical: hp("1.3%"),
          paddingHorizontal: wp("4%"),
          marginBottom: hp("2%"),
          borderWidth: 1,
          borderColor: "rgba(231,202,102,0.2)",
        }}
      >
        <MagnifyingGlassIcon size={wp("5.3%")} color="#E7CA66" />
        <TextInput
          placeholder="Search languages..."
          placeholderTextColor="#8e8e8e"
          value={search}
          onChangeText={setSearch}
          style={{
            flex: 1,
            marginLeft: wp("2%"),
            color: "#fff",
            fontSize: wp("4%"),
          }}
        />
      </View>

      {/* LIST */}
      <ScrollView showsVerticalScrollIndicator={false}>
        {filtered.map((lang, index) => (
          <TouchableOpacity
            key={index}
            onPress={() => onSelect(lang)}
            activeOpacity={0.85}
            style={{ marginBottom: hp("1.2%") }}
          >
            <View
              style={{
                paddingVertical: hp("1.7%"),
                paddingHorizontal: wp("4%"),
                backgroundColor: "rgba(255,255,255,0.04)",
                borderRadius: wp("3%"),
                borderWidth: 1,
                borderColor: "rgba(199,155,68,0.25)",
                shadowColor: "#000",
                shadowOpacity: 0.25,
                shadowRadius: 3,
                shadowOffset: { width: 0, height: 2 },
              }}
            >
              <Text
                style={{
                  color: "white",
                  fontSize: wp("4.3%"),
                  fontWeight: "600",
                  letterSpacing: 0.4,
                }}
              >
                {lang}
              </Text>
            </View>
          </TouchableOpacity>
        ))}

        {filtered.length === 0 && (
          <Text
            style={{
              textAlign: "center",
              marginTop: hp("3%"),
              color: "#8a8a8a",
              fontSize: wp("4%"),
            }}
          >
            No languages found.
          </Text>
        )}
      </ScrollView>
    </LinearGradient>
  );
}
