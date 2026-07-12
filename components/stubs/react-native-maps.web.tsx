// ponytail: web stub for react-native-maps (no web renderer available) — unblocks
// Expo web bundling for testing unrelated screens; map screens render a placeholder on web.
import React from "react";
import { View, Text } from "react-native";

export const PROVIDER_GOOGLE = "google";

const Placeholder = (props: any) => (
  <View style={[{ backgroundColor: "#1C1C1C", alignItems: "center", justifyContent: "center" }, props.style]}>
    <Text style={{ color: "#9E9E9E" }}>Map tidak tersedia di web</Text>
    {props.children}
  </View>
);

export default Placeholder;
export const Marker = (props: any) => <>{props.children}</>;
export const Circle = () => null;
