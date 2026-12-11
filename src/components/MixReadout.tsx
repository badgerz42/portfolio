import { useEffect, useState, useMemo } from 'react';
import { assetPath } from '../utils/assetPath';

export function MixReadout({
  disco,
  frame,
  total,
  fps,
  loaded,
  jump,
}: {
  disco: boolean;
  frame: number;
  total: number;
  fps: number;
  loaded: boolean;
  jump: (f: number) => void;
}) {
  const [bands, set] = useState<number[][]>([]);
  useEffect(() => {
    const abort = new AbortController();
    fetch(
      assetPath(
        'assets/generated/' + (disco ? 'disco' : 'f1r') + '-bands.json',
      ),
      { signal: abort.signal },
    )
      .then((r) => (r.ok ? r.json() : []))
      .then(set)
      .catch(() => {});
    return () => abort.abort();
  }, [disco]);
  const trace = useMemo(() => {
    if (disco || !bands.length) return '';
    return Array.from({ length: 360 }, (_, i) => {
      const samples = bands.slice(
        Math.floor((bands.length * i) / 360),
        Math.floor((bands.length * (i + 1)) / 360),
      );
      const energy =
        samples.reduce(
          (sum, [a, b, c]) => sum + a * 0.28 + b * 0.52 + c * 0.2,
          0,
        ) / samples.length;
      const h = 1 + 14 * Math.pow(energy / 100, 2.1);
      return 'M' + i * 3 + ' ' + (16 - h) + 'v' + 2 * h;
    }).join(' ');
  }, [bands, disco]);
  const cursor = Math.min(bands.length - 1, Math.floor((frame / fps) * 12));
  const current = bands[cursor] || [0, 0, 0];
  if (disco) {
    return (
      <div className="disco-meter" aria-hidden="true">
        {Array.from({ length: 19 }, (_, i) => {
          const n = Math.abs(9 - i);
          const energy = loaded
            ? bands[Math.max(0, cursor - Math.floor(n / 3))]?.[
                Math.floor(n / 4)
              ] || 0
            : 22 + 15 * Math.cos(i * 1.6);
          return <i key={i} style={{ height: 2 + energy * 0.18 + 'px' }} />;
        })}
      </div>
    );
  }
  return (
    <div className="fugi-mix">
      <div className="fugi-wave">
        <svg
          viewBox="0 0 1080 32"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path d={trace} stroke="#52605f" strokeWidth="1.8" />
          <path
            d={trace}
            stroke="#a6ff00"
            strokeWidth="1.8"
            style={{
              clipPath: 'inset(0 ' + (100 - (100 * frame) / total) + '% 0 0)',
            }}
          />
        </svg>
        <i style={{ left: (frame / total) * 100 + '%' }} />
        <input
          type="range"
          min={0}
          max={total - 1}
          value={frame}
          aria-label="Seek Fugi by waveform"
          aria-valuetext={Math.floor(frame / fps) + ' seconds'}
          onChange={(e) => jump(+e.target.value)}
        />
      </div>
      <div className="fugi-levels" aria-hidden="true">
        {['LOW', 'MID', 'HIGH'].map((name, i) => (
          <div key={name}>
            {name}
            <i>
              <b style={{ width: current[i] + '%' }} />
            </i>
          </div>
        ))}
      </div>
    </div>
  );
}
