import { projectSearch } from '../utils/search';
import { BearTrace } from './BearTrace';
import { MixReadout } from './MixReadout';
import './fingerprints.css';
import { AsciiBunny } from './AsciiBunny';
import { Relay } from './Relay';
import { PointStudy } from './PointStudy';
import { useEffect, useRef, useState } from 'react';
import type { PortfolioProject } from '../data/projects';
import strips from '../data/filmstrips.json';
import { assetPath } from '../utils/assetPath';
import { viewTransitionName } from '../utils/projectMedia';
import { ClipReadout, TileLayer } from './SignalLayer';
import { ProjectThumb } from './ProjectThumb';
import type { ViewerImage } from './ImageViewer';
import { imagePresentation } from '../utils/imagePreview';

type Clip = NonNullable<PortfolioProject['videos']>[number];
const stripFor = (clip?: Clip) =>
  clip ? strips[clip.url as keyof typeof strips] : undefined;
export const hasStrip = (clip: Clip) => !!stripFor(clip);
const pad = (n: number) => String(n).padStart(2, '0');
function time(seconds: number) {
  return pad(Math.floor(seconds / 60)) + ':' + pad(Math.floor(seconds % 60));
}

export function ProjectDeck({
  project,
  images,
  open,
}: {
  project: PortfolioProject;
  images: ViewerImage[];
  open: (src: string) => void;
}) {
  const slug = project.slug!;
  const disco = slug === 'rewind-fish',
    bear = slug === 'polar-bear-walk',
    fugi = slug === 'f1r-live-video',
    undead = slug === 'night-of-the-living-dead-ltx-contest';
  const [trace, traceGait] = useState(false);
  const [points, projectDepth] = useState(false);
  const clips = project.videos?.filter(hasStrip) ?? [];
  const listing = projectSearch(slug);
  const offset = Number(new URLSearchParams(location.search).get('t'));
  const first = stripFor(clips[0]);
  const start =
    first && offset > 0 && offset < first.total / first.fps ? offset : 0;
  const playOnLoad = useRef(false);
  const [track, select] = useState(0),
    [loaded, load] = useState(start > 0),
    [frame, update] = useState(0);
  const [hover, inspect] = useState<number | null>(null);
  const [still, show] = useState(0);
  const player = useRef<HTMLVideoElement>(null);
  const clip = clips[track],
    strip = stripFor(clip);
  const position = useRef(start);
  const total = strip?.total ?? 0,
    fps = strip?.fps ?? 24;
  const jump = (n: number, play = true) => {
    const next = Math.max(0, Math.min(n, total - 1));
    projectDepth(false);
    position.current = next / fps;
    update(next);
    if (!loaded) {
      playOnLoad.current = play;
      load(true);
      return;
    }
    const v = player.current!;
    v.currentTime = position.current;
    if (play) void v.play().catch(() => {});
    else v.pause();
  };
  useEffect(() => {
    const v = player.current;
    if (!v || !loaded) return;
    let id = 0;
    const tick: VideoFrameRequestCallback = (_, info) => {
      update(Math.min(total - 1, Math.round(info.mediaTime * fps)));
      id = v.requestVideoFrameCallback(tick);
    };
    const approximate = () => update(Math.round(v.currentTime * fps));
    if (typeof v.requestVideoFrameCallback === 'function')
      id = v.requestVideoFrameCallback(tick);
    else v.addEventListener('timeupdate', approximate);
    const keys = (event: KeyboardEvent) => {
      if (
        event.altKey ||
        event.metaKey ||
        event.ctrlKey ||
        document.querySelector('.image-viewer') ||
        (event.target as HTMLElement)?.closest('input,select,textarea')
      )
        return;
      if (event.key === ',' || event.key === '.') {
        event.preventDefault();
        jump(
          Math.round(v.currentTime * fps) + (event.key === '.' ? 1 : -1),
          false,
        );
      }
    };
    window.addEventListener('keydown', keys);
    return () => {
      if (id) v.cancelVideoFrameCallback(id);
      v.removeEventListener('timeupdate', approximate);
      window.removeEventListener('keydown', keys);
    };
  }, [loaded, fps, track]);
  const current = images[still] || images[0];
  const number = hover ?? frame;
  return (
    <section
      className="deck"
      data-project={slug}
      aria-label={project.title + ' media'}
    >
      {project.slug === 'night-of-the-living-dead-ltx-contest' ? (
        <AsciiBunny variant="zombie" />
      ) : null}
      <div
        className={
          'project-cover' +
          (loaded ? ' screening' : '') +
          (strip && strip.width >= strip.height ? ' landscape' : '')
        }
        style={{ viewTransitionName: viewTransitionName(slug) }}
      >
        {clip && (
          <video
            key={clip.url + (loaded ? '-screen' : '-poster')}
            ref={player}
            src={assetPath(clip.url)}
            poster={
              loaded
                ? undefined
                : assetPath(`assets/generated/thumbs/${slug}-1280.webp`)
            }
            controls={loaded}
            playsInline
            preload={loaded ? 'metadata' : 'none'}
            autoPlay={loaded && playOnLoad.current}
            aria-label={clip.title || project.title}
            onLoadedMetadata={(e) => {
              if (loaded) e.currentTarget.currentTime = position.current;
            }}
          />
        )}
        {loaded && clip ? (
          <>
            {bear && trace && <BearTrace frame={frame} />}
            <ClipReadout />
          </>
        ) : (
          <>
            {!clip && (
              <ProjectThumb
                slug={slug}
                alt={listing?.alt || project.title}
                sizes="100vw"
                eager
                focus={project.coverFocus}
              />
            )}
            {points ? (
              <PointStudy slug={slug} />
            ) : (
              <TileLayer project={project} hover={false} />
            )}
            <button
              className="point-toggle"
              aria-pressed={points}
              onClick={() => projectDepth(!points)}
            >
              {points ? '← Cover' : '⠿ Point cloud'}
            </button>
            {!points && <Relay project={project} />}
            {!points && (
              <>
                {strip ? (
                  <button
                    className="deck-start"
                    onClick={() => jump(0)}
                    aria-label={'Play ' + (clip.title || project.title)}
                  >
                    <i />
                    Play film <span>{time(Math.round(total / fps))}</span>
                  </button>
                ) : current ? (
                  <button
                    className="deck-start"
                    onClick={() => open(current.src)}
                  >
                    Inspect still <span>↗</span>
                  </button>
                ) : null}
              </>
            )}
          </>
        )}
      </div>
      {strip ? (
        <div className="console">
          <div className="transport">
            <div className="clock">
              <span>
                {time(number / fps)}:{pad(Math.floor(number % fps))}
              </span>{' '}
              <b>/ {time(Math.round(total / fps))}</b>
            </div>
            {disco && (
              <MixReadout
                disco
                frame={frame}
                total={total}
                fps={fps}
                loaded={loaded}
                jump={jump}
              />
            )}
            {bear && (
              <button
                className="gait-switch"
                aria-pressed={trace}
                title="Illustrated motion study from the final shot"
                onClick={() => {
                  traceGait(!trace);
                  if (!loaded) jump(0);
                }}
              >
                <i />
                Gait trace
              </button>
            )}
            {undead && (
              <span className="reel-counter" aria-hidden="true">
                −{time(Math.ceil((total - number) / fps))}
              </span>
            )}
            {clips.length > 1 && (
              <select
                aria-label="Select film"
                value={track}
                onChange={(e) => {
                  projectDepth(false);
                  playOnLoad.current = true;
                  select(+e.target.value);
                  position.current = 0;
                  update(0);
                  load(true);
                }}
              >
                {clips.map((c, i) => (
                  <option value={i} key={c.url}>
                    {pad(i + 1)} / {c.title || 'Film'}
                  </option>
                ))}
              </select>
            )}
            <small>
              {strip.width} × {strip.height}　/　{fps} FPS
            </small>
            {loaded ? (
              <div className="stepper">
                <button
                  aria-label="Previous frame"
                  title="Previous frame (,)"
                  onClick={() => jump(frame - 1, false)}
                >
                  ❮
                </button>
                <span>F {String(frame).padStart(5, '0')}</span>
                <button
                  aria-label="Next frame"
                  title="Next frame (.)"
                  onClick={() => jump(frame + 1, false)}
                >
                  ❯
                </button>
                <button
                  onClick={() => {
                    traceGait(false);
                    load(false);
                    update(0);
                  }}
                >
                  Cover
                </button>
              </div>
            ) : (
              <span className="choose-shot">↓ Pick a shot</span>
            )}
          </div>
          {fugi && (
            <MixReadout
              disco={false}
              frame={frame}
              total={total}
              fps={fps}
              loaded={loaded}
              jump={jump}
            />
          )}
          <div className="shots" onPointerLeave={() => inspect(null)}>
            {strip.frames.map((f, i) => (
              <button
                key={i}
                onPointerEnter={(e) => {
                  if (e.pointerType === 'mouse') inspect(f);
                }}
                onFocus={() => inspect(f)}
                onBlur={() => inspect(null)}
                onClick={() => {
                  inspect(null);
                  jump(f);
                }}
                title={time(f / fps)}
                aria-label={'Play from ' + time(f / fps)}
                aria-current={loaded && Math.floor((frame / total) * 12) === i}
                style={{
                  backgroundImage: 'url(' + assetPath(strip.src) + ')',
                  backgroundPosition: (i / 11) * 100 + '% center',
                }}
              />
            ))}
            <i style={{ left: (number / total) * 100 + '%' }} />
          </div>
          <div className="track-info">
            <span>{clip.title || project.title}</span>
            {listing?.chapters && (
              <details className="film-chapters">
                <summary>Chapters</summary>
                <nav aria-label="Film chapters">
                  {listing.chapters.map(({ seconds, label }) => (
                    <a
                      key={seconds}
                      href={`?t=${seconds}`}
                      onClick={(e) => {
                        if (
                          e.metaKey ||
                          e.ctrlKey ||
                          e.shiftKey ||
                          e.altKey ||
                          e.button !== 0
                        )
                          return;
                        e.preventDefault();
                        e.currentTarget.closest('details')!.open = false;
                        history.replaceState(
                          history.state,
                          '',
                          e.currentTarget.href,
                        );
                        jump(seconds * fps);
                      }}
                    >
                      {time(seconds)} {label}
                    </a>
                  ))}
                </nav>
              </details>
            )}
            <a target="_blank" rel="noreferrer" href={assetPath(clip.url)}>
              Open file ↗
            </a>
          </div>
        </div>
      ) : images.length > 1 ? (
        <div className="console">
          <div className="transport">
            <span>_STILLS / {pad(images.length)}</span>
            <small>Select to inspect</small>
          </div>
          <div className="stills" data-lenis-prevent-horizontal>
            {images.map((image, i) => (
              <button
                key={image.src + i}
                onClick={() => {
                  show(i);
                  open(image.src);
                }}
                aria-label={image.alt}
                aria-current={still === i}
              >
                <img
                  src={assetPath(imagePresentation(image.src).src)}
                  alt=""
                  loading="lazy"
                />
                <span>{pad(i + 1)}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
