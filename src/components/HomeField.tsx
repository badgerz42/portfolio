import { useEffect, useRef, useState } from 'react';
import { useDebug } from './SignalLayer';

export function HomeField() {
  const debug = useDebug();
  const ref = useRef<HTMLCanvasElement>(null);
  const [tag, stamp] = useState(0);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!;
    const reduced = matchMedia('(prefers-reduced-motion:reduce)');
    const ctrl = new AbortController(),
      opts = { signal: ctrl.signal };
    let w = 0,
      h = 0,
      raf = 0,
      last = 0,
      px = -500,
      py = -500;
    const field = Array.from({ length: 190 }, (_, i) => ({
      x: (i * 0.618034) % 1,
      y: ((i + 27) * 0.33759 + Math.sin(i * 37) * 0.13 + 1) % 1,
      phase: i * 17.24,
    }));
    function draw(time: number) {
      if (!reduced.matches) raf = requestAnimationFrame(draw);
      if (time - last < 65 && !reduced.matches) return;
      last = time;
      ctx.clearRect(0, 0, w, h);
      const t = reduced.matches ? 0 : time / 2200;
      const pts = field
        .slice(0, Math.min(190, Math.ceil((w * h) / 10000)))
        .map(({ x, y, phase }) => {
          const u = x * w + Math.sin(t + phase) * 9,
            v = y * h + Math.cos(t * 0.7 + phase) * 6;
          const k = Math.max(0, 1 - Math.hypot(u - px, v - py) / 235);
          return [u + (px - u) * k * 0.19, v + (py - v) * k * 0.19, k];
        });
      ctx.fillStyle = '#beffbc';
      ctx.strokeStyle = '#83d7c9';
      ctx.lineWidth = 0.85;
      pts.forEach(([x, y, k], i) => {
        ctx.globalAlpha = (debug ? 0.53 : 0.22) + k * 0.25;
        if (i % 6 === 0) {
          ctx.fillRect(x - 3, y, 7, 1);
          ctx.fillRect(x, y - 3, 1, 7);
        } else ctx.fillRect(x, y, 1.6, 1.6);
        for (let j = 0; j < i; j++) {
          const [u, v] = pts[j],
            d = Math.hypot(u - x, v - y);
          if (d > 112 + k * 52) continue;
          ctx.globalAlpha = (debug ? 0.21 : 0.07) + k * 0.17;
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(u, v);
          ctx.stroke();
        }
      });
    }
    function resize() {
      cancelAnimationFrame(raf);
      w = canvas.width = innerWidth;
      h = canvas.height = innerHeight;
      last = -100;
      draw(performance.now());
    }
    resize();
    window.addEventListener('resize', resize, opts);
    reduced.addEventListener('change', resize, opts);
    window.addEventListener(
      'pointermove',
      (e) => {
        px = e.clientX;
        py = e.clientY;
      },
      opts,
    );
    let timer = 0,
      off = 0;
    function graffiti() {
      if (reduced.matches || document.hidden) return;
      stamp(1 + Math.floor(Math.random() * 3));
      clearTimeout(off);
      off = window.setTimeout(() => stamp(0), 3200);
    }
    function schedule() {
      timer = window.setTimeout(
        () => {
          graffiti();
          schedule();
        },
        (debug ? 13000 : 33000) + Math.random() * 24000,
      );
    }
    schedule();
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          e.key.toLowerCase() === 'b' &&
          !e.repeat &&
          !e.ctrlKey &&
          !e.metaKey &&
          !e.altKey &&
          !(e.target as HTMLElement)?.closest(
            'input,textarea,select,[contenteditable]',
          )
        )
          graffiti();
      },
      opts,
    );
    // Fire on press so the browser retains native link navigation and modifier keys.
    const pulse = (e: PointerEvent | KeyboardEvent) => {
      if (reduced.matches || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey)
        return;
      const a = (e.target as Element).closest<HTMLAnchorElement>(
        '.work-tile > a,.archive__row',
      );
      if (!a) return;
      const r = a.getBoundingClientRect();
      const x = 'clientX' in e ? e.clientX : r.left + r.width / 2,
        y = 'clientY' in e ? e.clientY : r.top + r.height / 2;
      const dx = x > w * 0.5 ? -1 : 1,
        dy = y > h * 0.55 ? -1 : 1;
      const path = document.createElementNS(
        'http://www.w3.org/2000/svg',
        'path',
      );
      path.setAttribute(
        'd',
        `M${x} ${y}h${dx * 38}l${dx * 46} ${dy * 46}H${dx > 0 ? w : 0}`,
      );
      path.setAttribute('pathLength', '1');
      const svg = document.createElementNS(path.namespaceURI!, 'svg');
      svg.setAttribute('class', 'link-pulse');
      svg.setAttribute('aria-hidden', 'true');
      svg.append(path);
      document.body.append(svg);
      a.classList.add('transmitting');
      window.setTimeout(() => {
        svg.remove();
        a.classList.remove('transmitting');
      }, 290);
    };
    window.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button === 0) pulse(e);
      },
      opts,
    );
    window.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Enter' && !e.repeat) pulse(e);
      },
      opts,
    );
    return () => {
      ctrl.abort();
      clearTimeout(timer);
      clearTimeout(off);
      cancelAnimationFrame(raf);
    };
  }, [debug]);
  return (
    <>
      <svg
        width="0"
        height="0"
        style={{ position: 'absolute' }}
        aria-hidden="true"
      >
        <filter id="rgb-shift" colorInterpolationFilters="sRGB">
          <feOffset in="SourceGraphic" dx="-4" result="left" />
          <feColorMatrix
            in="left"
            values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0"
            result="red"
          />
          <feOffset in="SourceGraphic" dx="3" result="right" />
          <feColorMatrix
            in="right"
            values="0 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 1 0"
            result="cyan"
          />
          <feBlend in="red" in2="cyan" mode="screen" />
        </filter>
      </svg>
      <canvas className="home-field" ref={ref} aria-hidden="true" />
      {tag > 0 && (
        <svg
          aria-hidden="true"
          className={'rabbit-ink tag-' + tag}
          viewBox="0 0 152 108"
        >
          <g
            stroke="currentColor"
            fill="none"
            strokeWidth="4"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path
              fill="#060808"
              d="M56 50C41 26 44 6 50 7Q60 8 68 42Q75 1 88 6Q98 13 83 46Q110 61 88 82Q67 96 42 79Q27 64 56 50Z"
            />
            <path d="M53 59l9 8m-9 0 10-10m14 0 7 8m-8 0 9-10M62 75l5-3 5 2M42 84l-5 12m14-9-3 6M28 52l-12-5m18-6-6-9" />
            {tag === 1 ? (
              <path d="M105 64q32-8 33-44l-9 13m9-14 7 15" />
            ) : tag === 2 ? (
              <path d="M98 79l20-31-3 13 22-18-33 42" />
            ) : (
              <path d="M102 38l4-16 9 10 8-18 4 17 11-7-8 16Z" />
            )}
            <path d="M19 97Q73 83 124 90L72 99" strokeWidth="2" />
          </g>
        </svg>
      )}
    </>
  );
}
