import { heroui } from "@heroui/react";

export default heroui({
  themes: {
    light: {
      colors: {
        background: "#eef2f8",
        foreground: "#0b1220",
        primary: {
          DEFAULT: "#0078d7",
          foreground: "#ffffff",
        },
        focus: "#0078d7",
      },
    },
    dark: {
      colors: {
        background: "#05070d",
        foreground: "#f4f7fb",
        primary: {
          DEFAULT: "#0078d7",
          foreground: "#ffffff",
        },
        focus: "#4fc3f7",
      },
    },
  },
});
