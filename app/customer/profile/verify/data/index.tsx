// app/customer/profile/verify/data/index.tsx
import React, { useEffect } from "react";
import { router } from "expo-router";
import VerifyDataBase from "@components/verify/VerifyDataBase";
import { useVerifyStore } from "@lib/verify/verify-store";
import { uploadEncryptedAsset } from "@lib/verify/verify-upload";
import { supabase } from "@lib/supabase";

export default function CustomerVerifyData() {
  const { loadForCurrentUser  } = useVerifyStore();

  useEffect(() => {
    loadForCurrentUser (); // sinkronkan dari storage → root state
  }, [loadForCurrentUser ]);


  return (
    <VerifyDataBase
      backTo="/customer/profile/verify"
      scanIdTo="/customer/profile/verify/data/scanId"
      scanFaceTo="/customer/profile/verify/data/scanFace"
      afterSubmitReplaceTo="/customer/profile/verify"
      purpose="customer"
      uploadEncryptedAsset={uploadEncryptedAsset}
      router={router}
      onSubmit={async ({ draft, ktpPath, facePath }) => {
        await supabase.from("verifications").upsert(
          {
            user_id: (await supabase.auth.getUser()).data.user!.id,
            nik: draft.nik,
            full_name: draft.name,
            age: Number(draft.age) || null,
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
