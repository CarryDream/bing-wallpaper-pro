import { motion } from "framer-motion";
import { useLang } from "../i18n/LangContext";
import { useTheme } from "../theme/ThemeContext";

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
      <path
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" className="h-4 w-4" aria-hidden="true">
      <path
        d="M20 14.5A8.5 8.5 0 0 1 9.5 4 7 7 0 1 0 20 14.5Z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface ThemeSwitchProps {
  onDark?: boolean;
}

export default function ThemeSwitch({ onDark = false }: ThemeSwitchProps) {
  const { theme, toggleTheme } = useTheme();
  const { t } = useLang();
  const isDark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? t.themeSwitch.toLight : t.themeSwitch.toDark}
      className={`theme-toggle group relative flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-xl transition hover:border-primary/40 hover:text-primary ${
        onDark
          ? "control-on-dark hover:text-white"
          : "border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--text-secondary)]"
      }`}
    >
      <motion.span
        key={theme}
        initial={{ rotate: -30, opacity: 0, scale: 0.7 }}
        animate={{ rotate: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="flex items-center justify-center"
      >
        {isDark ? <SunIcon /> : <MoonIcon />}
      </motion.span>
    </button>
  );
}
