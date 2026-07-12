// Figma Design Tokens — shared across Splash/Onboarding/SignIn/SignUp/OTP/etc.
export const C = {
  bg: "#0A0A0A",
  surface: "#1C1C1C",
  surfaceAlt: "#262626",
  border: "#404040",
  borderFocus: "#EFD36A",
  primary: "#EFD36A",
  primaryHover: "#C7B058",
  primarySurface: "#312E24",
  textPrimary: "#FFFFFF",
  textSecondary: "#9E9E9E",
  textMuted: "#757575",
  placeholder: "#757575",
  error: "#E56D61",
  errorSurface: "#302423",
  success: "#2AC659",
  successSurface: "#1D2D22",
  link: "#EFD36A",
  divider: "#262626",
  stepActive: "#EFD36A",
  stepInactive: "#404040",
};

// Font family keys must match the keys passed to useFonts() in app/_layout.tsx,
// not the Figma display name — RN resolves fontFamily by loaded-asset key.
export const F = {
  heading: "BebasNeue_400Regular",
  body: "OpenSauceOne_400Regular",
  bodyMedium: "OpenSauceOne_500Medium",
  bodySemiBold: "OpenSauceOne_600SemiBold",
};
