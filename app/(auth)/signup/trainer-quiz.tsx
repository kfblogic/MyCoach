// app/(auth)/signup/trainer-quiz.tsx
import React, { useState, useRef, useCallback, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Animated,
  ScrollView,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import {
  widthPercentageToDP as wp,
  heightPercentageToDP as hp,
} from "react-native-responsive-screen";
import { RFValue } from "react-native-responsive-fontsize";
import {
  ArrowLeftIcon,
  SunIcon,
  MoonIcon,
  CheckCircleIcon,
  XCircleIcon,
  TrophyIcon,
} from "react-native-heroicons/solid";
import { useTheme } from "@hooks/useTheme";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";

interface Question {
  question: string;
  options: string[];
  correctIndex: number;
}

const QUESTION_BANK: Question[] = [
  {
    question: "Otot apa yang bekerja utama saat melakukan bicep curl?",
    options: ["Triceps brachii", "Biceps brachii", "Deltoid", "Pectoralis major"],
    correctIndex: 1,
  },
  {
    question: "Apa fungsi utama otot quadriceps?",
    options: ["Menekuk lutut", "Meluruskan lutut", "Memutar pinggul", "Menekuk pergelangan kaki"],
    correctIndex: 1,
  },
  {
    question: "Otot mana yang menjadi penggerak utama saat push-up?",
    options: ["Hamstrings", "Quadriceps", "Pectoralis major", "Gastrocnemius"],
    correctIndex: 2,
  },
  {
    question: "Jaringan apa yang menghubungkan otot dengan tulang?",
    options: ["Ligamen", "Kartilago", "Tendon", "Fascia"],
    correctIndex: 2,
  },
  {
    question: "Organ apa yang memompa darah ke seluruh tubuh saat berolahraga?",
    options: ["Paru-paru", "Ginjal", "Jantung", "Hati"],
    correctIndex: 2,
  },
  {
    question: "Otot utama apa yang digunakan saat squat?",
    options: ["Biceps brachii", "Quadriceps dan hamstrings", "Deltoid", "Latissimus dorsi"],
    correctIndex: 1,
  },
  {
    question: "Rumus umum denyut nadi maksimal (MHR) adalah?",
    options: ["220 + usia", "220 - usia", "180 + usia", "200 - usia"],
    correctIndex: 1,
  },
  {
    question: "Otot apa yang berada di bagian belakang paha?",
    options: ["Quadriceps", "Hamstrings", "Gluteus maximus", "Gastrocnemius"],
    correctIndex: 1,
  },
  {
    question: "Apa fungsi utama otot core dalam olahraga?",
    options: [
      "Hanya untuk estetika tubuh",
      "Menstabilkan tubuh dan melindungi tulang belakang",
      "Membantu pernapasan saja",
      "Mempercepat gerakan lari",
    ],
    correctIndex: 1,
  },
  {
    question: "Otot bahu yang memberi bentuk bulat pada bahu disebut?",
    options: ["Trapezius", "Deltoid", "Serratus anterior", "Rhomboid"],
    correctIndex: 1,
  },
  {
    question: "Otot apa yang dilatih saat deadlift?",
    options: [
      "Biceps saja",
      "Hamstrings, gluteus, dan punggung bawah",
      "Triceps dan dada",
      "Bahu dan leher saja",
    ],
    correctIndex: 1,
  },
  {
    question: "Apa yang dimaksud dengan latihan aerobik?",
    options: [
      "Latihan dengan beban berat",
      "Latihan yang menggunakan oksigen untuk produksi energi",
      "Latihan tanpa gerakan",
      "Latihan untuk hipertrofi otot saja",
    ],
    correctIndex: 1,
  },
  {
    question: "Otot terbesar pada tubuh manusia adalah?",
    options: ["Biceps brachii", "Pectoralis major", "Gluteus maximus", "Latissimus dorsi"],
    correctIndex: 2,
  },
  {
    question: "DOMS (Delayed Onset Muscle Soreness) terjadi karena?",
    options: [
      "Otot membesar seketika",
      "Robekan mikro pada serat otot",
      "Otot kekurangan oksigen",
      "Otot terlalu panas",
    ],
    correctIndex: 1,
  },
  {
    question: "Berapa lama waktu pemulihan yang dianjurkan untuk otot besar setelah latihan intensif?",
    options: ["6 jam", "12 jam", "48-72 jam", "1 minggu penuh"],
    correctIndex: 2,
  },
  {
    question: "Otot punggung besar yang dilatih saat pull-up disebut?",
    options: ["Pectoralis major", "Latissimus dorsi", "Deltoid anterior", "Biceps femoris"],
    correctIndex: 1,
  },
  {
    question: "Tulang rawan yang melindungi dan menjadi bantalan di sendi lutut disebut?",
    options: ["Fibula", "Meniskus", "Patella", "Tibia"],
    correctIndex: 1,
  },
  {
    question: "Gerakan apa yang dilakukan oleh otot triceps brachii?",
    options: ["Menekuk siku", "Meluruskan siku", "Mengangkat bahu", "Memutar lengan ke dalam"],
    correctIndex: 1,
  },
  {
    question: "Otot betis yang berperan dalam gerakan jinjit (plantar flexion) adalah?",
    options: ["Tibialis anterior", "Peroneus longus", "Gastrocnemius", "Soleus"],
    correctIndex: 2,
  },
  {
    question: "Apa yang dimaksud dengan superset dalam program latihan?",
    options: [
      "Latihan satu set dengan jeda panjang",
      "Dua latihan berbeda dilakukan berurutan tanpa istirahat",
      "Latihan dengan beban superberat",
      "Latihan kardio intensitas tinggi",
    ],
    correctIndex: 1,
  },
  {
    question: "Otot yang berfungsi memutar dan mendekatkan bahu ke tubuh (adduction) adalah?",
    options: ["Trapezius atas", "Latissimus dorsi", "Deltoid posterior", "Biceps brachii"],
    correctIndex: 1,
  },
  {
    question: "Apa peran sistem kardiovaskular selama sesi latihan intensitas tinggi?",
    options: [
      "Menyimpan lemak",
      "Mengantarkan oksigen dan nutrisi ke otot aktif",
      "Membangun massa otot",
      "Mengurangi suhu tubuh saja",
    ],
    correctIndex: 1,
  },
];

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function pickQuestions(): Question[] {
  return shuffleArray(QUESTION_BANK).slice(0, 5);
}

const OPTION_LABELS = ["A", "B", "C", "D"];

type QuizState = "answering" | "correct" | "wrong" | "passed";

export default function TrainerQuiz() {
  const router = useRouter();
  const { theme, toggleTheme, colors: themeColors } = useTheme();
  const params = useLocalSearchParams<{ from?: string; provider?: string }>();

  const [questions, setQuestions] = useState<Question[]>(() => pickQuestions());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [quizState, setQuizState] = useState<QuizState>("answering");
  const [attempt, setAttempt] = useState(1);

  const feedbackOpacity = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(cardAnim, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  }, [currentIndex, attempt]);

  const animateIn = () => {
    cardAnim.setValue(0);
    Animated.timing(cardAnim, {
      toValue: 1,
      duration: 350,
      useNativeDriver: true,
    }).start();
  };

  const showFeedback = (correct: boolean) => {
    feedbackOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(feedbackOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
      Animated.delay(correct ? 900 : 1400),
      Animated.timing(feedbackOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
    ]).start(() => {
      if (correct) {
        const nextIndex = currentIndex + 1;
        if (nextIndex >= 5) {
          setQuizState("passed");
        } else {
          setCurrentIndex(nextIndex);
          setSelectedOption(null);
          setQuizState("answering");
          animateIn();
        }
      } else {
        setQuestions(pickQuestions());
        setCurrentIndex(0);
        setSelectedOption(null);
        setQuizState("answering");
        setAttempt((a) => a + 1);
        animateIn();
      }
    });
  };

  const handleSelectOption = useCallback(
    (index: number) => {
      if (quizState !== "answering") return;
      setSelectedOption(index);
      const correct = index === questions[currentIndex].correctIndex;
      setQuizState(correct ? "correct" : "wrong");
      showFeedback(correct);
    },
    [quizState, questions, currentIndex]
  );

  const handleProceed = () => {
    router.replace({
      pathname: "/signup",
      params: {
        role: "trainer",
        ...(params.from === "oauth" ? { from: "oauth" } : {}),
        ...(params.provider ? { provider: params.provider } : {}),
      },
    });
  };

  const current = questions[currentIndex];

  const cardStyle = {
    opacity: cardAnim,
    transform: [
      {
        translateY: cardAnim.interpolate({
          inputRange: [0, 1],
          outputRange: [24, 0],
        }),
      },
    ],
  };

  const isDark = theme === "dark";
  const gold = "#C79B44";
  const goldLight = "#E7CA66";
  const cardBg = isDark ? "#1A1A1A" : "#FFFFFF";
  const textMain = isDark ? "#F3E8C9" : "#0A0A0A";
  const textSub = isDark ? "#A89060" : "#6B5C30";
  const borderCol = isDark ? "#2E2E2E" : "#E5E7EB";

  if (quizState === "passed") {
    return (
      <LinearGradient colors={themeColors.gradient} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }}>
        <View style={{ flex: 1, justifyContent: "center", alignItems: "center", paddingHorizontal: wp("8%") }}>
          <TrophyIcon size={wp("20%")} color={gold} />
          <Text
            style={{
              color: goldLight,
              fontSize: RFValue(22),
              fontWeight: "bold",
              marginTop: hp("3%"),
              textAlign: "center",
            }}
          >
            Selamat! Kamu Lulus!
          </Text>
          <Text
            style={{
              color: textSub,
              fontSize: RFValue(13),
              marginTop: hp("1.5%"),
              textAlign: "center",
              lineHeight: 22,
            }}
          >
            Kamu berhasil menjawab 5 soal dengan benar.{"\n"}Lanjutkan proses pendaftaran sebagai Trainer.
          </Text>

          <TouchableOpacity
            activeOpacity={0.9}
            onPress={handleProceed}
            style={{ marginTop: hp("5%"), width: wp("75%") }}
          >
            <LinearGradient
              colors={["#E7CA66", "#C79B44", "#B8860B"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                paddingVertical: hp("2%"),
                borderRadius: 30,
                alignItems: "center",
                shadowColor: "#000",
                shadowOffset: { width: 0, height: 3 },
                shadowOpacity: 0.3,
                shadowRadius: 6,
                elevation: 6,
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "bold", fontSize: RFValue(14), letterSpacing: 1 }}>
                LANJUT DAFTAR
              </Text>
            </LinearGradient>
          </TouchableOpacity>

          <View style={{ marginTop: hp("5%") }}>
            <LogoMarkSmall size={wp("10%")} />
          </View>
        </View>
      </LinearGradient>
    );
  }

  return (
    <LinearGradient colors={themeColors.gradient} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={{ flex: 1 }}>
      {/* Feedback Overlay */}
      <Animated.View
        pointerEvents="none"
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 99,
          justifyContent: "center",
          alignItems: "center",
          opacity: feedbackOpacity,
        }}
      >
        <View
          style={{
            backgroundColor: quizState === "correct" ? "rgba(16,185,129,0.92)" : "rgba(239,68,68,0.92)",
            borderRadius: 20,
            paddingVertical: hp("3%"),
            paddingHorizontal: wp("10%"),
            alignItems: "center",
            shadowColor: "#000",
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 0.4,
            shadowRadius: 10,
            elevation: 10,
          }}
        >
          {quizState === "correct" ? (
            <>
              <CheckCircleIcon size={wp("14%")} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "bold", fontSize: RFValue(16), marginTop: 10 }}>
                Benar!
              </Text>
            </>
          ) : (
            <>
              <XCircleIcon size={wp("14%")} color="#fff" />
              <Text style={{ color: "#fff", fontWeight: "bold", fontSize: RFValue(16), marginTop: 10 }}>
                Salah!
              </Text>
              <Text style={{ color: "rgba(255,255,255,0.85)", fontSize: RFValue(12), marginTop: 6, textAlign: "center" }}>
                Kuis diulang dengan soal berbeda
              </Text>
            </>
          )}
        </View>
      </Animated.View>

      {/* Header */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          alignItems: "center",
          paddingHorizontal: wp("6%"),
          paddingTop: hp("6%"),
          paddingBottom: hp("1%"),
        }}
      >
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => router.back()}
          style={{
            borderRadius: 999,
            padding: 10,
            borderWidth: 1,
            backgroundColor: isDark ? "rgba(30,30,30,0.8)" : "rgba(240,240,240,0.9)",
            borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
          }}
        >
          <ArrowLeftIcon size={wp("5%")} color="#D6B24E" />
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.8}
          onPress={toggleTheme}
          style={{
            borderRadius: 999,
            padding: 10,
            borderWidth: 1,
            backgroundColor: isDark ? "rgba(30,30,30,0.8)" : "rgba(240,240,240,0.9)",
            borderColor: isDark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)",
          }}
        >
          {isDark ? (
            <SunIcon size={wp("5%")} color="#D6B24E" />
          ) : (
            <MoonIcon size={wp("5%")} color="#D6B24E" />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: wp("6%"), paddingBottom: hp("4%") }}
        showsVerticalScrollIndicator={false}
      >
        {/* Title */}
        <View style={{ alignItems: "center", marginTop: hp("1%"), marginBottom: hp("3%") }}>
          <Text style={{ color: gold, fontWeight: "bold", fontSize: RFValue(18) }}>
            Kuis Sertifikasi Trainer
          </Text>
          <Text style={{ color: textSub, fontSize: RFValue(11), marginTop: 4, textAlign: "center" }}>
            Jawab 5 soal dengan benar untuk melanjutkan
          </Text>
          {attempt > 1 && (
            <View
              style={{
                marginTop: 8,
                paddingHorizontal: 12,
                paddingVertical: 4,
                borderRadius: 99,
                backgroundColor: isDark ? "#2A1A1A" : "#FEF2F2",
                borderWidth: 1,
                borderColor: "#F87171",
              }}
            >
              <Text style={{ color: "#F87171", fontSize: RFValue(10) }}>
                Percobaan ke-{attempt}
              </Text>
            </View>
          )}
        </View>

        {/* Progress dots */}
        <View style={{ flexDirection: "row", justifyContent: "center", gap: 8, marginBottom: hp("3%") }}>
          {Array.from({ length: 5 }).map((_, i) => (
            <View
              key={i}
              style={{
                width: i === currentIndex ? 28 : 10,
                height: 10,
                borderRadius: 5,
                backgroundColor:
                  i < currentIndex
                    ? "#10B981"
                    : i === currentIndex
                    ? gold
                    : isDark
                    ? "#3A3A3A"
                    : "#E5E7EB",
              }}
            />
          ))}
        </View>

        {/* Question number */}
        <Text
          style={{
            color: textSub,
            fontSize: RFValue(11),
            textAlign: "center",
            marginBottom: hp("1%"),
          }}
        >
          Soal {currentIndex + 1} dari 5
        </Text>

        {/* Question Card */}
        <Animated.View style={cardStyle}>
          <View
            style={{
              backgroundColor: cardBg,
              borderRadius: 20,
              padding: wp("5%"),
              borderWidth: 1,
              borderColor: borderCol,
              shadowColor: "#000",
              shadowOffset: { width: 0, height: 4 },
              shadowOpacity: isDark ? 0.4 : 0.1,
              shadowRadius: 8,
              elevation: 5,
              marginBottom: hp("2.5%"),
            }}
          >
            <Text
              style={{
                color: textMain,
                fontSize: RFValue(14),
                fontWeight: "600",
                lineHeight: 22,
                textAlign: "center",
              }}
            >
              {current.question}
            </Text>
          </View>

          {/* Options */}
          <View style={{ gap: hp("1.2%") }}>
            {current.options.map((option, idx) => {
              const isSelected = selectedOption === idx;
              const isCorrect = idx === current.correctIndex;
              const showResult = quizState !== "answering";

              let optBg = isDark ? "#1A1A1A" : "#FAFAFA";
              let optBorder = isDark ? "#2E2E2E" : "#E5E7EB";
              let optTextColor = textMain;
              let labelBg = isDark ? "#2E2E2E" : "#F3F4F6";
              let labelColor = textSub;

              if (showResult) {
                if (isCorrect) {
                  optBg = isDark ? "#052E16" : "#D1FAE5";
                  optBorder = "#10B981";
                  labelBg = "#10B981";
                  labelColor = "#fff";
                  optTextColor = isDark ? "#6EE7B7" : "#065F46";
                } else if (isSelected && !isCorrect) {
                  optBg = isDark ? "#2D0A0A" : "#FEE2E2";
                  optBorder = "#EF4444";
                  labelBg = "#EF4444";
                  labelColor = "#fff";
                  optTextColor = isDark ? "#FCA5A5" : "#991B1B";
                }
              } else if (isSelected) {
                optBg = isDark ? "#1C1500" : "#FEF9C3";
                optBorder = gold;
                labelBg = gold;
                labelColor = "#fff";
              }

              return (
                <TouchableOpacity
                  key={idx}
                  activeOpacity={0.8}
                  onPress={() => handleSelectOption(idx)}
                  disabled={quizState !== "answering"}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    backgroundColor: optBg,
                    borderRadius: 14,
                    borderWidth: 1.5,
                    borderColor: optBorder,
                    paddingVertical: hp("1.6%"),
                    paddingHorizontal: wp("4%"),
                    gap: 12,
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: labelBg,
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Text style={{ color: labelColor, fontWeight: "bold", fontSize: RFValue(12) }}>
                      {OPTION_LABELS[idx]}
                    </Text>
                  </View>
                  <Text
                    style={{
                      flex: 1,
                      color: optTextColor,
                      fontSize: RFValue(13),
                      lineHeight: 20,
                    }}
                  >
                    {option}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>

        {/* Footer logo */}
        <View style={{ alignItems: "center", marginTop: hp("4%") }}>
          <LogoMarkSmall size={wp("10%")} />
        </View>
      </ScrollView>
    </LinearGradient>
  );
}
