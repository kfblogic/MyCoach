import { useWindowDimensions } from "react-native";

export function useScreenSize() {
  const { width } = useWindowDimensions();
  const isTablet = width > 768;
  return { isTablet, width };
}
