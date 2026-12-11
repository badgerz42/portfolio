import { useEffect } from 'react';

const targets = [
  '.hero-summary',
  '.section-header__copy p',
  '.section-header h2',
  '.edit-intro p:not(.eyebrow)',
  '.edit-intro h2',
  '.profile-facts dd',
  '.content-renderer :is(p,li,h2,h3)',
  '.content-hero__excerpt',
  '.project-title-shell h1',
].join(',');

// Measure the original text without splitting React nodes or changing line breaks.
function chooseWord(previous: string) {
  const choices: { node: Text; start: number; word: string }[] = [];
  for (const el of document.querySelectorAll(targets)) {
    const bounds = el.getBoundingClientRect();
    if (bounds.bottom < 0 || bounds.top > innerHeight || !bounds.width)
      continue;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      if (node.parentElement?.closest('a,button,code,[aria-hidden=true]'))
        continue;
      for (const m of (node.textContent || '').matchAll(
        /\b[a-zA-Z]{5,17}\b/g,
      )) {
        if (m[0] !== previous)
          choices.push({ node: node as Text, start: m.index!, word: m[0] });
      }
    }
  }
  const range = document.createRange();
  for (let tries = 0; choices.length && tries < 28; tries++) {
    const i = Math.floor(Math.random() * choices.length);
    const { node, start, word } = choices[i];
    choices[i] = choices[choices.length - 1];
    choices.pop();
    range.setStart(node, start);
    range.setEnd(node, start + word.length);
    const rects = range.getClientRects();
    if (rects.length !== 1) continue;
    const rect = rects[0],
      parent = node.parentElement!;
    if (
      rect.top < 12 ||
      rect.bottom > innerHeight - 12 ||
      rect.left < 6 ||
      rect.right > innerWidth - 6
    )
      continue;
    if (
      !parent.contains(
        document.elementFromPoint(
          rect.left + rect.width / 2,
          rect.top + rect.height / 2,
        ),
      )
    )
      continue;
    return { word, rect, style: getComputedStyle(parent) };
  }
}

export function WordSignal() {
  useEffect(() => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    canvas.className = 'word-signal';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:65';
    let timer = 0,
      frame = 0,
      lastScroll = -Infinity,
      previous = '';
    const clear = () => {
      cancelAnimationFrame(frame);
      canvas.remove();
    };
    const moving = () => {
      lastScroll = performance.now();
      clear();
    };
    function pulse() {
      const hit = chooseWord(previous);
      if (!hit) return false;
      const { rect, style, word } = hit;
      previous = word;
      const width = rect.width,
        height = rect.height,
        dpr = Math.min(devicePixelRatio, 2);
      canvas.width = Math.ceil((width + 20) * dpr);
      canvas.height = Math.ceil(height * dpr);
      Object.assign(canvas.style, {
        left: rect.left - 10 + 'px',
        top: rect.top + 'px',
        width: width + 20 + 'px',
        height: height + 'px',
      });
      const c = ctx!;
      c.scale(dpr, dpr);
      c.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      c.textBaseline = 'middle';
      const text =
        style.textTransform === 'uppercase' ? word.toUpperCase() : word;
      const scale = width / c.measureText(text).width;
      document.body.append(canvas);
      const start = performance.now();
      let step = -1;
      const paint = (now: number) => {
        const progress = (now - start) / 395;
        if (progress >= 1 || !window.getSelection()?.isCollapsed) {
          clear();
          return;
        }
        frame = requestAnimationFrame(paint);
        if (step === Math.floor(progress * 9)) return;
        step = Math.floor(progress * 9);
        c.clearRect(0, 0, width + 20, height);
        if (step === 4) return;
        const amount = step < 4 ? 1 : (0.6 * (9 - step)) / 4;
        for (let i = 0; i < 3; i++) {
          const y = height * (0.18 + i * 0.22 + Math.random() * 0.13);
          const h = Math.max(1, height * (0.055 + Math.random() * 0.105));
          const dx = (i % 2 ? -1 : 1) * amount * (2 + Math.random() * 5);
          c.fillStyle = 'rgba(3,6,5,.88)';
          c.fillRect(10, y, width, h);
          c.save();
          c.beginPath();
          c.rect(0, y, width + 20, h);
          c.clip();
          c.translate(10 + dx, 0);
          c.scale(scale, 1);
          c.fillStyle = i === 1 ? '#a6ff00' : style.color;
          c.fillText(text, 0, height * 0.51);
          c.restore();
          c.fillStyle = i === 1 ? '#d8e6e2' : '#a6ff00';
          for (let j = 0; j < 3; j++)
            c.fillRect(
              10 + Math.random() * width + dx,
              y,
              1 + Math.random() * 2,
              1,
            );
        }
      };
      paint(start);
      return true;
    }
    function tick() {
      if (document.hidden || reduce.matches) return;
      const quiet =
        performance.now() - lastScroll > 650 &&
        window.getSelection()?.isCollapsed &&
        !document.querySelector('[aria-modal=true],dialog[open],:fullscreen');
      timer = window.setTimeout(
        tick,
        quiet && pulse() ? 7500 + Math.random() * 8500 : 1800,
      );
    }
    const restart = () => {
      clearTimeout(timer);
      clear();
      if (!document.hidden && !reduce.matches)
        timer = window.setTimeout(tick, 2900 + Math.random() * 1500);
    };
    const events = new AbortController();
    const opts = { signal: events.signal };
    window.addEventListener('scroll', moving, {
      ...opts,
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', moving, opts);
    document.addEventListener('visibilitychange', restart, opts);
    reduce.addEventListener('change', restart, opts);
    restart();
    return () => {
      events.abort();
      clearTimeout(timer);
      clear();
    };
  }, []);
  return null;
}
