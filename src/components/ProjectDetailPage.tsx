import { galleryAlt } from '../utils/search';
import { DebugSwitch, ClipReadout } from './SignalLayer';
import { useEffect, useRef, useState } from 'react';
import { AsciiBunny } from './AsciiBunny';
import type { PortfolioProject } from '../data/projects';
import { assetPath } from '../utils/assetPath';
import {
  ContentRenderer,
  extractContentEmbeds,
  extractContentHeadings,
  extractContentImages,
} from './ContentRenderer';
import { TurntableViewer } from './TurntableViewer';
import { homeHref, homeSectionHref, projectHref } from '../utils/routes';
import { imagePresentation } from '../utils/imagePreview';
import {
  ProjectContentsNav,
  type ProjectContentsItem,
} from './ProjectContentsNav';
import { ImageViewer, type ViewerImage } from './ImageViewer';
import { BreakdownSlider } from './BreakdownSlider';
import { useReveal } from '../hooks/useReveal';
import { ProjectThumb } from './ProjectThumb';
import { ProjectDeck, hasStrip } from './ProjectDeck';

type ProjectVideoData = NonNullable<PortfolioProject['videos']>[number];

function ProjectVideo({
  projectTitle,
  video,
  index,
}: {
  projectTitle: string;
  video: ProjectVideoData;
  index: number;
}) {
  const [isLoaded, setIsLoaded] = useState(false);
  // 9:16 films stay inside the 16:9 frame their poster used instead of growing to their own height.
  const [isPortrait, setIsPortrait] = useState(false);
  const isLocal =
    /\.(mp4|webm|mov)(\?|#|$)/i.test(video.url) ||
    video.url.startsWith('assets/');
  const title = video.title ?? `${projectTitle} video ${index + 1}`;

  return (
    <article className="project-video">
      {isLocal && !isLoaded ? (
        <button
          className="project-video__poster"
          type="button"
          onClick={() => setIsLoaded(true)}
          aria-label={`Play ${title}`}
        >
          {video.poster ? (
            <img src={assetPath(video.poster)} alt="" loading="lazy" />
          ) : null}
          <span>PLAY VIDEO</span>
        </button>
      ) : isLocal ? (
        <>
          <video
            src={assetPath(video.url)}
            poster={video.poster ? assetPath(video.poster) : undefined}
            controls
            autoPlay
            preload="metadata"
            className={isPortrait ? 'is-portrait' : undefined}
            onLoadedMetadata={(event) =>
              setIsPortrait(
                event.currentTarget.videoHeight >
                  event.currentTarget.videoWidth,
              )
            }
          />
          <ClipReadout />
        </>
      ) : (
        <iframe
          src={video.url}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      )}
      <a
        href={isLocal ? assetPath(video.url) : video.url}
        target="_blank"
        rel="noreferrer"
      >
        {video.title ?? `Open ${video.platform ?? 'video'} source`}
      </a>
    </article>
  );
}

export function ProjectDetailPage({
  project,
  previousProject,
  nextProject,
}: {
  project: PortfolioProject;
  previousProject?: PortfolioProject;
  nextProject?: PortfolioProject;
}) {
  const nav = useRef<HTMLElement>(null);
  const [showHome, setShowHome] = useState(false);
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      setShowHome(entry.boundingClientRect.bottom < 1);
    });
    observer.observe(nav.current!);
    return () => observer.disconnect();
  }, []);
  const [isTextHidden, setIsTextHidden] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState<number | null>(null);
  const gallery = project.gallery?.length ? project.gallery : [project.cover];
  const videos = (project.videos ?? []).filter((v) => !hasStrip(v));
  // Role and tags overlap ("CREATURE ANIMATION" vs "Creature" / "Animation"), so keep distinct items only.
  const roleParts = (project.role ?? '')
    .split('/')
    .map((item) => item.trim())
    .filter(Boolean);
  const roleWords = new Set(
    roleParts
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((word) => word.length > 1),
  );
  const extraTags = (project.tags ?? [])
    .map((item) => item.trim())
    .filter((item) => {
      if (!item || item.toLowerCase() === 'latest') return false;
      const words = item
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter((word) => word.length > 1);
      return words.length === 0 || !words.every((word) => roleWords.has(word));
    });
  const meta = [
    ...new Map(
      [project.year, ...roleParts, ...extraTags]
        .filter((item): item is string => Boolean(item))
        .map((item) => [item.toLowerCase(), item] as const),
    ).values(),
  ].slice(0, 6);
  const slug = project.slug ?? '';
  useReveal(slug);
  const body = Array.isArray(project.body)
    ? project.body.join('\n')
    : project.body;
  const isArticleLayout = project.layout === 'article';
  const contentImages = body ? extractContentImages(body) : [];
  const bodyEmbeds = body ? extractContentEmbeds(body) : [];
  const breakdownSlider = project.breakdown?.length ? (
    <BreakdownSlider
      pairs={project.breakdown}
      title={project.title}
      ratio={project.breakdownRatio}
    />
  ) : null;
  const embeds = {
    breakdown: breakdownSlider,
    turntables: project.turntables?.length ? (
      <TurntableViewer turntables={project.turntables} title={project.title} />
    ) : null,
  };
  const viewerImages: ViewerImage[] = [
    ...(isArticleLayout
      ? []
      : gallery.map((src, index) => ({
          src,
          alt: galleryAlt(project, index),
        }))),
    ...contentImages.map((item, index) => ({
      src: item.src,
      alt: item.alt || `${project.title} process image ${index + 1}`,
    })),
  ];
  const contents: ProjectContentsItem[] =
    project.contents ??
    (body
      ? extractContentHeadings(body)
          .filter((heading) => heading.level === 2)
          .slice(0, 4)
          .map((heading) => ({
            label: heading.text.toUpperCase(),
            target: heading.id,
          }))
      : []);
  const openImage = (src: string) => {
    const index = viewerImages.findIndex((item) => item.src === src);
    if (index >= 0) setActiveImageIndex(index);
  };

  return (
    <article
      className={`content-page project-detail-page${isArticleLayout ? ' project-detail-page--article' : ''}${isTextHidden ? ' project-detail-page--text-hidden' : ''}`}
    >
      <nav ref={nav} className="content-nav" aria-label="Project navigation">
        <a href={homeHref}>&lt; HOME</a>
        <span className="content-nav__sep" aria-hidden="true">
          /
        </span>
        <a href={homeSectionHref('work')}>WORK</a>
        {project.sourceUrl ? (
          <>
            <span className="content-nav__sep" aria-hidden="true">
              /
            </span>
            <a href={project.sourceUrl} target="_blank" rel="noreferrer">
              {project.sourceLabel ?? 'ARTSTATION'}
            </a>
          </>
        ) : null}
        <DebugSwitch />
      </nav>

      <div className="project-utility-rail">
        {showHome ? (
          <a className="rail-home" href={homeHref}>&lt; Home</a>
        ) : (
          <span className="route-label">
            <b>./</b>
            {slug}
            <i>_</i>
          </span>
        )}
        <div className="project-view-tools" aria-label="Project view controls">
          <button
            type="button"
            aria-pressed={isTextHidden}
            onClick={() => setIsTextHidden((current) => !current)}
          >
            {isTextHidden ? 'SHOW TEXT' : 'HIDE TEXT'}
          </button>
        </div>
        <ProjectContentsNav items={contents} />
      </div>

      <ProjectDeck
        key={slug}
        project={project}
        images={viewerImages}
        open={openImage}
      />

      <header className="content-hero project-detail-hero">
        <p className="eyebrow">_PROJECT DOSSIER</p>
        <div className="project-title-shell">
          <h1>{project.title}</h1>
        </div>
        <p className="content-hero__meta">{meta.join(' / ')}</p>
        {!!project.tools?.length && (
          <details className="pipeline">
            <summary>
              Pipeline <span>[{project.tools.length}]</span>
            </summary>
            <ul>
              {project.tools.map((tool) => (
                <li key={tool}>{tool}</li>
              ))}
            </ul>
          </details>
        )}
        {project.description ? (
          <p className="content-hero__excerpt">{project.description}</p>
        ) : null}
      </header>

      {videos.length > 0 ? (
        <section
          className="project-videos"
          aria-label={`${project.title} videos`}
        >
          <p className="eyebrow">_VIDEO SIGNALS</p>
          <div className="project-video-stage">
            <div
              className={`project-video-grid${videos.length === 1 ? ' project-video-grid--single' : ''}`}
            >
              {videos.map((video, index) => (
                <ProjectVideo
                  projectTitle={project.title}
                  video={video}
                  index={index}
                  key={`${video.url}-${index}`}
                />
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {!isArticleLayout ? (
        <section
          className="project-gallery"
          aria-label={`${project.title} gallery`}
        >
          {gallery.map((image, index) => {
            const presentation = imagePresentation(image);
            return (
              <figure
                className="content-image scanline-image"
                key={`${image}-${index}`}
              >
                {index === 0 ? <AsciiBunny variant="project" /> : null}
                <button
                  className="project-gallery__image-link"
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`Inspect ${project.title} artwork ${index + 1} full resolution`}
                  onClick={() => openImage(image)}
                >
                  <img
                    src={assetPath(presentation.src)}
                    alt={galleryAlt(project, index)}
                    loading={index === 0 ? 'eager' : 'lazy'}
                    width={presentation.width}
                    height={presentation.height}
                  />
                  <span>INSPECT FULL RESOLUTION</span>
                </button>
              </figure>
            );
          })}
        </section>
      ) : null}

      {body ? (
        <section
          className="project-breakdown"
          aria-label={`${project.title} breakdown`}
        >
          {project.slug === 'fugi-visualizer' ? (
            <div className="f1r-love-bunny-field" aria-hidden="true">
              <AsciiBunny variant="love" />
            </div>
          ) : null}
          {project.breakdown?.length && !bodyEmbeds.includes('breakdown')
            ? breakdownSlider
            : null}
          <ContentRenderer
            body={body}
            onImageOpen={openImage}
            embeds={embeds}
          />
        </section>
      ) : null}

      {previousProject && nextProject ? (
        <footer className="project-exit-nav" aria-label="More projects">
          <a
            className="project-exit-nav__previous"
            href={projectHref(previousProject.slug ?? '')}
          >
            <ProjectThumb slug={previousProject.slug!} alt="" sizes="350px" />
            <span>&larr; PREVIOUS PROJECT</span>
            <strong>{previousProject.title}</strong>
          </a>
          <a
            className="project-exit-nav__archive"
            href={homeSectionHref('work')}
          >
            WORK ARCHIVE
          </a>
          <a
            className="project-exit-nav__next"
            href={projectHref(nextProject.slug ?? '')}
          >
            <ProjectThumb slug={nextProject.slug!} alt="" sizes="350px" />
            <span>NEXT PROJECT &rarr;</span>
            <strong>{nextProject.title}</strong>
          </a>
        </footer>
      ) : null}

      <ImageViewer
        images={viewerImages}
        activeIndex={activeImageIndex}
        onClose={() => setActiveImageIndex(null)}
        onIndexChange={setActiveImageIndex}
      />
    </article>
  );
}
