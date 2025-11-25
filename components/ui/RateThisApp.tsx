import React, { useState } from "react";
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    ScrollView,
    KeyboardAvoidingView,
    Platform,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { StarIcon } from "react-native-heroicons/solid";
import {
    widthPercentageToDP as wp,
    heightPercentageToDP as hp,
} from "react-native-responsive-screen";

interface RateThisAppProps {
    title?: string;
    onSubmit: (payload: {
        rating: number;
        bug: string;
        need: string;
        suggestion: string;
    }) => void;
}

const RateThisApp: React.FC<RateThisAppProps> = ({
    title = "Rate This App",
    onSubmit,
}) => {
    const [rating, setRating] = useState(0);
    const [bug, setBug] = useState("");
    const [need, setNeed] = useState("");
    const [suggestion, setSuggestion] = useState("");

    const handleSubmit = () => {
        onSubmit({ rating, bug, need, suggestion });
    };

    return (
        <LinearGradient
            colors={["#000000", "#1C1B1B", "#0D0D0D"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ flex: 1, paddingTop: 2}}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : undefined}
                style={{ flex: 1 }}
            >
                <ScrollView
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={{
                        paddingHorizontal: wp(6),
                        paddingVertical: hp(3),
                    }}
                >
                    {/* Title */}

                    {/* Rating */}
                    <Text
                        className="text-white font-medium mb-3"
                        style={{ fontSize: wp(4) }}
                    >
                        How do you rate this app?
                    </Text>

                    <View className="flex-row mb-8 justify-center">
                        {[1, 2, 3, 4, 5].map((index) => (
                            <TouchableOpacity
                                key={index}
                                onPress={() => setRating(index)}
                                activeOpacity={0.7}
                                style={{ marginHorizontal: wp(1.2) }}
                            >
                                <StarIcon
                                    size={wp(9)}
                                    color={rating >= index ? "#E7CA66" : "#3E3D3D"}
                                />
                            </TouchableOpacity>
                        ))}
                    </View>

                    {/* Input bug */}
                    <Text
                        className="text-white font-medium mb-2"
                        style={{ fontSize: wp(4) }}
                    >
                        Bug / Error you found
                    </Text>
                    <TextInput
                        value={bug}
                        onChangeText={setBug}
                        placeholder="Describe the issue you experienced"
                        placeholderTextColor="#7A7A7A"
                        multiline
                        className="text-white bg-[#1F1F1F] rounded-2xl p-4 mb-6"
                        style={{
                            minHeight: hp(13),
                            borderWidth: 1,
                            borderColor: "#E7CA6620",
                        }}
                    />

                    {/* Input needs */}
                    <Text
                        className="text-white font-medium mb-2"
                        style={{ fontSize: wp(4) }}
                    >
                        Feature or need not yet fulfilled
                    </Text>
                    <TextInput
                        value={need}
                        onChangeText={setNeed}
                        placeholder="Tell us what you wish to have in this app"
                        placeholderTextColor="#7A7A7A"
                        multiline
                        className="text-white bg-[#1F1F1F] rounded-2xl p-4 mb-6"
                        style={{
                            minHeight: hp(13),
                            borderWidth: 1,
                            borderColor: "#E7CA6630",
                        }}
                    />

                    {/* Suggestion */}
                    <Text
                        className="text-white font-medium mb-2"
                        style={{ fontSize: wp(4) }}
                    >
                        Suggestions about UI / Information
                    </Text>
                    <TextInput
                        value={suggestion}
                        onChangeText={setSuggestion}
                        placeholder="Share your thoughts for improvements"
                        placeholderTextColor="#7A7A7A"
                        multiline
                        className="text-white bg-[#1F1F1F] rounded-2xl p-4 mb-8"
                        style={{
                            minHeight: hp(13),
                            borderWidth: 1,
                            borderColor: "#E7CA6630",
                        }}
                    />

                    {/* Submit button */}
                    <TouchableOpacity onPress={handleSubmit} activeOpacity={0.85}>
                        <LinearGradient
                            colors={["#E7CA66", "#C79B44", "#B8860B"]}
                            className="rounded-2xl"
                            style={{
                                paddingVertical: hp(2),
                                borderRadius: 9999,
                                // paddingVertical: 14,
                                alignItems: "center",
                                justifyContent: "center",
                                shadowColor: "#000",
                                shadowOffset: { width: 0, height: 2 },
                                shadowOpacity: 0.25,
                                shadowRadius: 3.5,
                                elevation: 5,
                            }}
                        >
                            <Text
                                className="text-black text-center font-semibold"
                                style={{ fontSize: wp(4.6) }}
                            >
                                Submit Feedback
                            </Text>
                        </LinearGradient>
                    </TouchableOpacity>

                    <View style={{ height: hp(3) }} /> {/* extra bottom space */}
                </ScrollView>
            </KeyboardAvoidingView>
        </LinearGradient>
    );
};

export default RateThisApp;
