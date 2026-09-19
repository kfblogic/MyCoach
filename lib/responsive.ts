import { Dimensions } from "react-native";
import { getDisplayFactor } from "./displayScale";

/**
 * Reference width used to clamp scaling. Phones are almost always narrower than
 * this, so on a phone `cw()` behaves exactly like `wp()`. On tablets the clamp
 * kicks in so font sizes and paddings stop growing with the screen.
 *
 * Same technique already proven in `app/trainer/index.tsx` — promoted here so
 * every customer screen uses one rule instead of re-deriving it.
 */
export const REF_WIDTH = 480;

/** Clamped width-percentage. Use for fontSize, icon size, padding, gap. */
export function cw(percent: number): number {
  return (Math.min(Dimensions.get("window").width, REF_WIDTH) * percent * getDisplayFactor()) / 100;
}
