import {
  Navbar as HeroNavbar,
  NavbarBrand,
  NavbarContent,
  NavbarItem,
  Button,
} from "@heroui/react";
import { useEffect, useState } from "react";
import DownloadButton from "./DownloadButton";
import LangSwitch from "./LangSwitch";
import ThemeSwitch from "./ThemeSwitch";
import { GITHUB_REPO } from "../lib/github";
import { useLang } from "../i18n/LangContext";

const githubUrl = `https://github.com/${GITHUB_REPO}`;

export default function Navbar() {
  const { t } = useLang();
  const [scrolled, setScrolled] = useState(false);
  const [overHero, setOverHero] = useState(true);

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      setOverHero(y < window.innerHeight * 0.72);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const onDarkControls = overHero;

  return (
    <HeroNavbar
      maxWidth="xl"
      position="sticky"
      className={`fixed inset-x-0 top-0 z-50 border-b backdrop-blur-xl transition-all duration-300 ${
        overHero ? "nav-over-hero" : ""
      } ${scrolled ? "nav-scrolled shadow-[0_10px_30px_rgba(0,0,0,0.12)]" : "border-transparent"} ${
        scrolled && !overHero ? "border-[var(--section-border)]" : overHero && scrolled ? "border-white/10" : ""
      }`}
      style={{
        backgroundColor: scrolled
          ? overHero
            ? "rgba(8, 12, 22, 0.72)"
            : "var(--nav-scrolled-bg)"
          : "transparent",
      }}
    >
      <NavbarBrand className="gap-3">
        <img src="/logo.svg" alt="Bing Wallpaper Pro" className="h-9 w-9 rounded-xl" />
        <div className="flex flex-col leading-tight">
          <span className={`font-display text-lg tracking-tight ${overHero ? "text-white" : "site-heading"}`}>
            Bing 壁纸 Pro
          </span>
          <span className={`text-xs ${overHero ? "text-white/58" : "site-muted"}`}>Wallpaper Pro</span>
        </div>
      </NavbarBrand>

      <NavbarContent className="hidden gap-6 md:flex" justify="center">
        <NavbarItem>
          <a href="#features" className="nav-link text-sm">
            {t.nav.features}
          </a>
        </NavbarItem>
        <NavbarItem>
          <a href="#gallery" className="nav-link text-sm">
            {t.nav.gallery}
          </a>
        </NavbarItem>
        <NavbarItem>
          <a href="#opensource" className="nav-link text-sm">
            {t.nav.openSource}
          </a>
        </NavbarItem>
      </NavbarContent>

      <NavbarContent justify="end" className="gap-2">
        <NavbarItem className="hidden sm:flex">
          <LangSwitch compact onDark={onDarkControls} />
        </NavbarItem>
        <NavbarItem className="hidden sm:flex">
          <ThemeSwitch onDark={onDarkControls} />
        </NavbarItem>
        <NavbarItem className="hidden lg:flex">
          <Button
            as="a"
            href={githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            variant="flat"
            size="sm"
            className={onDarkControls ? "control-on-dark" : "glass-panel"}
          >
            {t.nav.github}
          </Button>
        </NavbarItem>
        <NavbarItem>
          <DownloadButton size="sm" showVersion={false} />
        </NavbarItem>
      </NavbarContent>
    </HeroNavbar>
  );
}
