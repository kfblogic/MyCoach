const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname)

// Figma icon assets ship as .svg. Metro treats .svg as a binary asset by
// default, so it must be moved from assetExts to sourceExts and run through
// react-native-svg-transformer to become a real React component.
config.transformer.babelTransformerPath = require.resolve("react-native-svg-transformer");
config.resolver.assetExts = config.resolver.assetExts.filter((ext) => ext !== "svg");
config.resolver.sourceExts = [...config.resolver.sourceExts, "svg"];
config.resolver.unstable_conditionNames = [
 'browser',
 'require',
 'react-native',
];

// react-native-maps has no web renderer; alias it to a stub so `expo start --web`
// can bundle screens that import it (map itself is native-only, unaffected).
// react-native-image-colors' web build pulls node-vibrant's ESM bundle, which contains a
// raw `import.meta` — a parse error in Metro's classic (non-module) web bundle that crashes
// the whole app before any code runs. Alias to a stub; the one call site already treats a
// failed getColors() as "unavailable" and skips its (non-essential) check.
const WEB_STUBS = {
  "react-native-maps": "components/stubs/react-native-maps.web.tsx",
  "react-native-image-colors": "components/stubs/react-native-image-colors.web.ts",
};

// wp()/hp() dari react-native-responsive-screen membesar ikut lebar layar penuh, jadi
// di tablet/iPad seluruh UI "ngezoom". Alias ke shim yang membatasi lebar/tinggi acuan
// + menerapkan pengaturan Ukuran Tampilan (lib/responsiveScreen.ts) — semua platform.
const RESPONSIVE_SHIM = path.resolve(__dirname, "lib/responsiveScreen.ts");

// Text bawaan RN diganti wrapper yang menerapkan "Ukuran Teks" user (lib/ScaledText.tsx).
// Hanya impor dari DALAM react-native yang dialihkan; wrapper sendiri mengimpor Text asli.
const SCALED_TEXT = path.resolve(__dirname, "lib/ScaledText.tsx");
const SCALED_MODAL = path.resolve(__dirname, "lib/ScaledModal.tsx");
const RN_DIR = path.sep + "node_modules" + path.sep + "react-native" + path.sep;

const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "react-native-responsive-screen") {
    return { type: "sourceFile", filePath: RESPONSIVE_SHIM };
  }
  if (
    /(^|\/)Text\/Text$/.test(moduleName) &&
    context.originModulePath &&
    context.originModulePath.includes(RN_DIR)
  ) {
    return { type: "sourceFile", filePath: SCALED_TEXT };
  }
  // Modal dilacak agar AppAlert bisa tampil inline di iOS (lib/ScaledModal.tsx).
  if (
    /(^|\/)Modal\/Modal$/.test(moduleName) &&
    context.originModulePath &&
    context.originModulePath.includes(RN_DIR)
  ) {
    return { type: "sourceFile", filePath: SCALED_MODAL };
  }
  if (platform === "web" && WEB_STUBS[moduleName]) {
    return {
      type: "sourceFile",
      filePath: path.resolve(__dirname, WEB_STUBS[moduleName]),
    };
  }
  return defaultResolveRequest
    ? defaultResolveRequest(context, moduleName, platform)
    : context.resolveRequest(context, moduleName, platform);
};

module.exports = withNativeWind(config, { input: './global.css' })