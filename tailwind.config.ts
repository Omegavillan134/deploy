import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

const adaptive = (name: string, light: string) => `rgb(var(--lms-${name}, ${light}) / <alpha-value>)`;
const palette = (name: string, shade: number) => {
  const hex = (colors as unknown as Record<string, Record<number, string>>)[name][shade];
  return hex.slice(1).match(/.{2}/g)!.map(value => parseInt(value, 16)).join(" ");
};
const statusColors = {
  red: { bg: "254 242 242", bg100: "254 226 226", text: "185 28 28", border: "252 165 165" },
  amber: { bg: "255 251 235", bg100: "254 243 199", text: "146 64 14", border: "252 211 77" },
  sky: { bg: "240 249 255", bg100: "224 242 254", text: "7 89 133", border: "125 211 252" },
  violet: { bg: "245 243 255", bg100: "237 233 254", text: "91 33 182", border: "196 181 253" },
  rose: { bg: "255 241 242", bg100: "255 228 230", text: "136 19 55", border: "253 164 175" },
};
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        forest: { 950: "#0d3311", 900: "#1b5e20", 800: "#2e7d32", 700: "#388e3c", 600: "#43a047" },
        mint: {
          50: adaptive("mint-50", "232 245 233"), 100: adaptive("mint-100", "200 230 201"),
          200: adaptive("mint-200", "165 214 167"), 300: adaptive("mint-300", "129 199 132"),
        },
        ink: { DEFAULT: adaptive("ink", "31 41 51"), soft: adaptive("ink-soft", "95 107 118") },
      },
      backgroundColor: {
        white: adaptive("surface", "255 255 255"),
        gray: { 100: adaptive("gray-bg", "243 244 246"), 300: adaptive("switch-off", "209 213 219") },
        slate: { 50: adaptive("gray-bg", "248 250 252"), 100: adaptive("gray-bg", "241 245 249") },
        ...Object.fromEntries(Object.entries(statusColors).map(([name, value]) => [name, {
          50: adaptive(`${name}-bg`, value.bg), 100: adaptive(`${name}-bg`, value.bg100),
        }])),
      },
      gradientColorStops: { white: adaptive("surface", "255 255 255") },
      textColor: {
        forest: {
          950: adaptive("forest-text", "13 51 17"), 900: adaptive("forest-text", "27 94 32"),
          800: adaptive("forest-text", "27 94 32"), 700: adaptive("forest-text", "46 125 50"),
          600: adaptive("forest-text", "46 125 50"),
        },
        gray: { 500: adaptive("muted", "107 114 128"), 700: adaptive("ink", "55 65 81") },
        slate: { 700: adaptive("ink-soft", "51 65 85") },
        ...Object.fromEntries(Object.keys(statusColors).map(name => [name,
          Object.fromEntries([600, 700, 800, 900, 950].map(shade => [shade, adaptive(`${name}-text`, palette(name, shade))])),
        ])),
      },
      borderColor: {
        mint: {
          50: adaptive("divider", "232 245 233"), 100: adaptive("border-soft", "200 230 201"),
          200: adaptive("mint-200", "165 214 167"), 300: adaptive("mint-300", "129 199 132"),
        },
        ...Object.fromEntries(Object.keys(statusColors).map(name => [name, {
        100: adaptive(`${name}-border`, palette(name, 100)), 200: adaptive(`${name}-border`, palette(name, 200)), 300: adaptive(`${name}-border`, palette(name, 300)),
        }])),
      },
      fontFamily: { sans: ["var(--font-inter)", "system-ui", "sans-serif"] },
      boxShadow: {
        card: "0 8px 30px rgba(27, 94, 32, 0.08)",
        float: "0 20px 60px rgba(27, 94, 32, 0.14)",
      },
      borderRadius: { xl2: "1.25rem" },
    },
  },
  plugins: [],
};
export default config;

