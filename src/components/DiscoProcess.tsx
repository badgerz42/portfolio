import { useEffect, useRef, useState } from 'react';
import { assetPath } from '../utils/assetPath';
import { projectHref } from '../utils/routes';
import wave from '../data/disco-wave.json';
import './disco-process.css';

const cues = [
  [5.55, 'Zoom in for the wink'],
  [8.8, 'Split the face into three strips'],
  [21.5, 'Rebuild the face on the beat'],
] as const;
const stamp = (time: number) =>
  '00:' + String(Math.floor(time)).padStart(2, '0');

export function DiscoProcess() {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false),
    [sound, audio] = useState(true);
  const [duration, length] = useState(644 / 24),
    [position, seek] = useState(0);
  const [error, setError] = useState(false);
  useEffect(() => {
    const v = ref.current!;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) v.pause();
    });
    observer.observe(v);
    const other = (e: Event) => {
      if (
        e.target instanceof HTMLVideoElement &&
        e.target !== v &&
        !e.target.muted
      )
        v.pause();
    };
    document.addEventListener('play', other, true);
    return () => {
      observer.disconnect();
      document.removeEventListener('play', other, true);
    };
  }, []);
  const jump = (t: number) => {
    const v = ref.current!;
    seek(t);
    v.currentTime = t;
  };
  const play = () => {
    ref.current!.play().catch((e) => {
      if (e.name !== 'AbortError') setError(true);
    });
  };
  const toggle = () => (playing ? ref.current!.pause() : play());
  return (
    <section
      id="process"
      className="process-section disco"
      aria-labelledby="process-title"
    >
      <div className="edit-intro">
        <p className="eyebrow">_PROCESS　/　Rewind – Disco Fish</p>
        <h2 id="process-title">
          One take.
          <br />
          21 versions<span>.</span>
        </h2>
        <p>
          For the Disco Fish promo, I gave the goldfish a human face. The
          hardest call was when to cut and when to let him dance.
        </p>
      </div>
      <div className="edit-demo">
        <div className="edit-labels">
          <span>01　Uncut take</span>
          <span>02　Final edit</span>
        </div>
        <small className="edit-note">
          27 seconds with music and brief flashes.
        </small>
        <div className="edit-frame">
          <video
            ref={ref}
            playsInline
            preload="none"
            poster={assetPath('assets/generated/disco/poster.webp')}
            src={assetPath('assets/generated/disco/comparison.mp4')}
            aria-label="Fish-Man promo. Uncut take on the left and final edit on the right, with the same music."
            onLoadedMetadata={(e) => length(e.currentTarget.duration)}
            onTimeUpdate={(e) => seek(e.currentTarget.currentTime)}
            onPlay={() => {
              setPlaying(true);
              setError(false);
            }}
            onPause={() => setPlaying(false)}
            onVolumeChange={(e) => audio(!e.currentTarget.muted)}
            onError={() => setError(true)}
          />
          <button
            className="edit-toggle"
            onClick={toggle}
            aria-label={playing ? 'Pause comparison' : 'Play comparison'}
          >
            {!playing && (
              <span>
                ▶　
                {position > 0 && position < duration ? 'Resume' : 'Play both'}
              </span>
            )}
          </button>
        </div>
        <div className="edit-controls">
          <button onClick={toggle} aria-label={playing ? 'Pause' : 'Play'}>
            {playing ? 'Ⅱ' : '▶'}
          </button>
          <output>{stamp(position)}</output>
          <div className="edit-wave">
            {wave.map((peak, i) => (
              <i
                key={i}
                style={{
                  height: peak + '%',
                  background:
                    i / wave.length <= position / duration
                      ? 'var(--signal)'
                      : undefined,
                }}
              />
            ))}
            <input
              aria-label="Seek comparison"
              type="range"
              min="0"
              max={duration}
              step={1 / 24}
              value={position}
              onChange={(e) => jump(+e.target.value)}
            />
          </div>
          <button
            onClick={() => {
              ref.current!.muted = sound;
            }}
            aria-label={sound ? 'Mute' : 'Unmute'}
          >
            Sound {sound ? 'on' : 'off'}
          </button>
        </div>
        {error && (
          <a href={assetPath('assets/generated/disco/comparison.mp4')}>
            Open comparison ↗
          </a>
        )}
      </div>
      <div className="edit-cues">
        <div className="cut-list">
          {cues.map(([start, name], i) => (
            <button
              key={start}
              onClick={() => {
                jump(start);
                play();
                const el = ref.current!;
                if (el.getBoundingClientRect().top < 80)
                  el.scrollIntoView({
                    block: 'center',
                    behavior: matchMedia('(prefers-reduced-motion: reduce)')
                      .matches
                      ? 'instant'
                      : 'smooth',
                  });
              }}
              aria-current={
                position >= start && position < (cues[i + 1]?.[0] ?? duration)
              }
            >
              <span>{stamp(start)}</span>
              {name}
              <b>↗</b>
            </button>
          ))}
        </div>

        <a href={projectHref('rewind-fish')}>
          Watch the full Disco Fish video ↗
        </a>
      </div>
    </section>
  );
}
