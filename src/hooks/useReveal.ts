import { useEffect } from 'react';

/**
 * Marks `[data-reveal]` elements with a `data-revealed` attribute as they enter the viewport
 * (scanline decode in CSS). An attribute, not a class: React rewrites `className` on re-render
 * (e.g. when the work filters change), which would wipe a class added here and hide the element again.
 */
export function useReveal(dependency: unknown) {
  useEffect(() => {
    const reveal = (element: Element) => element.setAttribute('data-revealed', '');
    const getPending = () => [...document.querySelectorAll<HTMLElement>('[data-reveal]:not([data-revealed])')];
    const elements = getPending();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) {
      elements.forEach(reveal);
      return undefined;
    }
    document.documentElement.classList.add('reveal-ready');

    const revealVisible = () => {
      const cutoff = window.innerHeight * 1.05;
      for (const element of getPending()) {
        const rect = element.getBoundingClientRect();
        if (rect.top <= cutoff) {
          reveal(element);
          observer.unobserve(element);
        }
      }
    };

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting && entry.boundingClientRect.top > window.innerHeight) continue;
        reveal(entry.target);
        observer.unobserve(entry.target);
      }
    }, { rootMargin: '0px 0px 40px 0px', threshold: 0.01 });

    elements.forEach((element) => observer.observe(element));
    revealVisible();

    let frame = 0;
    const scheduleCheck = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        revealVisible();
      });
    };

    window.addEventListener('scroll', scheduleCheck, { passive: true });
    window.addEventListener('resize', scheduleCheck);
    window.addEventListener('hashchange', scheduleCheck);

    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleCheck);
      window.removeEventListener('resize', scheduleCheck);
      window.removeEventListener('hashchange', scheduleCheck);
    };
  }, [dependency]);
}
