import { Button, Chip } from "@heroui/react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { heroWallpapers } from "../data/wallpapers";
import { GITHUB_REPO } from "../lib/github";
import { useLang } from "../i18n/LangContext";
import DownloadButton from "./DownloadButton";
import LangSwitch from "./LangSwitch";
import ThemeSwitch from "./ThemeSwitch";

const githubUrl = `https://github.com/${GITHUB_REPO}`;

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

export default function Hero() {
  const { lang, t } = useLang();
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % heroWallpapers.length);
    }, 8000);
    return () => window.clearInterval(timer);
  }, []);

  const current = heroWallpapers[activeIndex];
  const title = lang === "zh" ? current.titleZh : current.titleEn;

  return (
    <section className="hero-zone relative min-h-screen overflow-hidden pt-20">
      {heroWallpapers.map((wallpaper, index) => (
        <div
          key={wallpaper.id}
          className="hero-bg absolute inset-0 overflow-hidden"
          style={{ opacity: index === activeIndex ? 1 : 0 }}
        >
          <img
            src={wallpaper.file}
            alt={lang === "zh" ? wallpaper.titleZh : wallpaper.titleEn}
            className="hero-bg-image h-full w-full object-cover"
          />
        </div>
      ))}

      <div className="hero-overlay absolute inset-0" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col justify-center px-6 py-16">
        <motion.div
          initial="hidden"
          animate="visible"
          className="mb-6 flex flex-wrap items-center gap-3 sm:hidden"
        >
          <LangSwitch compact onDark />
          <ThemeSwitch onDark />
        </motion.div>

        <motion.div custom={0.1} variants={fadeUp} initial="hidden" animate="visible">
          <Chip variant="flat" className="hero-glass mb-6 w-fit text-white/92">
            {t.hero.badge}
          </Chip>
        </motion.div>

        <motion.h1
          custom={0.2}
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="font-display hero-title max-w-4xl text-5xl leading-[1.08] sm:text-6xl lg:text-7xl"
        >
          {t.hero.title}
        </motion.h1>

        <motion.p
          custom={0.32}
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="hero-text mt-6 max-w-2xl text-lg leading-8 sm:text-xl"
        >
          {t.hero.subtitle}
        </motion.p>

        <motion.div
          custom={0.44}
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="mt-10 flex flex-wrap items-center gap-4"
        >
          <DownloadButton />
          <Button
            as="a"
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="bordered"
            size="lg"
            className="border-white/30 text-white transition hover:border-white/55 hover:bg-white/10"
          >
            {t.hero.viewGithub}
          </Button>
        </motion.div>

        <motion.div
          custom={0.56}
          variants={fadeUp}
          initial="hidden"
          animate="visible"
          className="hero-glass mt-auto max-w-xl rounded-2xl p-4 sm:mt-16"
        >
          <p className="hero-muted text-xs uppercase tracking-[0.18em]">{t.hero.wallpaperCredit}</p>
          <motion.p
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="mt-2 font-medium text-white"
          >
            {title}
          </motion.p>
          <p className="hero-muted mt-1 text-sm">{current.copyright}</p>

          <div className="mt-4 flex items-center gap-2">
            {heroWallpapers.map((wallpaper, index) => (
              <button
                key={wallpaper.id}
                type="button"
                aria-label={`Wallpaper ${index + 1}`}
                onClick={() => setActiveIndex(index)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === activeIndex
                    ? "w-8 bg-primary"
                    : "w-3 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  );
}
