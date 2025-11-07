// app/trainer/profile/verify/data/index.tsx
import React from "react";
import { router } from "expo-router";
import VerifyDataBase from "@components/verify/VerifyDataBase";
import { useVerifyStore } from "@lib/verify/verify-store";
import { uploadEncryptedAsset } from "@lib/verify/verify-upload";
import { supabase } from "@lib/supabase";

export default function TrainerVerifyData() {
  const { ktpUri, faceUri, reset } = useVerifyStore();

  return (
    <VerifyDataBase
      backTo="/trainer/profile/verify"
      scanIdTo="/trainer/profile/verify/data/scanId"
      scanFaceTo="/trainer/profile/verify/data/scanFace"
      afterSubmitReplaceTo="/trainer/profile/verify"
      purpose="trainer"
      getUris={() => ({ ktpUri, faceUri })}
      resetStore={reset}
      uploadEncryptedAsset={uploadEncryptedAsset}
      router={router}
      onSubmit={async ({ draft, ktpPath, facePath }) => {
        // contoh: tetap pakai verifications, atau ganti ke trainer_verifications
        await supabase.from("verifications").upsert(
          {
            user_id: (await supabase.auth.getUser()).data.user!.id,
            nik: draft.nik,
            full_name: draft.name,
            age: Number(draft.age),
            birth_date: draft.birthDate,
            address: draft.address,
            ktp_path: ktpPath,
            face_path: facePath,
            status: "pending",
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
      }}
    />
  );
}
