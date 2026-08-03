// ponytail: web stub for react-native-image-colors — its web build pulls node-vibrant's
// ESM bundle which contains a raw `import.meta`, a hard parse error in Metro's classic
// (non-module) web bundle output that crashes the entire app before any code runs.
// getColors() always rejects; lib/verify/faceScanValidation.ts already treats that as
// "brightness check unavailable" and skips it, so no feature is lost.
export default {
  getColors: async () => {
    throw new Error("react-native-image-colors unavailable on web");
  },
};
