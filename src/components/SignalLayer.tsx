import { SoundSwitch } from './SoundSwitch';
import {
  useEffect,
  useRef,
  useContext,
  createContext,
  useState,
  type ReactNode,
} from 'react';
import { signal } from '../utils/signal';
import tracks from '../data/reel-tracks.json';
import type { ReelShot } from './HeroReel';
import { assetPath } from '../utils/assetPath';
import type { PortfolioProject } from '../data/projects';

const Debug = createContext({ active: false, toggle: () => {} });
export const useDebug = () => useContext(Debug).active;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function DebugSwitch() {
  const { active, toggle } = useContext(Debug);
  return (
    <div className="nav-tools">
      <SoundSwitch />
      <button
        className="debug-switch"
        onClick={toggle}
        aria-pressed={active}
        aria-label="Toggle debug mode"
        title="Toggle debug mode [D]"
      >
        <span>{active ? 'Debug on' : 'Debug'}</span>
        <b>{active ? '×' : 'D'}</b>
      </button>
    </div>
  );
}
export function SignalProvider({ children }: { children: ReactNode }) {
  const [active, set] = useState(
    () => sessionStorage.getItem('debug') === 'on',
  );
  const [mood, act] = useState('');
  const count = useRef(0);
  const guide = useRef<HTMLDivElement>(null);
  const toggle = () => set((a) => !a);
  useEffect(() => {
    document.documentElement.classList.toggle('diagnostic', active);
    sessionStorage.setItem('debug', active ? 'on' : 'off');
    if (active)
      act((v) => (v === 'root access: carrots' ? v : 'i can see the pixels'));
    else act('');
  }, [active]);
  useEffect(() => {
    let code = '',
      idle = 0;
    const sayings = [
      'rendering snacks...',
      'stole your _',
      'no bugs. just me.',
      'try pressing D',
      '( -.- ) zzz',
    ];
    const reset = () => {
      clearTimeout(idle);
      idle = window.setTimeout(() => {
        if (!document.hidden && !reduce()) act(sayings[4]);
      }, 44000);
    };
    const keys = (e: KeyboardEvent) => {
      if (
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.repeat ||
        (e.target as HTMLElement)?.closest(
          'input,textarea,select,[contenteditable]',
        )
      )
        return;
      const k = e.key.toLowerCase();
      if (k === 'd') toggle();
      if (k === 'b') act(sayings[count.current++ % 4]);
      code = (code + k).slice(-5);
      if (code === 'bunny') {
        act('root access: carrots');
        set(true);
      }
      if (!active) return;
      if (k === 'escape') set(false);
      if (['1', '2', '3', '4'].includes(k))
        document
          .getElementById(['work', 'process', 'about', 'contact'][+k - 1])
          ?.scrollIntoView();
      const video = document.querySelector<HTMLVideoElement>(
        'video.hero-reel__video',
      );
      if (k === 'k')
        document
          .querySelector<HTMLButtonElement>('.hero-reel__toggle')
          ?.click();
      if (video && (k === 'j' || k === 'l'))
        video.currentTime = Math.max(
          0,
          video.currentTime + (k === 'j' ? -1 : 1),
        );
    };
    const pointer = (e: PointerEvent) => {
      reset();
      if (!active || !guide.current) return;
      guide.current.style.transform =
        'translate(' + e.clientX + 'px,' + e.clientY + 'px)';
      guide.current.textContent =
        e.clientX.toFixed(0) + ' / ' + e.clientY.toFixed(0);
    };
    reset();
    window.addEventListener('keydown', keys);
    window.addEventListener('pointermove', pointer, { passive: true });
    return () => {
      clearTimeout(idle);
      window.removeEventListener('keydown', keys);
      window.removeEventListener('pointermove', pointer);
    };
  }, [active]);
  useEffect(() => {
    if (!mood) return;
    const timer = setTimeout(() => act(''), 3200);
    return () => clearTimeout(timer);
  }, [mood]);
  return (
    <Debug.Provider value={{ active, toggle }}>
      {children}
      {active && <div ref={guide} className="probe" aria-hidden="true" />}
      {mood && (
        <button
          className="intruder"
          onClick={() => act('')}
          aria-label="Dismiss bunny"
        >
          <pre>
            {' n   n\n( ' +
              (mood.includes('zzz') ? '-.-' : 'o.o') +
              ' )\no(")(")'}
          </pre>
          <span>{mood}</span>
        </button>
      )}
    </Debug.Provider>
  );
}

function mark(ctx: CanvasRenderingContext2D, frame: number, debug: boolean) {
  const track = tracks.find(
    (t) => frame >= t.first && frame < t.first + t.points.length,
  );
  if (!track) return;
  const index = frame - track.first,
    len = track.points.length;
  const { width: w, height: h } = ctx.canvas;
  const s = Math.max(w / 480, h / 270);
  const points = track.points[index].map(([x, y]) => [
    w / 2 + (x - 240) * s,
    h / 2 + (y - 135) * s,
  ]);
  const [x, y] = points[0];
  if (x < 0 || x > w || y < 0 || y > h) return;
  ctx.save();
  ctx.globalAlpha =
    Math.min(1, (index + 1) / 4, (len - index) / 4) * (debug ? 1 : 0.86);
  const line = (x1: number, y1: number, x2: number, y2: number) => {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  };
  ctx.strokeStyle = '#92faffaa';
  ctx.lineWidth = 1;
  const radius = Math.min(w * 0.14, s * 31);
  for (const [a, b] of points.slice(1)) {
    if (debug) line(x, y, a, b);
    ctx.fillStyle = debug ? '#8ffcff' : '#edfff6';
    ctx.fillRect(a - 1.6, b - 1.6, 3.2, 3.2);
  }
  ctx.strokeStyle = '#baff36';
  ctx.lineWidth = 1.5;
  for (const a of [-1, 1])
    for (const b of [-1, 1]) {
      const u = x + radius * a,
        v = y + radius * 0.8 * b;
      line(u, v, u - a * 10, v);
      line(u, v, u, v - b * 10);
    }
  const side = x > w * 0.51 ? -1 : 1;
  const end = Math.min(w - 66, Math.max(66, x + side * radius * 1.95)),
    ey = Math.max(35, y - radius * 1.37);
  ctx.strokeStyle = '#edfff690';
  ctx.lineWidth = 1;
  line(x + radius * side, y - radius * 0.8, end, ey);
  const text = track.label;
  ctx.font = 'bold 11px monospace';
  const width = ctx.measureText(text).width + 14;
  ctx.fillStyle = '#080b0ef0';
  ctx.fillRect(end - width / 2, ey - 20, width, 21);
  ctx.fillStyle = '#c2ff4a';
  ctx.fillText(text, end - width / 2 + 7, ey - 6);
  ctx.restore();
}

export function ReelLayer({
  shots,
  doodle,
}: {
  shots: ReelShot[];
  doodle: boolean;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const { active } = useContext(Debug);
  useEffect(() => {
    const canvas = ref.current!,
      ctx = canvas.getContext('2d')!;
    const holder = canvas.parentElement!,
      src = holder.querySelector<HTMLVideoElement | HTMLImageElement>(
        '.hero-reel__video',
      )!;
    const video = src instanceof HTMLVideoElement ? src : null;
    let raf = 0,
      prev = -1,
      visible = true,
      last = 0,
      mouseX = -1,
      mouseY = -1,
      move = 0;
    const obs = new IntersectionObserver(
      ([entry]) => (visible = entry.isIntersecting),
    );
    obs.observe(holder);
    const resize = new ResizeObserver(() => {
      canvas.width = holder.clientWidth;
      canvas.height = holder.clientHeight;
      prev = -1;
    });
    resize.observe(holder);
    const pointer = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || reduce()) return;
      const r = holder.getBoundingClientRect();
      mouseX = (e.clientX - r.left) / r.width;
      mouseY = (e.clientY - r.top) / r.height;
      move = performance.now();
    };
    holder.addEventListener('pointermove', pointer);
    function draw(t: number) {
      raf = requestAnimationFrame(draw);
      if (
        !visible ||
        document.hidden ||
        t - last < (active ? 48 : 31) ||
        !canvas.width ||
        !canvas.height
      )
        return;
      const time = video?.currentTime || 0,
        frame = Math.floor(time * 24);
      const power = move ? Math.max(0, 1 - (t - move) / 370) : 0;
      if (prev === frame && !power && t - move > 470) return;
      if (
        video ? video.readyState < 2 : !(src as HTMLImageElement).naturalWidth
      )
        return;
      last = t;
      prev = frame;
      const shot = shots.find((a) => a.start <= time && a.end > time);
      const burst =
        shot && shot.start > 0 && !reduce()
          ? Math.max(0, 1 - (time - shot.start) / 0.21)
          : 0;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      if (burst || active || power)
        signal(
          ctx,
          src,
          burst,
          active ? 1 : burst * 0.75,
          mouseX,
          mouseY,
          power * 0.85,
        );
      if (doodle && (active || !reduce())) mark(ctx, frame, active);
      if (active) {
        ctx.font = 'bold 11px monospace';
        ctx.fillStyle = '#020303e6';
        const info =
          'F ' +
          String(frame).padStart(4, '0') +
          '  /  ' +
          (video?.videoWidth || canvas.width) +
          '×' +
          (video?.videoHeight || canvas.height) +
          '  /  ASCII';
        ctx.fillRect(13, 15, ctx.measureText(info).width + 20, 26);
        ctx.fillStyle = '#b6ff33';
        ctx.fillText(info, 22, 32);
      }
    }
    draw(0);
    return () => {
      obs.disconnect();
      resize.disconnect();
      holder.removeEventListener('pointermove', pointer);
      cancelAnimationFrame(raf);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, doodle, shots]);
  return <canvas aria-hidden="true" ref={ref} className="vision" />;
}
export function TileLayer({
  project,
  hover,
}: {
  project: PortfolioProject;
  hover: boolean;
}) {
  const { active } = useContext(Debug);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!hover || active || reduce()) return;
    const canvas = ref.current!,
      media = canvas.parentElement!,
      ctx = canvas.getContext('2d')!;
    const image = media.querySelector('img')!,
      video = media.querySelector('video')!;
    let x = 0.5,
      y = 0.5,
      move = performance.now(),
      raf = 0,
      last = 0;
    const start = move;
    canvas.width = media.clientWidth;
    canvas.height = media.clientHeight;
    const pointer = (e: PointerEvent) => {
      const r = media.getBoundingClientRect();
      x = (e.clientX - r.left) / r.width;
      y = (e.clientY - r.top) / r.height;
      move = performance.now();
    };
    function render(t: number) {
      raf = requestAnimationFrame(render);
      if (t - last < 32) return;
      last = t;
      const fade = Math.max(0, 1 - (t - start) / 420),
        intensity = Math.max(0, 1 - (t - move) / 480);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const src = video.readyState >= 2 ? video : image;
      if ((fade || intensity) && image.naturalWidth)
        signal(ctx, src, fade * 0.9, fade, x, y, intensity);
    }
    const tile = media.closest('article')!;
    tile.addEventListener('pointermove', pointer);
    render(start);
    return () => {
      cancelAnimationFrame(raf);
      tile.removeEventListener('pointermove', pointer);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [active, hover]);
  return (
    <>
      <canvas ref={ref} aria-hidden="true" className="vision" />
      {active && (
        <>
          <img
            className="depth-pass"
            loading="lazy"
            src={assetPath('assets/generated/depth/' + project.slug + '.webp')}
            alt=""
            style={{ objectPosition: project.coverFocus }}
          />
          <span className="depth-note">
            <span className="depth-label">Z / EST.　</span>{project.tools?.slice(0, 3).join(' · ') || project.role}
          </span>
        </>
      )}
    </>
  );
}

export function ClipReadout() {
  const { active } = useContext(Debug);
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!active) return;
    const c = ref.current!,
      ctx = c.getContext('2d')!,
      v = c.parentElement!.querySelector('video')!;
    let frame = 0,
      last = -1,
      visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(v);
    function draw(t: number) {
      frame = requestAnimationFrame(draw);
      if (
        !visible ||
        v.readyState < 2 ||
        t - last < 70 ||
        document.fullscreenElement
      )
        return;
      last = t;
      const scale = Math.min(
        v.clientWidth / v.videoWidth,
        v.clientHeight / v.videoHeight,
      );
      const w = Math.round(scale * v.videoWidth),
        h = Math.round(scale * v.videoHeight);
      if (!w || !h) return;
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      c.style.left = v.offsetLeft + (v.clientWidth - w) / 2 + 'px';
      c.style.top = v.offsetTop + (v.clientHeight - h) / 2 + 'px';
      signal(ctx, v, 0, 1);
    }
    draw(0);
    return () => {
      io.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [active]);
  return active ? (
    <canvas aria-hidden="true" ref={ref} className="clip-readout" />
  ) : null;
}
