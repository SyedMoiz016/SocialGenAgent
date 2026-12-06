/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#071426",
        ink: "#0B1B31",
        panel: "rgba(12, 27, 49, 0.72)",
        line: "rgba(148, 163, 184, 0.16)",
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "Segoe UI", "sans-serif"],
      },
      boxShadow: {
        glow: "0 24px 80px rgba(168, 85, 247, 0.22)",
        soft: "0 16px 48px rgba(2, 8, 23, 0.38)",
      },
      backgroundImage: {
        "accent-gradient": "linear-gradient(135deg, #8B5CF6 0%, #EC4899 100%)",
        "subtle-grid":
          "linear-gradient(rgba(148, 163, 184, 0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(148, 163, 184, 0.07) 1px, transparent 1px)",
      },
    },
  },
  plugins: [],
};
