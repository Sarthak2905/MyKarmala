"use client";

import { useEffect, useState } from "react";
import { MediaImage } from "@/components/shared/media-image";
import { site } from "@/lib/site";
import type { PublicSlide } from "@/types/home-slide";

const SECONDS = 5;

/**
 * The photo slider at the top of the home page, with the headline written over it.
 * The photos come from admin. Without any, the same headline sits on a plain coloured banner, so the top of the page never looks empty or broken.
 * It moves by itself every few seconds, stops while a finger or mouse is on it, and does not move at all for people who asked their device for less motion.
 */
export function HeroSlider({ slides }: { slides: PublicSlide[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), SECONDS * 1000);
    return () => window.clearInterval(timer);
  }, [count, paused]);

  const current = count ? index % count : 0;

  return (
    <section
      aria-label="करमाळ्यातील जाहिराती"
      aria-roledescription="carousel"
      className="relative isolate h-52 overflow-hidden bg-linear-to-br from-leaf-800 via-leaf-600 to-forest-500 sm:h-64 lg:h-80 lg:rounded-b-3xl"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      onTouchEnd={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {slides.map((s, i) => (
        <div key={s.id} aria-hidden={i !== current} className={`absolute inset-0 transition-opacity duration-700 ${i === current ? "opacity-100" : "opacity-0"}`}>
          <MediaImage src={s.image.url} alt={i === current ? s.title : ""} sizes="100vw" priority={i === 0} />
        </div>
      ))}
      <div className="absolute inset-0 bg-linear-to-r from-black/65 via-black/30 to-transparent" aria-hidden="true" />

      <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-center px-5 sm:px-8">
        <h1 className="max-w-xl text-3xl font-extrabold leading-tight text-white drop-shadow sm:text-5xl">
          {site.hero.title}{" "}
          <span className="block text-amber-300">{site.hero.accent}</span>
        </h1>
        <p className="mt-2 max-w-md text-sm font-medium text-white/95 drop-shadow sm:mt-3 sm:text-lg">{site.hero.line}</p>
      </div>

      {count > 1 && (
        <div className="absolute bottom-3 right-4 flex gap-2 sm:right-8">
          {slides.map((s, i) => (
            <button key={s.id} type="button" onClick={() => setIndex(i)} aria-label={`फोटो ${i + 1} पहा`} aria-current={i === current}
              className={`h-2.5 rounded-full transition-all ${i === current ? "w-6 bg-white" : "w-2.5 bg-white/55 hover:bg-white/80"}`} />
          ))}
        </div>
      )}
    </section>
  );
}