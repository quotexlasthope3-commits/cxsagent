import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: "var(--bg-canvas)",
        surface: "var(--bg-surface)",
        "surface-raised": "var(--bg-surface-raised)",
        "border-subtle": "var(--border-subtle)",
        "border-default": "var(--border-default)",
        "text-primary": "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted": "var(--text-muted)",
        accent: "var(--accent-primary)",
        "accent-hover": "var(--accent-primary-hover)",
        success: "var(--accent-success)",
        warning: "var(--accent-warning)",
        error: "var(--accent-error)",
        info: "var(--accent-info)"
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"]
      },
      borderRadius: {
        btn: "6px",
        card: "10px",
        modal: "12px",
        bubble: "8px"
      },
      boxShadow: {
        float: "0 4px 16px rgba(0,0,0,0.35)"
      },
      fontSize: {
        display: ["56px", { lineHeight: "1.05", fontWeight: "600", letterSpacing: "-0.01em" }],
        h1: ["32px", { lineHeight: "1.2", fontWeight: "600", letterSpacing: "-0.01em" }],
        h2: ["20px", { lineHeight: "1.3", fontWeight: "600" }],
        body: ["15px", { lineHeight: "1.5" }],
        meta: ["13px", { lineHeight: "1.4" }],
        code: ["13px", { lineHeight: "1.6" }]
      },
      transitionTimingFunction: {
        "out-ui": "cubic-bezier(0.16, 1, 0.3, 1)"
      }
    }
  },
  plugins: []
};

export default config;
