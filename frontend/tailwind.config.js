/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}"],
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: "#6C63FF", dark: "#4B44CC", light: "#8B85FF" },
        surface:  { DEFAULT: "#FFFFFF", alt: "#F4F3FF", muted: "#F8F7FF" },
        border:   { DEFAULT: "#E8E6FF", strong: "#D0CDFF" },
        tx:       { primary: "#1A1A2E", secondary: "#6B6B8A", muted: "#9E9EBD" },
        ok:       { DEFAULT: "#22C55E", bg: "#DCFCE7" },
        warn:     { DEFAULT: "#F59E0B", bg: "#FEF3C7" },
        bad:      { DEFAULT: "#EF4444", bg: "#FEE2E2" },
      },
      fontFamily: {
        sans:    ["'DM Sans'","system-ui","sans-serif"],
        display: ["'Manrope'","sans-serif"],
      },
      boxShadow: {
        card:  "0 1px 3px rgba(108,99,255,.06),0 4px 16px rgba(108,99,255,.06)",
        hover: "0 4px 24px rgba(108,99,255,.14)",
      },
    },
  },
  plugins: [],
};
