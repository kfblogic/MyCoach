/**
 * Figma UI glyphs that `react-native-heroicons` has no equivalent for.
 *
 * These are the tintable ones — `assets/icons/*` is a processed copy of
 * `assets_Figma/…` where the hardcoded `#0A0A0A` was swapped for
 * `currentColor`, so pass `color="…"` to recolour them.
 *
 * Anything heroicons already covers (home, chat, search, user, calendar,
 * check, chevrons, trash, pencil, bell, lock, envelope, …) is NOT re-exported
 * here — keep using heroicons for those, same as the trainer side.
 *
 * Category icons are not here either; they are self-contained badges resolved
 * by name in `lib/icons/categoryIcon.tsx`.
 */

export { default as VerifiedIcon } from "@icons/verified.svg";
export { default as VerifiedOutlineIcon } from "@icons/verified-outline.svg";
export { default as InstagramIcon } from "@icons/instagram.svg";
export { default as TiktokIcon } from "@icons/tiktok.svg";
export { default as YoutubeIcon } from "@icons/youtube.svg";
export { default as WhatsappIcon } from "@icons/whatsapp.svg";

export { default as PointsIcon } from "@icons/wallet.svg";
export { default as BookingIcon } from "@icons/booking.svg";
export { default as BookingsIcon } from "@icons/bookings.svg";
export { default as BookingsCompleteIcon } from "@icons/bookings-complete.svg";

export { default as SingleIcon } from "@icons/single.svg";
export { default as DoubleIcon } from "@icons/double.svg";
export { default as GroupIcon } from "@icons/group.svg";
export { default as CorporateIcon } from "@icons/corporate.svg";
export { default as SessionMembersIcon } from "@icons/session-members.svg";

export { default as AssessmentIcon } from "@icons/assesment.svg";
export { default as HealthAssessmentsIcon } from "@icons/health-assesments.svg";
export { default as GoalsIcon } from "@icons/goals.svg";
export { default as BodyScaleIcon } from "@icons/body-scale.svg";
export { default as NutritionIcon } from "@icons/nutrition.svg";
export { default as TrainingIcon } from "@icons/training.svg";
export { default as NotesIcon } from "@icons/notes.svg";
export { default as AttachmentIcon } from "@icons/attachment.svg";

export { default as DirectionIcon } from "@icons/direction.svg";
export { default as FlagIcon } from "@icons/flag.svg";
export { default as PinIcon } from "@icons/pin.svg";
export { default as SendIcon } from "@icons/send.svg";
export { default as StarIcon } from "@icons/star.svg";
export { default as StarOutlineIcon } from "@icons/star-outline.svg";
export { default as DoubleCheckIcon } from "@icons/double-check.svg";
export { default as MoreIcon } from "@icons/more.svg";

// ── Adapter ───────────────────────────────────────────────────────────────────
// Komponen hasil react-native-svg-transformer menerima width/height, sedangkan
// tab bar & sebagian besar pemakaian di app memakai kontrak {size, color} ala
// heroicons. Adapter ini menyatukan keduanya supaya ikon Figma bisa dipasang di
// tempat yang sebelumnya memakai heroicons tanpa mengubah pemanggilnya.
import React from "react";
import type { SvgProps } from "react-native-svg";

export function svgIcon(Comp: React.FC<SvgProps>) {
  return function Icon({ size = 24, color }: { size?: number; color?: string }) {
    return <Comp width={size} height={size} color={color} />;
  };
}
