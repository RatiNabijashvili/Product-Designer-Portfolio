'use client';

import { useEffect, useLayoutEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { whenProjectLayoutReady } from '@/lib/project-layout-ready';

gsap.registerPlugin(ScrollTrigger);

const logos = [
  { src: '/Carousel-Logos/Carousel-Logo-1.svg', alt: 'Tetri Kvadrati', width: 113, height: 32 },
  { src: '/Carousel-Logos/Carousel-Logo-2.svg', alt: 'DwellUP', width: 94, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-3.svg', alt: 'Making Science Sweeft', width: 111, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-4.svg', alt: 'Hunnewell Cement', width: 106, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-5.svg', alt: 'Hapttic', width: 103, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-6.svg', alt: 'Credo Bank', width: 152, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-7.svg', alt: 'CityZen', width: 135, height: 16 },
  { src: '/Carousel-Logos/Carousel-Logo-8.svg', alt: 'Noxtton', width: 84, height: 24 },
  { src: '/Carousel-Logos/Carousel-Logo-9.svg', alt: 'XP UP', width: 24, height: 24 },
];

function LogoSet({ hidden = false }: { hidden?: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-12 pr-12 sm:gap-[120px] sm:pr-[120px]" aria-hidden={hidden}>
      {logos.map((logo) => (
        <div
          key={logo.src}
          className="flex h-8 shrink-0 items-center justify-center"
          style={{ width: `${logo.width}px` }}
        >
          <img
            src={logo.src}
            alt={hidden ? '' : logo.alt}
            className="h-5 w-auto object-contain sm:h-[var(--logo-height)]"
            style={{ '--logo-height': `${logo.height}px` } as React.CSSProperties}
          />
        </div>
      ))}
    </div>
  );
}

export function LogoCarousel() {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    let inView = false;
    const syncAnimation = () => {
      section.dataset.running = String(inView && !document.hidden);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      syncAnimation();
    });
    observer.observe(section);
    document.addEventListener('visibilitychange', syncAnimation);

    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', syncAnimation);
      delete section.dataset.running;
    };
  }, []);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    return whenProjectLayoutReady(() => {
      const ctx = gsap.context(() => {
        gsap.fromTo(
          section,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 1,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: section,
              start: 'top 85%',
              once: true,
            },
          }
        );
      }, section);

      return () => ctx.revert();
    });
  }, []);

  return (
    <section ref={sectionRef} data-section-reveal className="flex h-24 items-center bg-[#E4E4E4] sm:h-auto sm:block sm:py-10" aria-label="Selected client logos">
      <div className="logo-marquee-mask relative w-full overflow-hidden">
        <div className="logo-marquee-track flex w-max items-center">
          <LogoSet />
          <LogoSet hidden />
          <LogoSet hidden />
          <LogoSet hidden />
        </div>
      </div>
    </section>
  );
}
