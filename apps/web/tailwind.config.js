/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: "#7C3AED",
        brand2: "#C026D3",
        vip: "#F5B301",
        premium: "#FF4D9D",
        ink: "#07060D",
        panel: "#0D0A17",
      },
      fontFamily: {
        sans: ["Manrope", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
        display: ["Space Grotesk", "Manrope", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 0 50px -12px rgba(124,58,237,.65)",
        gold: "0 0 50px -12px rgba(245,179,1,.5)",
      },
    },
  },
  plugins: [],
};
