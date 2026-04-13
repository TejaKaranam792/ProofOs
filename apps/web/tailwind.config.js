/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "sans-serif"],
        heading: ["Space Grotesk", "sans-serif"],
      },
      colors: {
        primary: "#7c3aed",
        "primary-light": "#a78bfa",
        "bg-primary": "#0a0a0f",
        "bg-secondary": "#0f0f1a",
        "bg-card": "#12121f",
        accent: {
          purple: "#7c3aed",
          blue: "#3b82f6",
          cyan: "#06b6d4",
          green: "#10b981",
          pink: "#ec4899",
        },
      },
      animation: {
        "border-flow": "borderAnimation 4s ease infinite",
        "pulse-dot": "pulse-green 2s ease-in-out infinite",
      },
      keyframes: {
        borderAnimation: {
          "0%, 100%": { backgroundPosition: "0% 50%" },
          "50%": { backgroundPosition: "100% 50%" },
        },
      },
    },
  },
  plugins: [],
};
