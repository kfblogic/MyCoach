// lib/responsiveScreen.ts
// Pengganti `react-native-responsive-screen` (di-alias lewat metro.config.js, jadi
// 70+ layar yang memakai wp()/hp() tidak perlu diedit).
//
// Masalah aslinya: wp()/hp() = persen dari LEBAR/TINGGI layar penuh. Di tablet &
// iPad semuanya membesar ikut layar -> tampilan "ngezoom" dan tidak informatif.
// Di sini lebar & tinggi acuan DIBATASI (`MAX_CONTENT_WIDTH` / `MAX_CONTENT_HEIGHT`),
// dan root layout memusatkan konten pada lebar yang sama. Di HP hasilnya identik
// dengan paket asli. Faktor "Ukuran Tampilan" user (lib/displayScale.ts) ikut dikali.
import { Dimensions } from "react-native";
import { getDisplayFactor } from "./displayScale";

/** Lebar kolom konten maksimum (dp). Dipakai juga root layout untuk memusatkan app di tablet. */
export const MAX_CONTENT_WIDTH = 560;
/** Tinggi acuan maksimum (dp) — HP tinggi ~930dp masih utuh, tablet dibatasi. */
export const MAX_CONTENT_HEIGHT = 940;

const parse = (v: number | string): number =>
  typeof v === "number" ? v : parseFloat(String(v).replace("%", "")) || 0;

export function widthPercentageToDP(percent: number | string): number {
  const w = Math.min(Dimensions.get("window").width, MAX_CONTENT_WIDTH);
  return (w * parse(percent) * getDisplayFactor()) / 100;
}

export function heightPercentageToDP(percent: number | string): number {
  const h = Math.min(Dimensions.get("window").height, MAX_CONTENT_HEIGHT);
  return (h * parse(percent) * getDisplayFactor()) / 100;
}

// API lain paket asli — tidak dipakai di repo, disediakan supaya alias aman.
export const listenOrientationChange = (_: unknown) => {};
export const removeOrientationListener = () => {};
