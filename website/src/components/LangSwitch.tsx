import { motion } from "framer-motion";
import { useLang } from "../i18n/LangContext";
import type { Lang } from "../i18n/types";

const options: Array<{ value: Lang; short: string; full: string }> = [
  { value: "zh", short: "中", full: "中文" },
  { value: "en", short: "EN", full: "English" },
];

interface LangSwitchProps {
  compact?: boolean;
  onDark?: boolean;
}

export default function LangSwitch({ compact = false, onDark = false }: LangSwitchProps) {
  const { lang, setLang } = useLang();

  return (
    <div
      className={`lang-switch relative inline-flex rounded-full border p-1 backdrop-blur-xl ${
        onDark ? "control-on-dark" : "border-[var(--glass-border)] bg-[var(--glass-bg)]"
      }`}
      role="group"
      aria-label="Language"
    >
      {options.map((option) => {
        const active = lang === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setLang(option.value)}
            className={`relative z-10 min-w-[2.75rem] rounded-full px-3 py-1.5 text-xs font-semibold tracking-wide transition-colors duration-300 ${
              active
                ? "text-primary-foreground"
                : onDark
                  ? "control-inactive"
                  : "text-[var(--text-muted)] hover:text-[var(--text-secondary)]"
            }`}
          >
            {active && (
              <motion.span
                layoutId={onDark ? "lang-switch-pill-dark" : "lang-switch-pill"}
                className="absolute inset-0 rounded-full bg-primary shadow-[0_8px_24px_rgba(0,120,215,0.35)]"
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
              />
            )}
            <span className="relative z-10">{compact ? option.short : option.full}</span>
          </button>
        );
      })}
    </div>
  );
}
