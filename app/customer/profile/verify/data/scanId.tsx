// app/customer/profile/verify/data/scanId.tsx
import React from "react";
import { router } from "expo-router";
import CaptureScreen from "@components/verify/CaptureScreen";
import { useVerifyStore } from "@lib/verify/verify-store";
import { compressToJpeg } from "@lib/verify/verify-upload";

export default function CustomerScanId() {
  const { setKtpUri } = useVerifyStore();
  return (
    <CaptureScreen
      title="Scan Your ID Card"
      subtitle="Align your ID card inside the frame. Ensure good lighting and no glare."
      mode="id"
      backTo="/customer/profile/verify/data"
      onAccepted={(u) => setKtpUri(u)}
      compress={async (uri) => (await (async () => {
        const r = await compressToJpeg(uri, 1280, 0.8);
        return r.uri;
      })())}
      router={router}
    />
  );
}
