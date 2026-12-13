import type { Config } from "tailwindcss";

// Design tokens from the Veyno design canvas.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ground: "#F6F5F2",
        ink: { DEFAULT: "#17191E", soft: "#2B2F37", muted: "#3D424D", subtle: "#5A606B" },
        line: { DEFAULT: "#E6E4DF", strong: "#D5D3CD", soft: "#EFEDE8" },
        blood: { DEFAULT: "#A11D26", dark: "#7F1219", tint: "#FBECEC" },
        critical: { bg: "#FDE2E2", fg: "#8F1219", tile: "#A11D26" },
        urgent: { bg: "#FFE7D1", fg: "#8A3208", tile: "#B4470F" },
        standard: { bg: "#DCE7FD", fg: "#1E3A8A", tile: "#1E4FD8" },
        ok: { bg: "#DCFCE7", fg: "#14532D", solid: "#166534" },
        neutral: { bg: "#EEF0F2", fg: "#3F4650" },
        warn: { bg: "#FFF6E5", fg: "#6B3E05" },
        info: { bg: "#E8EEFB", fg: "#1E3A8A" },
      },
      fontFamily: {
        display: ['"Bricolage Grotesque"', '"Segoe UI"', "system-ui", "sans-serif"],
        sans: ['"Public Sans"', '"Segoe UI"', "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
