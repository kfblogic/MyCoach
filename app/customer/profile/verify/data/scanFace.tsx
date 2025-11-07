// app/customer/profile/verify/data/scanFace.tsx
import React from "react";
import { router } from "expo-router";
import CaptureScreen from "@components/verify/CaptureScreen";
import { useVerifyStore } from "@lib/verify/verify-store";
import { compressToJpeg } from "@lib/verify/verify-upload";

export default function CustomerScanFace() {
  const { setFaceUri } = useVerifyStore();
  return (
    <CaptureScreen
      title="Face Verification"
      subtitle="Position your face in the circle. Please look straight and blink once."
      mode="face"
      backTo="/customer/profile/verify/data"
      onAccepted={(u) => setFaceUri(u)}
      compress={async (uri) => (await (async () => {
        const r = await compressToJpeg(uri, 1024, 0.8);
        return r.uri;
      })())}
      router={router}
    />
  );
}
