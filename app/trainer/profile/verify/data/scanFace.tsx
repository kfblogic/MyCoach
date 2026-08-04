// app/trainer/profile/verify/data/scanFace.tsx
// Langkah terakhir wizard: setelah selfie diterima, langsung submit verifikasi (upload KTP+wajah
// + upsert baris `verifications`) — tidak perlu balik ke layar form lagi.
import React from "react";
import { router } from "expo-router";
import CaptureScreen from "@components/verify/CaptureScreen";
import { useVerifyStore } from "@lib/verify/verify-store";
import { compressToJpeg } from "@lib/verify/verify-upload";
import { submitTrainerVerification } from "@lib/verify/submitTrainerVerification";
import { showAppAlert } from "@components/ui/AppAlert";

export default function TrainerScanFace() {
  const { setFaceUri, ktpUri, draft, reset } = useVerifyStore();
  return (
    <CaptureScreen
      title="Face Verification"
      subtitle="Position your face in the circle. Please look straight and blink once."
      mode="face"
      backTo="/trainer/profile/verify/data/selfie-intro"
      nextTo="/trainer/profile/verify"
      progress={3}
      onAccepted={(u) => setFaceUri(u)}
      onAcceptedAsync={async (faceUri) => {
        if (!ktpUri) throw new Error("Foto KTP belum diambil. Ulangi dari awal.");
        await submitTrainerVerification(draft, ktpUri, faceUri);
        await reset();
        showAppAlert({ type: "success", title: "Berhasil", message: "Data verifikasi terkirim. Status: PENDING." });
      }}
      compress={async (uri) => (await (async () => {
        const r = await compressToJpeg(uri, 1024, 0.8);
        return r.uri;
      })())}
      router={router}
    />
  );
}
