import { Button, Chip } from "@heroui/react";
import { motion } from "framer-motion";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { heroWallpapers } from "../data/wallpapers";
import { GITHUB_REPO } from "../lib/github";
import { useLang } from "../i18n/LangContext";
import DownloadButton from "./DownloadButton";
import LangSwitch from "./LangSwitch";
import ThemeSwitch from "./ThemeSwitch";

const githubUrl = `https://github.com/${GITHUB_REPO}`;
const SLIDE_COUNT = heroWallpapers.length;
const LOCK_PX = 10;
const COMMIT_PX = 72;
const AUTOPLAY_MS = 8000;

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: (delay: number) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] },
  }),
};

function wrapIndex(index: number) {
  return (index + SLIDE_COUNT) % SLIDE_COUNT;
}

function isInteractive(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest("a, button, input, textarea, select, [role='button']"));
}

export default function Hero() {
  const { lang, t } = useLang();
  const sectionRef = useRef<HTMLElement>(null);
  const dragRef = useRef({
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    locked: false,
    ignored: false,
  });
  const snapTimerRef = useRef<number | null>(null);
  const fadeTimerRef = useRef<number | null>(null);
  const widthRef = useRef(typeof window === "undefined" ? 1280 : window.innerWidth);
  const slidingRef = useRef(false);

  const [activeIndex, setActiveIndex] = useState(0);
  const [dragX, setDragX] = useState(0);
  const [peekIndex, setPeekIndex] = useState<number | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSnapping, setIsSnapping] = useState(false);
  const [fadeEnabled, setFadeEnabled] = useState(true);
  const [kenBurns, setKenBurns] = useState(true);

  const sliding = isDragging || isSnapping;
  slidingRef.current = sliding;

  const disableFadeBriefly = useCallback(() => {
    setFadeEnabled(false);
    if (fadeTimerRef.current !== null) {
      window.clearTimeout(fadeTimerRef.current);
    }
    setKenBurns(false);
    fadeTimerRef.current = window.setTimeout(() => {
      setFadeEnabled(true);
    }, 80);
  }, []);

  const goTo = useCallback(
    (index: number) => {
      disableFadeBriefly();
      setActiveIndex(wrapIndex(index));
      setDragX(0);
      setPeekIndex(null);
      setIsDragging(false);
      setIsSnapping(false);
    },
    [disableFadeBriefly],
  );

  useEffect(() => {
    if (sliding) return;
    const timer = window.setInterval(() => {
      if (slidingRef.current) return;
      setKenBurns(true);
      setActiveIndex((index) => wrapIndex(index + 1));
    }, AUTOPLAY_MS);
    return () => window.clearInterval(timer);
  }, [sliding]);

  useEffect(() => {
    const updateWidth = () => {
      widthRef.current = sectionRef.current?.offsetWidth ?? window.innerWidth;
    };
    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => {
      window.removeEventListener("resize", updateWidth);
      if (snapTimerRef.current !== null) {
        window.clearTimeout(snapTimerRef.current);
      }
      if (fadeTimerRef.current !== null) {
        window.clearTimeout(fadeTimerRef.current);
      }
    };
  }, []);

  const finishDrag = useCallback(
    (offset: number) => {
      const width = sectionRef.current?.offsetWidth ?? window.innerWidth;
      const threshold = Math.min(COMMIT_PX, width * 0.16);
      const nextOffset = offset < -threshold ? -width : offset > threshold ? width : 0;
      const peek = offset === 0 ? null : wrapIndex(activeIndex + (offset < 0 ? 1 : -1));

      setIsDragging(false);
      setIsSnapping(true);
      setPeekIndex(peek);
      setDragX(nextOffset);

      snapTimerRef.current = window.setTimeout(() => {
        disableFadeBriefly();
        if (nextOffset < 0) {
          setActiveIndex((index) => wrapIndex(index + 1));
        } else if (nextOffset > 0) {
          setActiveIndex((index) => wrapIndex(index - 1));
        }
        setDragX(0);
        setPeekIndex(null);
        setIsSnapping(false);
      }, 380);
    },
    [activeIndex, disableFadeBriefly],
  );

  const onPointerDown = (event: PointerEvent<HTMLElement>) => {
    if (event.button !== 0 || isSnapping) return;
    if (isInteractive(event.target)) return;

    dragRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: 0,
      locked: false,
      ignored: false,
    };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId || drag.ignored || isSnapping) return;

    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;

    if (!drag.locked) {
      if (Math.abs(dx) < LOCK_PX && Math.abs(dy) < LOCK_PX) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag.ignored = true;
        return;
      }
      drag.locked = true;
      setIsDragging(true);
      sectionRef.current?.setPointerCapture(event.pointerId);
    }

    event.preventDefault();
    drag.lastX = dx;
    setPeekIndex(wrapIndex(activeIndex + (dx < 0 ? 1 : -1)));
    setDragX(dx);
  };

  const onPointerUp = (event: PointerEvent<HTMLElement>) => {
    const drag = dragRef.current;
    if (drag.pointerId !== event.pointerId) return;

    const offset = drag.locked ? drag.lastX : 0;
    drag.pointerId = -1;
    drag.locked = false;
    drag.ignored = false;

    if (sectionRef.current?.hasPointerCapture(event.pointerId)) {
      sectionRef.current.releasePointerCapture(event.pointerId);
    }

    if (offset !== 0) {
      finishDrag(offset);
    } else {
      setIsDragging(false);
      setDragX(0);
      setPeekIndex(null);
    }
  };

  return (
    <section
      ref={sectionRef}
      className={`hero-zone relative min-h-screen overflow-hidden pt-20 ${isDragging ? "is-dragging" : ""}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <div className="absolute inset-0 overflow-hidden">
        {peekIndex !== null && (
          <div
            className={`hero-slide absolute inset-0 ${isSnapping ? "is-snapping" : ""}`}
            style={{
              transform: `translate3d(${
                dragX + (peekIndex === wrapIndex(activeIndex + 1) ? widthRef.current : -widthRef.current)
              }px, 0, 0)`,
            }}
          >
            <img
              src={heroWallpapers[peekIndex].file}
              alt={lang === "zh" ? heroWallpapers[peekIndex].titleZh : heroWallpapers[peekIndex].titleEn}
              className="h-full w-full object-cover"
              draggable={false}
            />
          </div>
        )}

        {heroWallpapers.map((wallpaper, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={wallpaper.id}
              className={`absolute inset-0 overflow-hidden ${
                sliding && isActive
                  ? `hero-slide ${isSnapping ? "is-snapping" : ""}`
                  : `hero-bg ${fadeEnabled && !sliding ? "is-fading" : ""}`
              }`}
              style={
                sliding
                  ? isActive
                    ? { transform: `translate3d(${dragX}px, 0, 0)`, opacity: 1 }
                    : { opacity: 0 }
                  : { opacity: isActive ? 1 : 0 }
              }
            >
              <img
                src={wallpaper.file}
                alt={lang === "zh" ? wallpaper.titleZh : wallpaper.titleEn}
                className={`h-full w-full object-cover ${kenBurns && !sliding ? "hero-bg-image" : ""}`}
                draggable={false}
              />
            </div>
          );
        })}
      </div>

      <div className="hero-overlay absolute inset-0" />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-5rem)] max-w-6xl flex-col justify-center px-6 pb-24 pt-16">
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
          className="font-display max-w-3xl"
        >
          <span className="hero-title-lead block text-[1.65rem] leading-snug sm:text-3xl">
            {t.hero.titleLead}
          </span>
          <span className="hero-title mt-2 block text-4xl leading-tight sm:text-5xl lg:text-[3.5rem]">
            {t.hero.titleMain}
          </span>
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
      </div>

      <div className="absolute inset-x-0 bottom-7 z-10 sm:bottom-9">
        <div className="mx-auto flex max-w-6xl justify-end px-6">
          <div className="flex items-center gap-2">
            {heroWallpapers.map((wallpaper, index) => (
              <button
                key={wallpaper.id}
                type="button"
                aria-label={`Wallpaper ${index + 1}`}
                onClick={() => goTo(index)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  index === activeIndex ? "w-8 bg-primary" : "w-3 bg-white/40 hover:bg-white/70"
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
