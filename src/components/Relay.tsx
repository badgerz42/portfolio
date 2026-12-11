import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { assetPath } from '../utils/assetPath';
import type { PortfolioProject } from '../data/projects';
import './relay.css';

// Bit positions run clockwise from north. A connection is live only when its
// neighbor has an opposing port, so every path the visitor finds is valid.
const rotate = (bits: number) => ((bits << 1) & 15) | (bits >> 3);
function flood(board: number[]) {
  const live = new Set<number>();
  function visit(i: number) {
    if (live.has(i)) return;
    live.add(i);
    for (const [d, n] of [i - 3, i + 1, i + 3, i - 1].entries()) {
      if (
        n < 0 ||
        n > 8 ||
        (d === 1 && i % 3 === 2) ||
        (d === 3 && i % 3 === 0)
      )
        continue;
      if (board[i] & (1 << d) && board[n] & (1 << ((d + 2) % 4))) visit(n);
    }
  }
  if (board[3] & 8) visit(3);
  return live;
}
function puzzle(id: string) {
  const seed = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  // A guaranteed upper or lower route. The remaining shapes are free to turn.
  const target =
    seed % 2 ? [6, 10, 12, 9, 3, 3, 6, 5, 9] : [3, 5, 12, 12, 6, 6, 3, 10, 9];
  const board = target.map((mask, i) => {
    let turns = (seed >>> (i * 3)) % 4;
    while (turns--) mask = rotate(mask);
    return mask;
  });
  board[3] = 3;
  return { target, board, seed };
}

const glyph = [
  '1100000000011',
  '1110000000111',
  '0110000000110',
  '0111000001110',
  '0011000001100',
  '0011111111100',
  '0111111111110',
  '1101011101011',
  '1110111110111',
  '1101011101011',
  '0111110111110',
  '0011111111100',
];
function Bunny() {
  return (
    <svg
      viewBox="0 0 15 14"
      aria-hidden="true"
      fill="currentColor"
      shapeRendering="crispEdges"
    >
      {glyph.map((row, y) =>
        [...row].map(
          (c, x) =>
            c === '1' && (
              <rect
                key={x + ':' + y}
                x={x + 1}
                y={y + 1}
                width={1}
                height={1}
              />
            ),
        ),
      )}
    </svg>
  );
}

async function printCover(
  canvas: HTMLCanvasElement,
  p: PortfolioProject,
  seed: number,
) {
  const img = new Image();
  img.src = assetPath('assets/generated/thumbs/' + p.slug + '-1280.webp');
  await img.decode();
  const c = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = 1280,
    h = 720;
  const palette = ['#baff16', '#78f7ed', '#ff5eab', '#ffa654'];
  const accent = palette[seed % 4],
    paper = '#f2efe1',
    black = '#0c0d0e';
  c.fillStyle = black;
  c.fillRect(0, 0, 1360, 1020);
  c.drawImage(img, 40, 98, w, h);
  const frame = c.getImageData(40, 98, w, h),
    pixels = frame.data;
  const rgb = (hex: string) =>
    [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const inks = [black, '#243038', accent, paper].map(rgb);
  let state = seed;
  const random = () =>
    (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296;
  const levels = [];
  for (let i = 0; i < pixels.length; i += 64)
    levels.push(
      pixels[i] * 0.299 + pixels[i + 1] * 0.587 + pixels[i + 2] * 0.114,
    );
  levels.sort((a, b) => a - b);
  const low = levels[Math.floor(levels.length * 0.04)],
    range = Math.max(28, levels[Math.floor(levels.length * 0.975)] - low);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const dot = Math.sin((x + y) * 0.81) * Math.cos((x - y) * 0.81);
      const l =
        (pixels[i] * 0.299 +
          pixels[i + 1] * 0.587 +
          pixels[i + 2] * 0.114 -
          low) /
          range +
        0.15 * dot +
        0.06 * (random() - 0.5);
      const color = inks[l < 0.13 ? 0 : l < 0.39 ? 1 : l < 0.72 ? 2 : 3];
      for (let j = 0; j < 3; j++) pixels[i + j] = color[j];
    }
  c.putImageData(frame, 40, 98);
  for (let i = 0; i < 32; i++) {
    const y = 100 + random() * 693,
      x = 84 + random() * 885,
      len = random() * 284;
    c.drawImage(
      canvas,
      x,
      y,
      len,
      2 + (i % 8),
      x + random() * 78 - 39,
      y,
      len,
      2 + (i % 8),
    );
  }
  c.fillStyle = accent;
  c.font = 'bold 26px monospace';
  c.fillText('VLAD MAFTEI  //  ' + (p.year || 'STUDIO'), 40, 62);
  c.textAlign = 'right';
  c.fillText(
    'PRINT  /  ' + seed.toString(16).padStart(8, '0').toUpperCase(),
    1320,
    62,
  );
  c.textAlign = 'left';
  c.fillStyle = paper;
  c.font = '900 74px sans-serif';
  c.fillText(p.title.toUpperCase(), 38, 917, 1130);
  c.fillStyle = accent;
  c.font = 'bold 22px monospace';
  c.fillText((p.role || '3D / VFX').toUpperCase(), 41, 972, 1120);
  glyph.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '1') c.fillRect(1199 + x * 9, 858 + y * 9, 9, 9);
    }),
  );
}

export function Relay({ project }: { project: PortfolioProject }) {
  const slug = project.slug!,
    key = 'vm-print:' + slug;
  const { target, board: initial, seed } = puzzle(slug);
  const [board, change] = useState(initial);
  const [opened, setOpen] = useState(false);
  const [earned, earn] = useState(() => {
    try {
      return localStorage.getItem(key) === 'yes';
    } catch {
      return false;
    }
  });
  const [print, show] = useState(earned);
  const [moves, count] = useState(0);
  const [ready, finish] = useState(false);
  const [error, fail] = useState(false);
  const modal = useRef<HTMLDialogElement>(null),
    canvas = useRef<HTMLCanvasElement>(null);
  const live = flood(board),
    connected = live.has(5) && !!(board[5] & 2);
  useEffect(() => {
    if (!connected) return;
    try {
      localStorage.setItem(key, 'yes');
    } catch {}
    earn(true);
    const timer = setTimeout(() => show(true), 520);
    return () => clearTimeout(timer);
  }, [connected, key]);
  useEffect(() => {
    if (!opened || !print || !canvas.current) return;
    let valid = true;
    finish(false);
    fail(false);
    printCover(canvas.current, project, seed)
      .then(() => {
        if (valid) finish(true);
      })
      .catch(() => {
        if (valid) fail(true);
      });
    return () => {
      valid = false;
    };
  }, [print, opened, project, seed]);
  function turn(i: number) {
    if (connected) return;
    change((prev) =>
      prev.map((mask, index) => (index === i ? rotate(mask) : mask)),
    );
    count((n) => n + 1);
  }
  function reset() {
    change(initial);
    count(0);
    show(false);
  }
  function save() {
    canvas.current?.toBlob((blob) => {
      if (!blob) return;
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = 'vlad-maftei-' + slug + '-print.png';
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 30000);
    });
  }
  const hint = [3, ...(seed % 2 ? [0, 1, 2] : [6, 7, 8]), 5].find(
    (i) => board[i] !== target[i],
  );
  return (
    <>
      <button
        className="rabbit-tag"
        type="button"
        onClick={() => {
          setOpen(true);
          modal.current?.showModal();
        }}
        aria-label={
          earned
            ? 'Open unlocked project print'
            : 'Play the rabbit relay puzzle'
        }
        title={earned ? 'Project print' : 'Rabbit relay'}
      >
        <Bunny />
        <span>{earned ? 'PRINT' : '???'}</span>
      </button>
      {createPortal(
        <dialog
          className="relay"
          data-lenis-prevent
          ref={modal}
          aria-labelledby="relay-heading"
          onClose={() => setOpen(false)}
          onClick={(e) => {
            if (e.target === modal.current) modal.current.close();
          }}
        >
          <div className="relay-panel">
            <div className="relay-bar">
              <span>./{slug}</span>
              <button
                aria-label="Close relay"
                onClick={() => modal.current?.close()}
              >
                ×
              </button>
            </div>
            <h2 id="relay-heading">
              {print ? 'Print unlocked' : 'Rabbit relay'}
              <em>_</em>
            </h2>
            {print ? (
              <>
                <canvas
                  ref={canvas}
                  width="1360"
                  height="1020"
                  aria-label={'Screen print of ' + project.title}
                />
                {error && <p>Cover unavailable. Reopen to retry.</p>}
                <div className="relay-end">
                  <button onClick={reset}>Replay</button>
                  <button className="take" onClick={save} disabled={!ready}>
                    Save PNG ↓
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>
                  Rotate the tiles to connect the signal to the rabbit and
                  unlock a print of this project.
                </p>
                <div className={'routing' + (connected ? ' linked' : '')}>
                  <div className="origin" aria-hidden="true">
                    ▶
                  </div>
                  <div className="relay-grid">
                    {board.map((mask, i) => (
                      <button
                        key={i}
                        className={
                          (live.has(i) ? 'powered ' : '') +
                          (moves >= 7 && hint === i ? 'hinted' : '')
                        }
                        onClick={() => turn(i)}
                        aria-label={
                          'Rotate tile ' +
                          (i + 1) +
                          ', ' +
                          ['up', 'right', 'down', 'left']
                            .filter((_, j) => mask & (1 << j))
                            .join(' and ') +
                          (live.has(i) ? ', powered' : '')
                        }
                      >
                        <svg
                          viewBox="0 0 80 80"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          aria-hidden="true"
                        >
                          {[
                            'M40 40V0',
                            'M40 40H80',
                            'M40 40V80',
                            'M40 40H0',
                          ].map(
                            (path, j) =>
                              !!(mask & (1 << j)) && (
                                <path key={path} d={path} />
                              ),
                          )}
                          <circle cx="40" cy="40" r="6" fill="#060809" />
                          <circle
                            cx="40"
                            cy="40"
                            r="2"
                            fill="currentColor"
                            stroke="none"
                          />
                        </svg>
                      </button>
                    ))}
                  </div>
                  <div className="receiver">
                    <Bunny />
                  </div>
                </div>
                <div className="relay-end">
                  <button onClick={reset}>Reset</button>
                  <span aria-live="polite">
                    {connected
                      ? 'Connected ✓'
                      : moves >= 7
                        ? 'Turn the pink tile'
                        : moves + ' turns'}
                  </span>
                  {earned && (
                    <button onClick={() => show(true)}>Print ↗</button>
                  )}
                </div>
              </>
            )}
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
