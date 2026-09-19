// Icon+warna per grup kategori (7 grup fixed, lihat context.md "Taksonomi kategori").
// DB tidak simpan icon/warna per grup — mapping lokal, fallback default utk grup baru.
import React from "react";
import { View } from "react-native";
import {
  FireIcon,
  LightingIcon as SparklesIcon,
  TrophyIcon,
  VerifiedIcon as ShieldCheckIcon,
  DirectionIcon as MapIcon,
  HeartIcon,
  LightingIcon as LightBulbIcon,
  ChartBarIcon,
} from "@lib/icons";

type GroupStyle = { Icon: typeof FireIcon; fg: string; bg: string };

const STYLES: Record<string, GroupStyle> = {
  "Fitness & Body Training": { Icon: FireIcon, fg: "#EFD36A", bg: "#312E24" },
  "Mind-Body & Wellness": { Icon: SparklesIcon, fg: "#E56D61", bg: "#302423" },
  "Sports Skill Coaching": { Icon: TrophyIcon, fg: "#499FE8", bg: "#202930" },
  "Combat & Self Defense": { Icon: ShieldCheckIcon, fg: "#E0974D", bg: "#2F2821" },
  "Outdoor & Adventure": { Icon: MapIcon, fg: "#2AC659", bg: "#1D2D22" },
  "Rehab & Corrective Training": { Icon: HeartIcon, fg: "#8D6AFF", bg: "#272432" },
  "Performance & Mental Coaching": { Icon: LightBulbIcon, fg: "#808080", bg: "#262626" },
};

const DEFAULT_STYLE: GroupStyle = { Icon: ChartBarIcon, fg: "#EFD36A", bg: "#312E24" };

export function getGroupStyle(groupName: string): GroupStyle {
  return STYLES[groupName] ?? DEFAULT_STYLE;
}

// dipakai tempat yang cuma punya category_name/id (bukan group asli) — pilih style tetap by hash
// biar visual bervariasi per kategori (bukan gold monoton) tanpa perlu join tabel group.
export const ALL_GROUP_STYLES: GroupStyle[] = Object.values(STYLES);

export function getGroupStyleByHash(key: string): GroupStyle {
  if (!key) return DEFAULT_STYLE;
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return ALL_GROUP_STYLES[h % ALL_GROUP_STYLES.length];
}

export function GroupIconBadge({ groupName, size = 36 }: { groupName: string; size?: number }) {
  const { Icon, fg, bg } = getGroupStyle(groupName);
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Icon size={size * 0.5} color={fg} />
    </View>
  );
}
