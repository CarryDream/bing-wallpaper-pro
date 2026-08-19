import { Card, CardBody } from "@heroui/react";
import { motion } from "framer-motion";
import { featureIcons } from "./icons/FeatureIcons";
import { useLang } from "../i18n/LangContext";

const container = {
  hidden: {},
  visible: {
    transition: { staggerChildren: 0.08 },
  },
};

const itemMotion = {
  hidden: { opacity: 0, y: 28 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

export default function Features() {
  const { t } = useLang();

  return (
    <section id="features" className="section-anchor mx-auto max-w-6xl px-6 py-24">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.35 }}
        transition={{ duration: 0.6 }}
        className="max-w-2xl"
      >
        <h2 className="font-display site-heading text-4xl tracking-tight sm:text-5xl">
          {t.features.title}
        </h2>
        <p className="site-body mt-4 text-lg leading-8">{t.features.subtitle}</p>
      </motion.div>

      <motion.div
        variants={container}
        initial="hidden"
        whileInView="visible"
        viewport={{ once: true, amount: 0.15 }}
        className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
      >
        {t.features.items.map((item, index) => {
          const Icon = featureIcons[index];
          return (
            <motion.div key={item.title} variants={itemMotion}>
              <Card className="feature-card glass-panel h-full border border-[var(--glass-border)] bg-transparent shadow-none">
                <CardBody className="gap-4 p-6">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/12 text-primary ring-1 ring-primary/20">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <h3 className="site-heading text-xl font-semibold">{item.title}</h3>
                    <p className="site-muted mt-2 text-sm leading-7">{item.description}</p>
                  </div>
                </CardBody>
              </Card>
            </motion.div>
          );
        })}
      </motion.div>
    </section>
  );
}
