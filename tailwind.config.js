/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: [
    "./app/*.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
    "./app/**/**/*.{js,jsx,ts,tsx}",
    "./components/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        gold0: "#E7CA66",
        gold1: "#C79B44",
        gold2: "#BA8D3A",
        coal: "#0a0a0a",
        coalDark: "#000000",
      },
      fontFamily: {
        moul: ["Moul_400Regular"],
      },
    },
  },
  plugins: [],
};
