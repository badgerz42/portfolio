import { useEffect, useRef, useState } from 'react';
import { useDebug } from './SignalLayer';
import type { PortfolioProject } from '../data/projects';
import tracks from '../data/tile-tracks.json';

const notes: Record<string, string> = {
  'rewind-fish': '24 FPS / 9:16',
  'polar-bear-walk': '76 FUR ITERATIONS',
  'biotechglitch-neopop': 'MORPH LOOP',
  'dark-forest': 'GEOMETRY NODES',
  'f1r-live-video': 'POINT CLOUD',
  'night-of-the-living-dead-ltx-contest': 'LTX-2 / DWPOSE',
  'fugi-visualizer': 'WEB AUDIO API',
  'cat-walkman': 'SDXL / CONTROLNET',
  'daft-punk-cover-art': 'SDXL / PHOTOSHOP',
  trips: 'FLUX / RUNWAY',
  'tavi-medical-animation': 'BLENDER / EEVEE',
};
function tags(p: PortfolioProject) {
  const values = (p.tools || []).map((t) =>
    t
      .replace(/ \(.+| \+ .+/g, '')
      .replace(/^LTX-2.*/, 'LTX-2')
      .replace('Reallusion ', ''),
  );
  if (p.role?.includes('MUSIC')) values.push('Music');
  return values.filter((t) => t.length <= 18);
}
type Box = { x: number; y: number; w: number; h: number };
function route(a: Box, b: Box) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const horizontal = Math.abs(dx) / (a.w + b.w) > Math.abs(dy) / (a.h + b.h);
  const sign = Math.sign(horizontal ? dx : dy);
  const cross = horizontal
    ? Math.max(a.y - a.h / 2, b.y - b.h / 2) + Math.min(a.h, b.h) * 0.22
    : Math.max(a.x - a.w / 2, b.x - b.w / 2) + Math.min(a.w, b.w) * 0.52;
  const start = horizontal
    ? a.x + sign * (a.w / 2 - 36)
    : a.y + sign * (a.h / 2 - 23);
  const end = horizontal
    ? b.x - sign * (b.w / 2 - 36)
    : b.y - sign * (b.h / 2 - 35);
  const pair = (v: number, c: number) => (horizontal ? [v, c] : [c, v]);
  const mid = horizontal ? (start + end) / 2 : start + 27 * sign;
  const pts = [
    pair(start, cross + 10),
    pair(mid - 13 * sign, cross + 10),
    pair(mid + 13 * sign, cross - 16),
    pair(end, cross - 16),
  ];
  return { pts, label: pair(mid, cross - 3) };
}
export function WorkNetwork({ projects }: { projects: PortfolioProject[] }) {
  const debug = useDebug();
  const svg = useRef<SVGSVGElement>(null);
  const [boxes, layout] = useState<Box[]>([]),
    [index, pick] = useState(-1);
  useEffect(() => {
    const grid = svg.current!.parentElement!;
    const tiles = Array.from(grid.querySelectorAll<HTMLElement>('.work-tile'));
    let settle = 0,
      selected = -1;
    const controller = new AbortController();
    const opts = { signal: controller.signal };
    function activate(i: number) {
      if (i === selected) return;
      if (selected >= 0) tiles[selected].classList.remove('inspecting');
      selected = i;
      if (i >= 0) tiles[i].classList.add('inspecting');
      pick(i);
    }
    const coarse = matchMedia('(hover:none)').matches;
    const mobile = () => {
      if (!coarse || matchMedia('(prefers-reduced-motion:reduce)').matches)
        return;
      clearTimeout(settle);
      settle = window.setTimeout(() => {
        const middle = innerHeight * 0.47;
        activate(
          tiles.findIndex((tile) => {
            const r = tile.getBoundingClientRect();
            return r.top <= middle && r.bottom > middle;
          }),
        );
      }, 170);
    };
    const resize = new ResizeObserver(() => {
      if (debug)
        layout(
          tiles.map((tile) => ({
            x: tile.offsetLeft + tile.offsetWidth / 2,
            y: tile.offsetTop + tile.offsetHeight / 2,
            w: tile.offsetWidth,
            h: tile.offsetHeight,
          })),
        );
      mobile();
    });
    resize.observe(grid);
    tiles.forEach((tile, i) => {
      resize.observe(tile);
      tile.addEventListener(
        'pointerenter',
        (e) => {
          if (e.pointerType !== 'touch') activate(i);
        },
        opts,
      );
      tile.addEventListener(
        'pointerleave',
        () => {
          if (!coarse) activate(-1);
        },
        opts,
      );
      tile.addEventListener('focusin', () => activate(i), opts);
      tile.addEventListener('focusout', () => activate(-1), opts);
      if (tile.matches(':focus-within') || (!coarse && tile.matches(':hover')))
        activate(i);
    });
    window.addEventListener('scroll', mobile, { ...opts, passive: true });
    return () => {
      activate(-1);
      clearTimeout(settle);
      controller.abort();
      resize.disconnect();
    };
  }, [debug]);
  const edges = !debug
    ? []
    : boxes.flatMap((a, i) =>
        boxes.flatMap((b, j) => {
          if (i >= j || !projects[i] || !projects[j]) return [];
          const shared = tags(projects[i]).filter((t) =>
            tags(projects[j]).includes(t),
          );
          if (!shared.length) return [];
          const gapX = Math.abs(a.x - b.x) - (a.w + b.w) / 2,
            gapY = Math.abs(a.y - b.y) - (a.h + b.h) / 2;
          if (Math.max(gapX, gapY) > 20 || Math.min(gapX, gapY) > -60)
            return [];
          const lit = index === i || index === j;
          const text =
            shared.find((t) => !['ComfyUI', 'Claude Code'].includes(t)) ||
            shared[0];
          return [{ i, j, lit, text, ...route(a, b) }];
        }),
      );
  return (
    <svg ref={svg} aria-hidden="true" className="work-network">
      {edges.map(({ i, j, lit, pts, label, text }) => (
        <g key={i + '-' + j} className={lit ? 'wired' : 'idle'}>
          <polyline points={pts.map((p) => p.join(',')).join(' ')} />
          {[pts[0], pts[3]].map(([x, y], k) => (
            <rect
              key={k}
              x={x - 2.5}
              y={y - 2.5}
              width="5"
              height="5"
              transform={`rotate(45 ${x} ${y})`}
            />
          ))}
          {lit && (
            <g transform={`translate(${label.join(' ')})`}>
              <rect
                x={-text.length * 3.2 - 6}
                y="-8"
                width={text.length * 6.4 + 12}
                height="16"
                className="wire-tag"
              />
              <text textAnchor="middle" y="3.5">
                {text.toUpperCase()}
              </text>
            </g>
          )}
        </g>
      ))}
    </svg>
  );
}

export function ProfileLock({ slug, hover }: { slug: string; hover: boolean }) {
  const debug = useDebug(),
    ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current!,
      media = el.parentElement!,
      video = media.querySelector('video')!;
    const path = tracks[slug as keyof typeof tracks];
    if (
      !path ||
      (!hover && !debug && !matchMedia('(hover:none)').matches) ||
      matchMedia('(prefers-reduced-motion:reduce)').matches
    )
      return;
    let timer = 0;
    const draw = () => {
      const time = video.currentTime;
      if (
        video.readyState < 2 ||
        (!debug && (time < 0.55 || time > 2.42)) ||
        !media.closest('.inspecting')
      ) {
        el.hidden = true;
        return;
      }
      const [px, py] = path[Math.min(path.length - 1, Math.floor(time * 12))];
      const w = media.clientWidth,
        h = media.clientHeight,
        scale = Math.max(w / 384, h / 216);
      const x = w / 2 + (px - 192) * scale,
        y = h / 2 + (py - 108) * scale;
      const info =
        media.parentElement!.querySelector<HTMLElement>('.work-tile__info')!;
      const limit = info.offsetTop + info.querySelector('h3')!.offsetTop - 9;
      el.hidden = x < 14 || y < 14 || x > w - 14 || y > limit;
      el.classList.toggle('lock-compact', w < 340 || y < 72 || y > limit - 10);
      el.style.left = x + 'px';
      el.style.top = y + 'px';
      el.classList.toggle('to-left', x > w / 2);
    };
    const start = () => {
      clearInterval(timer);
      draw();
      timer = window.setInterval(draw, 80);
    };
    const end = () => {
      clearInterval(timer);
      el.hidden = true;
    };
    video.addEventListener('playing', start);
    video.addEventListener('pause', end);
    if (!video.paused) start();
    return () => {
      end();
      video.removeEventListener('playing', start);
      video.removeEventListener('pause', end);
    };
  }, [hover, debug, slug]);
  return (
    <span hidden ref={ref} aria-hidden="true" className="profile-lock">
      <i />
      <b>{notes[slug]}</b>
    </span>
  );
}

// A small orthographic point projection per visible cover, without allocating a WebGL context per tile.
export function DepthPrint() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!,
      media = c.parentElement!,
      depth = media.querySelector<HTMLImageElement>('.depth-pass')!,
      cover = media.querySelector('picture img') as HTMLImageElement;
    if (!cover || !depth) return;
    let seen = false;
    const draw = () => {
      if (!seen || !cover.naturalWidth || !depth.naturalWidth) return;
      const w = (c.width = Math.min(900, media.clientWidth * 1.5)),
        h = (c.height = Math.round(
          (w * media.clientHeight) / media.clientWidth,
        ));
      if (!w || !h) return;
      const step = 3,
        cols = Math.ceil(w / step),
        rows = Math.ceil(h / step);
      const sample = document.createElement('canvas');
      sample.width = cols;
      sample.height = rows;
      const s = sample.getContext('2d', { willReadFrequently: true })!;
      function read(img: HTMLImageElement) {
        const scale = Math.max(
          cols / img.naturalWidth,
          rows / img.naturalHeight,
        );
        const width = img.naturalWidth * scale,
          height = img.naturalHeight * scale;
        s.drawImage(
          img,
          (cols - width) / 2,
          (rows - height) / 2,
          width,
          height,
        );
        return s.getImageData(0, 0, cols, rows).data;
      }
      const rgb = read(cover),
        z = read(depth);
      const ctx = c.getContext('2d')!;
      ctx.fillStyle = '#020404';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < cols * rows; i++) {
        const j = i * 4,
          d = z[j] / 255 - 0.5;
        ctx.fillStyle =
          'rgb(' +
          rgb[j] +
          ',' +
          (rgb[j + 1] + 24) +
          ',' +
          (rgb[j + 2] + 12) +
          ')';
        ctx.fillRect(
          (i % cols) * step + d * w * 0.084,
          Math.floor(i / cols) * step - d * h * 0.043,
          2.1 + d,
          2.1 + d,
        );
      }
    };
    const io = new IntersectionObserver(([entry]) => {
      seen = entry.isIntersecting;
      if (seen) draw();
    });
    io.observe(media);
    const resize = new ResizeObserver(draw);
    resize.observe(media);
    depth.addEventListener('load', draw);
    cover.addEventListener('load', draw);
    return () => {
      io.disconnect();
      resize.disconnect();
      depth.removeEventListener('load', draw);
      cover.removeEventListener('load', draw);
    };
  }, []);
  return <canvas aria-hidden="true" className="depth-print" ref={ref} />;
}
