import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        surface: {
          0: "#000000",
          1: "#0D0D0D",
          2: "#141414",
          3: "#1A1A1A",
          4: "#262626",
        },
        stroke: {
          DEFAULT: "rgba(255,255,255,0.08)",
          hover: "rgba(255,255,255,0.15)",
          active: "rgba(255,255,255,0.25)",
        },
        label: {
          1: "#FFFFFF",
          2: "rgba(255,255,255,0.6)",
          3: "rgba(255,255,255,0.4)",
          4: "rgba(255,255,255,0.2)",
        },
        green: { DEFAULT: "#10b981", muted: "#059669", dim: "rgba(16,185,129,0.12)" },
        red: { DEFAULT: "#ef4444", muted: "#dc2626", dim: "rgba(239,68,68,0.12)" },
        blue: { DEFAULT: "#3b82f6", muted: "#2563eb", dim: "rgba(59,130,246,0.10)" },
        yellow: { DEFAULT: "#f59e0b", dim: "rgba(245,158,11,0.10)" },
        purple: { DEFAULT: "#8b5cf6", dim: "rgba(139,92,246,0.10)" },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "monospace"],
      },
      fontSize: {
        "2xs": ["0.65rem", { lineHeight: "0.9rem" }],
        "base": ["1rem", { lineHeight: "1.5" }],
        "lg": ["1.125rem", { lineHeight: "1.75" }],
        "xl": ["1.25rem", { lineHeight: "1.75" }],
        "2xl": ["1.5rem", { lineHeight: "2" }],
        "3xl": ["1.875rem", { lineHeight: "2.25" }],
        "4xl": ["2.25rem", { lineHeight: "2.5" }],
      },
      borderRadius: {
        sm: "8px",
        DEFAULT: "12px",
        md: "24px",
        lg: "32px",
        xl: "48px",
        full: "9999px",
      },
      backgroundImage: {
        "hero-glow": "radial-gradient(circle at 50% 10%, rgba(255,255,255,0.08), transparent 50%)",
        "card-glow": "radial-gradient(circle at 10% 10%, rgba(255,255,255,0.05), transparent 40%)",
        "radial-dark": "radial-gradient(circle at 50% 0%, rgba(255,255,255,0.03), transparent 60%)",
      },
    },
  },
  plugins: [],
};

export default config;
