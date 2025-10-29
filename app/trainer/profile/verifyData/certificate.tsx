import React, { useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Dimensions,
  Platform,
} from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { Ionicons } from "@expo/vector-icons";
import Animated, { FadeInDown, FadeIn, FadeOut } from "react-native-reanimated";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import {
  ArrowLeftIcon,
  ChatBubbleOvalLeftEllipsisIcon,
} from "react-native-heroicons/solid";

const { width } = Dimensions.get("window");
const isTablet = width >= 768;
const isLarge = width >= 1024;

export default function CertificationScreen() {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState<
    { name: string; size: number; status: string }[]
  >([]);
  const [url, setUrl] = useState("");

  const handleFileUpload = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["application/pdf", "image/*", "video/mp4"],
    });

    if (result.assets && result.assets.length > 0) {
      const file = result.assets[0];
      setUploading(true);
      setUploadedFiles((prev) => [
        ...prev,
        { name: file.name, size: file.size ?? 0, status: "Uploading" },
      ]);
      setTimeout(() => {
        setUploadedFiles((prev) =>
          prev.map((f) =>
            f.name === file.name
              ? { ...f, status: "Uploaded Successfully" }
              : f
          )
        );
        setUploading(false);
      }, 2500);
    }
  };

  const handleDelete = (name: string) => {
    setUploadedFiles((prev) => prev.filter((f) => f.name !== name));
  };

  return (
    <LinearGradient
      colors={["#000000", "#141414", "#1A1A1A"]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{ flex: 1 }}
    >
      {/* ScrollView utama biar responsif di semua device */}
      <View
        className="absolute top-2 left-0 right-0 flex-row justify-between items-center"
        style={{
          paddingHorizontal: wp(6),
          paddingTop: hp(5),
          zIndex: 10,
        }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          className="bg-[#1b1b1b]/80 rounded-full border border-[#D6B24E]/30"
          style={{ padding: wp(2.5) }}
          onPress={() => router.push("/trainer/profile/verifyData")}
        >
          <ArrowLeftIcon size={wp(5)} color="#D6B24E" />
        </TouchableOpacity>
      </View>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: wp(6),
          paddingTop: hp(14),
          paddingBottom: hp(8),
        }}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Buttons */}

        {/* TITLE */}
        <Animated.View
          entering={FadeInDown.delay(100).springify()}
          className="mb-8"
        >
          <Text
            className="text-[#d6b25e] font-bold mb-2"
            style={{
              fontSize: isLarge ? 36 : isTablet ? 28 : wp(6),
              textAlign: "center",
            }}
          >
            Upload Your Certification
          </Text>
          <Text
            className="text-gray-400 leading-6 text-center"
            style={{
              fontSize: isTablet ? 15 : wp(3.5),
              marginHorizontal: wp(4),
            }}
          >
            Showcase your expertise by uploading certificates or training
            documents securely.
          </Text>
        </Animated.View>

        {/* UPLOAD AREA */}
        <Animated.View
          entering={FadeInDown.delay(200).springify()}
          className="border-2 border-dashed border-[#a07c2d]/70 bg-[#131313] rounded-3xl mb-8"
          style={{
            padding: isLarge ? 40 : isTablet ? 30 : wp(6),
            alignItems: "center",
            shadowColor: "#d6b25e",
            shadowOpacity: 0.15,
            shadowRadius: 10,
          }}
        >
          <Ionicons
            name="cloud-upload-outline"
            size={isLarge ? 90 : isTablet ? 70 : wp(18)}
            color="#d6b25e"
          />
          <Text
            className="text-gray-200 font-medium mt-3 text-center"
            style={{ fontSize: isTablet ? 18 : wp(4.5) }}
          >
            Tap to browse or drag your files here
          </Text>
          <Text className="text-gray-500 text-xs mt-1 text-center">
            JPG, PNG, PDF, or MP4 — max 50MB
          </Text>

          <TouchableOpacity
            onPress={handleFileUpload}
            disabled={uploading}
            className={`rounded-2xl py-3 px-8 mt-4 border border-[#d6b25e]/50 ${
              uploading ? "bg-[#d6b25e]/20" : "bg-[#d6b25e]/10"
            }`}
          >
            <Text className="text-[#d6b25e] text-center font-semibold text-base">
              {uploading ? "Uploading..." : "Select File"}
            </Text>
          </TouchableOpacity>
        </Animated.View>

        {/* URL Upload */}
        <Animated.View entering={FadeInDown.delay(300).springify()} className="mb-8">
          <Text className="text-gray-400 text-sm mb-2">or upload from URL</Text>
          <View className="flex-row items-center bg-[#131313] border border-[#a07c2d]/50 rounded-2xl px-3 py-2">
            <TextInput
              placeholder="Paste file link here"
              placeholderTextColor="#666"
              className="flex-1 text-white"
              style={{ fontSize: isTablet ? 16 : wp(3.5) }}
              value={url}
              onChangeText={setUrl}
            />
            <TouchableOpacity
              onPress={() => {
                if (url.trim()) {
                  setUploadedFiles((prev) => [
                    ...prev,
                    {
                      name: url.split("/").pop() || "URL File",
                      size: 0,
                      status: "Uploaded Successfully",
                    },
                  ]);
                  setUrl("");
                }
              }}
              className="px-4 py-2 rounded-xl bg-[#d6b25e]/20 border border-[#d6b25e]/40"
            >
              <Text className="text-[#d6b25e] font-medium text-sm">Upload</Text>
            </TouchableOpacity>
          </View>
        </Animated.View>

        {/* Uploaded Files List */}
        <Animated.View
          entering={FadeInDown.delay(400).springify()}
          className="mb-10"
        >
          <Text className="text-gray-400 text-sm mb-3">Uploaded Files</Text>
          {uploadedFiles.length === 0 ? (
            <Text className="text-gray-500 text-center py-6 text-sm">
              No files uploaded yet.
            </Text>
          ) : (
            <ScrollView
              className="space-y-3 rounded-2xl"
              style={{ maxHeight: isTablet ? hp(30) : hp(25) }}
            >
              {uploadedFiles.map((file, i) => (
                <Animated.View
                  entering={FadeIn}
                  exiting={FadeOut}
                  key={i}
                  className="flex-row justify-between items-center bg-[#1b1b1b] border border-[#a07c2d]/40 rounded-2xl px-4 py-3"
                >
                  <View className="flex-row items-center space-x-3">
                    <Ionicons
                      name="document-text-outline"
                      size={isTablet ? 28 : wp(5.5)}
                      color="#d6b25e"
                    />
                    <View>
                      <Text className="text-white font-medium text-sm">
                        {file.name}
                      </Text>
                      <Text className="text-gray-500 text-xs">
                        {file.status === "Uploading" ? (
                          <ActivityIndicator size="small" color="#d6b25e" />
                        ) : (
                          file.status
                        )}
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity onPress={() => handleDelete(file.name)}>
                    <Ionicons name="trash-outline" size={wp(5)} color="#d6b25e" />
                  </TouchableOpacity>
                </Animated.View>
              ))}
            </ScrollView>
          )}
        </Animated.View>

        {/* Action Buttons */}
        <Animated.View
          entering={FadeInDown.delay(500).springify()}
          className="flex-row justify-between"
        >
          <TouchableOpacity
            onPress={() => router.back()}
            className="flex-1 border border-gray-700 rounded-2xl py-3 mr-3"
          >
            <Text
              className="text-white text-center font-semibold"
              style={{ fontSize: wp(4) }}
            >
              Cancel
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            disabled={uploading}
            className={`flex-1 rounded-2xl py-3 ${
              uploading ? "bg-[#d6b25e]/40" : "bg-[#d6b25e]"
            }`}
          >
            <Text
              className="text-black text-center font-semibold"
              style={{ fontSize: wp(4) }}
            >
              Confirm
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>
    </LinearGradient>
  );
}
