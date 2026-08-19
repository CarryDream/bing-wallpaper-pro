import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HeroUIProvider } from "@heroui/react";
import App from "./App";
import { LangProvider } from "./i18n/LangContext";
import { ThemeProvider } from "./theme/ThemeContext";
import "./styles/globals.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HeroUIProvider>
      <ThemeProvider>
        <LangProvider>
          <main className="min-h-screen bg-background text-foreground transition-colors duration-300">
            <App />
          </main>
        </LangProvider>
      </ThemeProvider>
    </HeroUIProvider>
  </StrictMode>,
);
