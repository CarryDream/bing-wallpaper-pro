import { Button, Chip } from "@heroui/react";
import { motion } from "framer-motion";
import { GITHUB_REPO } from "../lib/github";
import { useLang } from "../i18n/LangContext";
import DownloadButton from "./DownloadButton";

const githubUrl = `https://github.com/${GITHUB_REPO}`;

export default function OpenSource() {
  const { t } = useLang();

  return (
    <section id="opensource" className="section-anchor mx-auto max-w-6xl px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.25 }}
        transition={{ duration: 0.65 }}
        className="glass-panel-strong overflow-hidden rounded-[2rem] border border-[var(--glass-border)] p-8 sm:p-12"
      >
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:items-center">
          <div>
            <h2 className="font-display site-heading text-4xl tracking-tight sm:text-5xl">
              {t.openSource.title}
            </h2>
            <p className="site-body mt-4 max-w-2xl text-lg leading-8">{t.openSource.subtitle}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <DownloadButton size="md" />
              <Button
                as="a"
                href={githubUrl}
                target="_blank"
                rel="noopener noreferrer"
                variant="flat"
                className="glass-panel"
              >
                {t.openSource.repo}
              </Button>
            </div>
          </div>

          <div className="glass-panel rounded-3xl p-6">
            <p className="site-faint text-sm uppercase tracking-[0.18em]">{t.openSource.stackTitle}</p>
            <div className="mt-4 flex flex-wrap gap-2">
              {t.openSource.stack.map((item) => (
                <Chip
                  key={item}
                  variant="flat"
                  className="border border-[var(--glass-border)] bg-[var(--glass-bg)] text-[var(--text-secondary)]"
                >
                  {item}
                </Chip>
              ))}
            </div>
            <p className="site-muted mt-6 text-sm">{t.openSource.license}</p>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
