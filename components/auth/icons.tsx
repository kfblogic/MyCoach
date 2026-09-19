import React from "react";
import Svg, { Path, Circle, Rect } from "react-native-svg";
import { C } from "./AuthTokens";
import {
  LockSquareIcon as LockClosedIcon,
  RestartIcon as ArrowPathIcon,
  VerifiedIcon as ShieldCheckIcon,
  SearchIcon as MagnifyingGlassIcon,
  LocationIcon as MapPinIcon,
  CameraIconFigma as CameraIcon,
  CrossIcon as NoSymbolIcon,
  EyeIcon as EyeOutline,
  EyeOffIcon as EyeSlashIcon,
  BackIconFigma as ArrowLeftIcon,
} from "@lib/icons";

export const EyeIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <EyeOutline size={size} color={color} />
);

export const EyeOffIcon = ({ size = 20, color = C.textMuted }: { size?: number; color?: string }) => (
  <EyeSlashIcon size={size} color={color} />
);

// Brand mark, tidak ada padanan di heroicons — tetap custom SVG.
export const GoogleIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
    <Path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
    <Path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
    <Path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
  </Svg>
);

// Logo brand Apple — sama seperti Google, tidak ada di paket ikon Figma.
export const AppleIcon = ({ size = 18, color = "#FFFFFF" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" fill={color} />
  </Svg>
);

export const BackIcon = ({ size = 18, color = C.primary }: { size?: number; color?: string }) => (
  <ArrowLeftIcon size={size} color={color} />
);

// Icon custom hasil gambar tangan diganti react-native-heroicons (paket yang
// sudah dipakai di seluruh app) karena aset asli dari Figma tidak bisa
// di-export user — ini padanan visual terdekat, bukan re-create pixel-perfect.
export const LockQuestionIcon = ({ size = 64, color = C.primary }: { size?: number; color?: string }) => (
  <LockClosedIcon size={size} color={color} />
);

export const LockResetIcon = ({ size = 64, color = C.primary }: { size?: number; color?: string }) => (
  <ArrowPathIcon size={size} color={color} />
);

export const OtpVerifyIcon = ({ size = 72, color = C.primary }: { size?: number; color?: string }) => (
  <ShieldCheckIcon size={size} color={color} />
);

// Figma "Select Sign Up"/"Coach Profile Ready": figur orang mengangkat
// barbell — aset asli tidak bisa di-export, direplika manual pakai
// primitif react-native-svg supaya siluetnya cocok (bukan icon generik).
export const WeightlifterIcon = ({ size = 72, color = C.primary }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="4.2" r="2.1" fill={color} />
    <Rect x="1" y="9" width="3" height="6" rx="1" fill={color} />
    <Rect x="20" y="9" width="3" height="6" rx="1" fill={color} />
    <Rect x="3.6" y="11" width="16.8" height="2" rx="1" fill={color} />
    <Path
      d="M8.4 8.2C8.4 7.4 9.3 6.8 12 6.8s3.6.6 3.6 1.4v3.6c0 1-.3 1.8-.9 2.4l-.4 3.6c-.1.9-.8 1.6-1.7 1.6H10c-.9 0-1.6-.7-1.7-1.6l-.4-3.6c-.6-.6-.9-1.4-.9-2.4V8.2z"
      fill={color}
    />
  </Svg>
);

export const CoachReadyIcon = ({ size = 72, color = C.primary }: { size?: number; color?: string }) => (
  <WeightlifterIcon size={size} color={color} />
);

export const SearchIcon = ({ size = 18, color = C.textMuted }: { size?: number; color?: string }) => (
  <MagnifyingGlassIcon size={size} color={color} />
);

export const PinIcon = ({ size = 18, color = C.primary }: { size?: number; color?: string }) => (
  <MapPinIcon size={size} color={color} />
);

export const CameraFillIcon = ({ size = 32, color = C.textPrimary }: { size?: number; color?: string }) => (
  <CameraIcon size={size} color={color} />
);

export const NoSignIcon = ({ size = 16, color = C.textMuted }: { size?: number; color?: string }) => (
  <NoSymbolIcon size={size} color={color} />
);
