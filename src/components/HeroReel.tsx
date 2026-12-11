import {ReelLayer} from './SignalLayer'
import { useEffect, useRef, useState } from 'react';
import { assetPath } from '../utils/assetPath';

export type ReelShot = { start: number; end: number; slug: string; title: string; tools: string[] };
type ReelManifest = { duration: number; shots: ReelShot[] };

/** The hero reel. Reports which project is on screen (from reel.json) so the HUD can name it. */
export function HeroReel({
  sectionRef,
  paused = false,
  onPlay,
  onShotChange,
  onProgressChange
}: {
  sectionRef: React.RefObject<HTMLElement | null>;
  paused?: boolean;
  onPlay?: () => void;
  onShotChange?: (shot: ReelShot) => void;
  onProgressChange?: (progress: number) => void;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [hasActivated, setHasActivated] = useState(() => !paused);
  const [manifest, setManifest] = useState<ReelManifest | null>(null);
  // The hand-drawn doodle montage (scripts/build-doodle-reel.py) is the hero. Alternates:
  // `?reel=collage` (scripts/build-collage-reel.py) and `?reel=classic` (plain reel).
  const [variant] = useState(() => {
    const requested = new URLSearchParams(window.location.search).get('reel');
    return requested === 'classic' ? 'reel' : requested === 'collage' ? 'reel-collage' : 'reel-doodle';
  });
  const [source] = useState(() => assetPath(`assets/generated/reel/${variant}-${window.matchMedia('(max-width: 760px)').matches ? 480 : 720}.mp4`));
  const poster = assetPath(`assets/generated/reel/${variant}-poster.jpg`);

  useEffect(() => {
    if (!paused) setHasActivated(true);
  }, [paused]);

  useEffect(() => {
    fetch(assetPath(`assets/generated/reel/${variant}.json`))
      .then((response) => (response.ok ? response.json() : null))
      .then((data: ReelManifest | null) => setManifest(data))
      .catch(() => setManifest(null));
  }, [variant]);

  // Track the shot under the playhead; report only when it changes.
  useEffect(() => {
    if (!manifest || (!onShotChange && !onProgressChange)) return undefined;
    let last = -1;
    const update = () => {
      const video = videoRef.current;
      const time = video?.currentTime ?? 0;
      const duration = video?.duration || manifest.duration || 1;
      if (onProgressChange) {
        onProgressChange(Math.max(0, Math.min(1, time / duration)));
      }
      if (onShotChange) {
        const index = Math.max(0, manifest.shots.findIndex((shot) => time >= shot.start && time < shot.end));
        if (index !== last) {
          last = index;
          onShotChange(manifest.shots[index]);
        }
      }
    };
    update();
    const interval = window.setInterval(update, 160);
    return () => window.clearInterval(interval);
  }, [manifest, onShotChange, onProgressChange, hasActivated]);

  // Only decode video while the hero is on screen and not paused.
  useEffect(() => {
    const video = videoRef.current;
    const section = sectionRef.current;
    if (!hasActivated || !video || !section) return undefined;
    if (paused) {
      video.pause();
      return undefined;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) void video.play().catch(() => undefined);
      else video.pause();
    });
    observer.observe(section);
    void video.play().catch(() => undefined);
    return () => observer.disconnect();
  }, [hasActivated, paused, sectionRef]);

  return (
    <div className="hero-reel" aria-hidden={hasActivated ? true : undefined}>
      {hasActivated ? (
        <video ref={videoRef} className="hero-reel__video" src={source} poster={poster} muted loop playsInline autoPlay={!paused} preload="metadata" />
      ) : (
        <img className="hero-reel__video" src={poster} alt="" fetchPriority="high" />
      )}
      {manifest&&<ReelLayer key={String(hasActivated)} shots={manifest.shots} doodle={variant==='reel-doodle'}/>}<div className="hero-reel__shade" />
      {!hasActivated ? (
        <button
          className="hero-reel__play"
          type="button"
          onClick={() => {
            setHasActivated(true);
            onPlay?.();
          }}
        >
          &gt; PLAY REEL_
        </button>
      ) : null}
    </div>
  );
}
