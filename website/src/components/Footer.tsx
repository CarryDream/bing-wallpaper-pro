import { useLang } from "../i18n/LangContext";

export default function Footer() {
  const { t } = useLang();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-[var(--section-border)] px-6 py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-4 text-sm site-muted sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="site-heading font-medium">{t.footer.tagline}</p>
          <p className="mt-1">{t.footer.copyright.replace("{year}", String(year))}</p>
        </div>
        <p className="max-w-md text-right sm:text-left">{t.footer.wallpaperNotice}</p>
      </div>
    </footer>
  );
}
