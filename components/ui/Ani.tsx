import React, { useEffect, useRef } from "react";
import { Animated, Easing, View, ViewProps, ViewStyle } from "react-native";

type AnimatedContainerProps = ViewProps & {
  style?: any;
  className?: string;
  children?: React.ReactNode;
};

export function AnimatedContainer({ style, className, children, ...rest }: AnimatedContainerProps) {
  return (
    <Animated.View style={style} {...rest}>
      <View className={className}>{children}</View>
    </Animated.View>
  );
}

/** Fade + slide dari bawah */
export function useFadeSlide(delay = 0, fromY = 20, duration = 420): ViewStyle {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(fromY)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration, delay, useNativeDriver: true }),
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, duration, opacity, translateY]);

  return { opacity, transform: [{ translateY }] } as any;
}

/** Pop-in (scale) + fade */
export function usePopIn(delay = 0, fromScale = 0.9, duration = 380): ViewStyle {
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(fromScale)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration, delay, useNativeDriver: true }),
      Animated.spring(scale, {
        toValue: 1,
        delay,
        speed: 14,
        bounciness: 6,
        useNativeDriver: true,
      }),
    ]).start();
  }, [delay, duration, opacity, scale]);

  return { opacity, transform: [{ scale }] } as any;
}
