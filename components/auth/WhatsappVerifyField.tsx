// components/auth/WhatsappVerifyField.tsx
// Field "WhatsApp Number" + verifikasi OTP untuk wizard signup (customer & trainer).
// Tiga state dalam satu komponen: isi nomor -> masukkan kode -> terverifikasi.
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from "react-native";

import PinBoxInput from "@ui/PinBoxInput";
import { showAppAlert } from "@ui/AppAlert";
import { C, F } from "@components/auth/AuthTokens";
import { cw } from "@lib/responsive";
import { formatPhone, normalizePhone, sendWhatsappOtp, verifyWhatsappOtp } from "@lib/auth/whatsappOtp";
import { svgIcon } from "@lib/icons";
import WhatsappSvg from "@icons/whatsapp.svg";
import CheckSvg from "@icons/check.svg";

const WhatsappIcon = svgIcon(WhatsappSvg);
const CheckIcon = svgIcon(CheckSvg);

const RESEND_SECONDS = 60;

export default function WhatsappVerifyField({
  value,
  onChangeValue,
  verified,
  onVerified,
  label = "WhatsApp Number",
}: {
  value: string;
  onChangeValue: (v: string) => void;
  verified: boolean;
  onVerified: (normalizedPhone: string) => void;
  label?: string;
}) {
  const [stage, setStage] = useState<"input" | "code">("input");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  const send = async () => {
    const normalized = normalizePhone(value);
    if (!normalized) {
      showAppAlert({ type: "warning", title: "Nomor tidak valid", message: "Contoh: 0812xxxxxxx" });
      return;
    }
    setBusy(true);
    const res = await sendWhatsappOtp(normalized);
    setBusy(false);
    if (!res.ok) {
      showAppAlert({ type: "error", title: "Gagal mengirim kode", message: res.message });
      return;
    }
    setCode("");
    setStage("code");
    setCooldown(RESEND_SECONDS);
  };

  const verify = async (entered: string) => {
    setBusy(true);
    const res = await verifyWhatsappOtp(value, entered);
    setBusy(false);
    if (!res.ok) {
      setCode("");
      showAppAlert({ type: "error", title: "Kode salah", message: res.message });
      return;
    }
    onVerified(normalizePhone(value)!);
    setStage("input");
  };

  const inputStyle = {
    backgroundColor: C.surface,
    borderRadius: cw(3),
    paddingHorizontal: cw(4),
    paddingVertical: cw(3.6),
    fontFamily: F.body,
    fontSize: cw(3.7),
    color: C.textPrimary,
  } as const;

  return (
    <View style={{ marginBottom: cw(4) }}>
      <Text style={{ fontFamily: F.body, fontSize: cw(3.4), color: C.textSecondary, marginBottom: cw(2) }}>
        {label}
      </Text>

      {verified ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: cw(2.6),
            backgroundColor: C.surface,
            borderRadius: cw(3),
            paddingHorizontal: cw(4),
            paddingVertical: cw(3.6),
          }}
        >
          <WhatsappIcon size={cw(5)} color={C.primary} />
          <Text style={{ flex: 1, fontFamily: F.body, fontSize: cw(3.7), color: C.textPrimary }}>
            {formatPhone(value)}
          </Text>
          <CheckIcon size={cw(4.4)} color="#2AC659" />
        </View>
      ) : stage === "input" ? (
        <View style={{ flexDirection: "row", gap: cw(2.6) }}>
          <TextInput
            value={value}
            onChangeText={onChangeValue}
            placeholder="08xxxxxxxxxx"
            placeholderTextColor={C.placeholder}
            keyboardType="phone-pad"
            style={{ ...inputStyle, flex: 1 }}
          />
          <TouchableOpacity
            onPress={send}
            disabled={busy}
            activeOpacity={0.85}
            style={{
              justifyContent: "center",
              paddingHorizontal: cw(4.4),
              borderRadius: cw(3),
              backgroundColor: C.primary,
              opacity: busy ? 0.7 : 1,
            }}
          >
            {busy ? (
              <ActivityIndicator color={C.bg} />
            ) : (
              <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.5), color: C.bg }}>Kirim Kode</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : (
        <View>
          <Text
            style={{
              fontFamily: F.body,
              fontSize: cw(3.2),
              color: C.textSecondary,
              marginBottom: cw(3),
              lineHeight: cw(5),
            }}
          >
            Kode 6 digit dikirim lewat WhatsApp ke {formatPhone(value)}.
          </Text>

          <PinBoxInput
            value={code}
            onChangeText={(v) => {
              setCode(v);
              if (v.length === 6) void verify(v);
            }}
            length={6}
          />

          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: cw(4) }}>
            <TouchableOpacity onPress={() => setStage("input")}>
              <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textSecondary }}>Ubah nomor</Text>
            </TouchableOpacity>
            {cooldown > 0 ? (
              <Text style={{ fontFamily: F.body, fontSize: cw(3.3), color: C.textMuted }}>
                Kirim ulang {cooldown}s
              </Text>
            ) : (
              <TouchableOpacity onPress={send} disabled={busy}>
                <Text style={{ fontFamily: F.bodySemiBold, fontSize: cw(3.3), color: C.primary }}>Kirim ulang</Text>
              </TouchableOpacity>
            )}
          </View>

          {busy ? <ActivityIndicator color={C.primary} style={{ marginTop: cw(4) }} /> : null}
        </View>
      )}
    </View>
  );
}
