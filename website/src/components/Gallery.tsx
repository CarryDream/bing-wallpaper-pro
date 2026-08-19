import { Card, CardBody } from "@heroui/react";
import { motion } from "framer-motion";
import { wallpapers } from "../data/wallpapers";
import { useLang } from "../i18n/LangContext";

export default function Gallery() {
  const { lang, t } = useLang();

  return (
    <section id="gallery" className="section-anchor mx-auto max-w-6xl px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.6 }}
        className="max-w-2xl"
      >
        <h2 className="font-display site-heading text-4xl tracking-tight sm:text-5xl">
          {t.gallery.title}
        </h2>
        <p className="site-body mt-4 text-lg leading-8">{t.gallery.subtitle}</p>
      </motion.div>

      <div className="mt-12 columns-1 gap-5 sm:columns-2 lg:columns-3">
        {wallpapers.map((wallpaper, index) => {
          const title = lang === "zh" ? wallpaper.titleZh : wallpaper.titleEn;
          return (
            <motion.div
              key={wallpaper.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, delay: index * 0.06 }}
              className="mb-5 break-inside-avoid"
            >
              <Card className="gallery-card glass-panel overflow-hidden border border-[var(--glass-border)] bg-transparent shadow-none">
                <CardBody className="gap-0 p-0">
                  <div className="overflow-hidden">
                    <img
                      src={wallpaper.file}
                      alt={title}
                      className="gallery-image w-full object-cover transition duration-500 ease-out"
                      loading="lazy"
                    />
                  </div>
                  <div className="p-4">
                    <p className="site-heading font-medium">{title}</p>
                    <p className="site-muted mt-1 text-sm">{wallpaper.copyright}</p>
                  </div>
                </CardBody>
              </Card>
            </motion.div>
          );
        })}
      </div>

      <p className="site-faint mt-8 text-center text-sm">{t.gallery.credit}</p>
    </section>
  );
}
