import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type Theme = "light" | "dark";

export interface ThemeColors {
  gradient: [string, string, ...string[]];
  text: string;
  subtext: string;
  bg: string;
  accent: string;
  surface: string;
  surfaceAlt: string;
  surfaceMuted: string;
  border: string;
  input: string;
  placeholder: string;
  iconSurface: string;
  shadow: string;
}

export interface ThemeContextType {
  theme: Theme;
  colors: ThemeColors;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<Theme>("dark");

  useEffect(() => {
    const loadTheme = async () => {
      try {
        const savedTheme = await AsyncStorage.getItem("app_theme");
        if (savedTheme === "light" || savedTheme === "dark") {
          setThemeState(savedTheme);
        }
      } catch (error) {
        console.error("Failed to load theme from AsyncStorage:", error);
      }
    };
    loadTheme();
  }, []);

  const setTheme = async (newTheme: Theme) => {
    try {
      setThemeState(newTheme);
      await AsyncStorage.setItem("app_theme", newTheme);
    } catch (error) {
      console.error("Failed to save theme to AsyncStorage:", error);
    }
  };

  const toggleTheme = () => {
    const nextTheme = theme === "light" ? "dark" : "light";
    setTheme(nextTheme);
  };

  const colors: ThemeColors = {
    gradient:
      theme === "light"
        ? ["#FFFFFF", "#F7F7F7", "#EFEFEF"]
        : ["#000000", "#1C1B1B", "#0D0D0D"],
    text: theme === "light" ? "#0A0A0A" : "#FFFFFF",
    subtext: theme === "light" ? "#4B5563" : "#D1D5DB", // tailwind gray-600 vs gray-300
    bg: theme === "light" ? "#FFFFFF" : "#000000",
    accent: "#D6B24E",
    surface: theme === "light" ? "rgba(255,255,255,0.92)" : "#111111",
    surfaceAlt: theme === "light" ? "#F3F4F6" : "#1A1A1A",
    surfaceMuted: theme === "light" ? "#F9FAFB" : "#0D0D0D",
    border: theme === "light" ? "rgba(0,0,0,0.10)" : "rgba(231,202,102,0.20)",
    input: theme === "light" ? "#F9FAFB" : "#111111",
    placeholder: theme === "light" ? "#7C7257" : "#d3c49c",
    iconSurface: theme === "light" ? "rgba(240,240,240,0.9)" : "rgba(30,30,30,0.8)",
    shadow: theme === "light" ? "#9CA3AF" : "#000000",
  };

  return (
    <ThemeContext.Provider value={{ theme, colors, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
};
