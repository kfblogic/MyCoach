import React, { useEffect, useState } from "react";
import GradientPage from "@ui/GradientPage";
import BackHeader from "@ui/BackHeader";
import MenuItem from "@ui/MenuItem";
import {
  QuestionMarkCircleIcon,
  ShieldCheckIcon,
  FingerPrintIcon,
  FaceSmileIcon,
  TrashIcon,
} from "react-native-heroicons/solid";
import { widthPercentageToDP as wp, heightPercentageToDP as hp } from "react-native-responsive-screen";
import { useScreenSize } from "@hooks/useScreenSize";
import { LogoMarkSmall } from "@ui/LogoMarkSmall";
import { router } from "expo-router";
import { detectBiometricKind, kindToLabel } from "@lib/auth/biometric-kind";

export default function PrivacyCustomer() {
  const { isTablet } = useScreenSize();
  const base = "/trainer/profile/privacy";

  const [bioKind, setBioKind] = useState<"face" | "fingerprint" | "iris" | "unknown">("unknown");
  const bioLabel = kindToLabel(bioKind);
  const BioIcon = bioKind === "face" ? FaceSmileIcon : FingerPrintIcon;

  useEffect(() => {
    (async () => {
      const kind = await detectBiometricKind();
      setBioKind(kind);
    })();
  }, []);

  const iconSize = wp(isTablet ? 2.5 : 5);

  return (
    <GradientPage>
      <BackHeader title="Privacy Policy" backTo="/trainer/profile" />

      <MenuItem
        icon={<QuestionMarkCircleIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
        label="Update Password"
        onPress={() => router.push(`${base}/password`)}
      />

      <MenuItem
        icon={<QuestionMarkCircleIcon color="#d6b25e" size={wp(isTablet ? 2.5 : 5)} />}
        label="Pin"
        onPress={() => router.push("/trainer/profile/privacy/pin")}
      />

      <MenuItem
        icon={<BioIcon color="#d6b25e" size={iconSize} />}
        label={bioLabel}
        onPress={() => router.push(`${base}/fingerprint`)}
      />

      <MenuItem
        icon={<TrashIcon color="#EF4444" size={iconSize} />}
        label="Delete Account"
        // onPress={() => router.push(`${base}/fingerprint`)}
      />

    </GradientPage>
  );
}
