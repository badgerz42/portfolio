import { projectSearch } from '../utils/search';
import { WorkNetwork, ProfileLock, DepthPrint } from './WorkNetwork';
import {assetPath} from '../utils/assetPath'
import {TileLayer,useDebug} from './SignalLayer'
import { useEffect, useRef, useState } from 'react';
import type { PortfolioProject, ProjectKind } from '../data/projects';
import { projectHref } from '../utils/routes';
import { projectLoop, projectThumb, viewTransitionName } from '../utils/projectMedia';
import { ProjectThumb } from './ProjectThumb';

const filters: Array<{ kind: ProjectKind | 'all'; label: string }> = [
  { kind: 'all', label: 'all' },
  { kind: 'ai', label: 'ai' },
  { kind: '3d', label: '3d' },
  { kind: 'vfx', label: 'vfx' },
  { kind: 'product', label: 'product' },
  { kind: 'realtime', label: 'realtime' }
];

const slugOf = (project: PortfolioProject) => project.slug ?? '';

// Tile shapes follow position (not project) so the grid stays balanced whatever the order.
// Each pattern fills whole rows of the four-column grid, so no tile is left alone on a last row.
const tilePattern = ['lead', 'tall', 'std', 'std', 'wide', 'std', 'std'] as const;
const tilePatternOfEight = ['lead', 'tall', 'std', 'std', 'std', 'std', 'lead', 'wide'] as const;
const tileAt = (index: number, count: number) => {
  // Two tiles left over after a full pattern: two leads fill the last rows side by side.
  if (count % tilePattern.length === 2 && index >= count - 2) return 'lead';
  const pattern = count % tilePattern.length === 1 && index >= count - tilePatternOfEight.length ? tilePatternOfEight : tilePattern;
  const offset = pattern === tilePatternOfEight ? count - tilePatternOfEight.length : 0;
  return pattern[(index - offset) % pattern.length];
};
const matches = (project: PortfolioProject, filter: ProjectKind | 'all') => filter === 'all' || Boolean(project.kind?.includes(filter));
const kindLabel = (project: PortfolioProject) => (project.kind ?? []).filter((kind) => kind !== 'code').join(' / ').toUpperCase();

function projectBadges(project: PortfolioProject): string[] {
  const badges: string[] = [];
  if (project.breakdown?.length) badges.push('BREAKDOWN');
  if (project.turntables?.length) badges.push('360°');
  if (project.videos?.length) badges.push(project.layout === 'article' ? 'FILM' : 'VIDEO');
  return badges.slice(0, 2);
}

const canHover = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Silent loop that downloads on first hover (or first time in view on touch screens), then plays while active. */
function HoverLoop({ slug, active }: { slug: string; active: boolean }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [touchMode] = useState(() => !canHover());
  const [reducedMotion] = useState(prefersReducedMotion);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !touchMode || reducedMotion) return undefined;
    const observer = new IntersectionObserver(([entry]) => setInView(entry.intersectionRatio >= 0.6), { threshold: [0, 0.6, 1] });
    observer.observe(video);
    return () => observer.disconnect();
  }, [touchMode, reducedMotion]);

  const wanted = !reducedMotion && (active || (touchMode && inView));

  useEffect(() => {
    if (wanted) setLoaded(true);
  }, [wanted]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !loaded) return;
    if (wanted) void video.play().catch(() => undefined);
    else video.pause();
  }, [wanted, loaded]);

  return (
    <video
      ref={videoRef}
      className={`work-loop${wanted && loaded ? ' is-playing' : ''}`}
      src={loaded ? projectLoop(slug) : undefined}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden="true"
      tabIndex={-1}
    />
  );
}

function WorkTile({ project, index, count, immediate }: { project: PortfolioProject; index: number; count: number; immediate?: boolean }) {
  const [active, setActive] = useState(false);
  const slug = slugOf(project);
  const tile = tileAt(index, count);
  const lead = tile === 'lead';
  const badges = projectBadges(project);
  const debug=useDebug();

  return (
    <article
      className={`work-tile work-tile--${tile}`}
      data-reveal
      data-revealed={immediate ? '' : undefined}
      onPointerEnter={() => setActive(true)}
      onPointerLeave={() => setActive(false)}
      onFocus={() => setActive(true)}
      onBlur={() => setActive(false)}
    >
      <a href={projectHref(slug)} aria-describedby={`work-desc-${slug}`}>
        <div className="work-tile__media" style={{ viewTransitionName: viewTransitionName(slug) }}>
          <ProjectThumb
            slug={slug}
            alt={projectSearch(slug)?.alt || project.title}
            sizes={lead ? '(max-width: 760px) 100vw, 50vw' : '(max-width: 760px) 100vw, 25vw'}
            eager={lead}
            focus={project.coverFocus}
          />
          <HoverLoop slug={slug} active={active} /><TileLayer project={project} hover={active}/>
          {debug && <DepthPrint/>}
          <ProfileLock slug={slug} hover={active} />
        </div>
        {badges.length > 0 ? (
          <div className="work-tile__badges" aria-hidden="true">
            {badges.map((badge) => <span key={badge}>{badge}</span>)}
          </div>
        ) : null}
        <div className="work-tile__info">
          <span className="work-tile__index">_{String(index + 1).padStart(2, '0')}</span>
          <h3>{project.title}</h3>
          <p id={`work-desc-${slug}`}>{project.description}</p>
          <small>{[project.year, kindLabel(project)].filter(Boolean).join(' / ')}</small>
        </div>
      </a>
    </article>
  );
}

/** Terminal-style `ls -la` list with an image preview that trails the cursor. */
function ArchiveList({
  projects,
  filter,
  startIndex,
  isLead
}: {
  projects: PortfolioProject[];
  filter: ProjectKind | 'all';
  startIndex: number;
  isLead?: boolean;
}) {
  const previewRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef({ x: 0, y: 0, initialized: false });
  const [hovered, setHovered] = useState<string | null>(null);

  useEffect(() => {
    const preview = previewRef.current;
    if (!preview || !hovered || !canHover()) return undefined;
    let frame = 0;
    const position = {
      x: pointerRef.current.x,
      y: pointerRef.current.y,
      targetX: pointerRef.current.x,
      targetY: pointerRef.current.y
    };
    const onMove = (event: PointerEvent) => {
      position.targetX = event.clientX;
      position.targetY = event.clientY;
      pointerRef.current = { x: event.clientX, y: event.clientY, initialized: true };
    };
    const tick = () => {
      position.x += (position.targetX - position.x) * 0.18;
      position.y += (position.targetY - position.y) * 0.18;
      preview.style.transform = `translate3d(${position.x + 28}px, ${position.y - 90}px, 0)`;
      frame = window.requestAnimationFrame(tick);
    };
    if (pointerRef.current.initialized) {
      preview.style.transform = `translate3d(${position.x + 28}px, ${position.y - 90}px, 0)`;
    }
    window.addEventListener('pointermove', onMove, { passive: true });
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.cancelAnimationFrame(frame);
    };
  }, [hovered]);

  const visible = projects.filter((project) => matches(project, filter));
  if (visible.length === 0) return null;

  return (
    <div className={`archive${isLead ? ' archive--lead' : ''}`} data-reveal data-revealed={filter !== 'all' ? '' : undefined}>
      <div className="archive__head" aria-hidden="true">
        <span>$ ls -la ./archive</span>
        <span>{visible.length} entr{visible.length === 1 ? 'y' : 'ies'}</span>
      </div>
      <ul
        className="archive__list"
        onPointerMove={(event) => {
          pointerRef.current = { x: event.clientX, y: event.clientY, initialized: true };
        }}
        onPointerLeave={() => setHovered(null)}
      >
        {projects.map((project, index) => {
          const slug = slugOf(project);
          const hidden = !matches(project, filter);
          return (
            <li key={slug} hidden={hidden}>
              <a
                className="archive__row"
                href={projectHref(slug)}
                onPointerEnter={(event) => {
                  pointerRef.current = { x: event.clientX, y: event.clientY, initialized: true };
                  setHovered(slug);
                }}
                onFocus={() => setHovered(slug)}
                onBlur={() => setHovered(null)}
              >
                <span className="archive__index">_{String(startIndex + index + 1).padStart(2, '0')}</span>
                <span className="archive__year">{project.year ?? '—'}</span>
                <span className="archive__thumb" aria-hidden="true">
                  <img src={projectThumb(slug).fallback} alt="" loading="lazy" decoding="async" />
                </span>
                <strong className="archive__title">{project.title}</strong>
                <span className="archive__role">{project.role}</span>
                <span className="archive__tools">{project.tools?.slice(0, 3).join(', ')}</span>
                <span className="archive__arrow" aria-hidden="true">-&gt;</span>
              </a>
            </li>
          );
        })}
      </ul>
      <div className={`archive__preview${hovered ? ' is-visible' : ''}`} ref={previewRef} aria-hidden="true">
        {hovered ? (
          <div className="archive__preview-frame is-active" key={hovered}>
            <img src={projectThumb(hovered).fallback} alt="" decoding="async" />
            <video src={projectLoop(hovered)} muted loop playsInline autoPlay /><img className="archive-z" src={assetPath("assets/generated/depth/"+hovered+".webp")} alt="Estimated depth" />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function WorkShowcase({ featured, archive }: { featured: PortfolioProject[]; archive: PortfolioProject[] }) {
  const [filter, setFilter] = useState<ProjectKind | 'all'>('all');
  const [hasFiltered, setHasFiltered] = useState(false);
  const visibleFeatured = filter === 'all' ? featured : featured.filter((project) => matches(project, filter));
  const visibleArchive = archive.filter((project) => matches(project, filter));
  const matchingCount = visibleFeatured.length + visibleArchive.length;

  return (
    <div className="work-showcase">
      <div className="work-filters" role="group" aria-label="Filter projects by discipline">
        <span className="work-filters__prompt" aria-hidden="true">$ work</span>
        {filters.map((item) => (
          <button
            type="button"
            key={item.kind}
            aria-pressed={filter === item.kind}
            onClick={() => {
              setFilter(item.kind);
              setHasFiltered(true);
            }}
          >
            --{item.label}
          </button>
        ))}
        <span className="work-filters__count" aria-live="polite">{matchingCount} match{matchingCount === 1 ? '' : 'es'}</span>
      </div>

      {visibleFeatured.length > 0 ? (
        <div className="work-bento" key={filter}>
          <WorkNetwork projects={visibleFeatured} />
          {visibleFeatured.map((project, index) => (
            <WorkTile
              project={project}
              index={index}
              count={visibleFeatured.length}
              immediate={hasFiltered}
              key={slugOf(project)}
            />
          ))}
        </div>
      ) : null}

      {archive.length > 0 ? (
        <ArchiveList
          projects={archive}
          filter={filter}
          startIndex={visibleFeatured.length}
          isLead={visibleFeatured.length === 0}
        />
      ) : null}
    </div>
  );
}
