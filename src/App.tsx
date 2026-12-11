import search from '../content/search.json';
import {projectSearch} from './utils/search';
import {HomeField} from "./components/HomeField";
import {WordSignal} from "./components/WordSignal";
import {Portrait} from "./components/Portrait";
import {Signature} from "./components/Signature";
import {SignalProvider,DebugSwitch} from './components/SignalLayer'
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ArticleIndex } from './components/ArticleIndex';
import { AsciiBunny } from './components/AsciiBunny';
import { DiscoProcess } from './components/DiscoProcess';
import { ContactBlock } from './components/ContactBlock';
import { ContentPage } from './components/ContentPage';
import { GlitchText } from './components/GlitchText';
import { HeroReel, type ReelShot } from './components/HeroReel';
import { NowPlaying } from './components/NowPlaying';
import { HeroTerminalLine } from './components/HeroTerminalLine';
import { NotFoundPage } from './components/NotFoundPage';
import { ProjectDetailPage } from './components/ProjectDetailPage';
import { SocialIcons } from './components/SocialIcons';
import { WorkShowcase } from './components/WorkShowcase';
import { articles, featuredArticle, getArticle, getPage, pages } from './data/content';
import { archiveProjects, featuredProjects, getProject } from './data/projects';
import { availability, contactEmail, profileFacts } from './data/profile';
import { useReveal } from './hooks/useReveal';
import { useSmoothScroll } from './hooks/useSmoothScroll';
import { assetPath } from './utils/assetPath';
import { articleHref, homeHref, homeSectionHref, pageHref, pathWithoutBase, projectHref } from './utils/routes';

type Route =
  | { type: 'home'; section?: HomeSection }
  | { type: 'article'; slug: string }
  | { type: 'page'; slug: string }
  | { type: 'project'; slug: string };

type ActiveBunny = 'hero' | 'work';
type HomeSection = 'work' | 'process' | 'articles' | 'about' | 'contact';

const homeSections: HomeSection[] = ['work', 'process', 'articles', 'about', 'contact'];

const navLinks: Array<{ href: string; label: string; section: HomeSection }> = [
  { href: homeSectionHref('work'), label: 'Work', section: 'work' },
  { href: homeSectionHref('process'), label: 'Process', section: 'process' },
  ...(articles.length > 0 ? [{ href: homeSectionHref('articles'), label: 'Articles', section: 'articles' as HomeSection }] : []),
  { href: homeSectionHref('about'), label: 'About', section: 'about' },
  { href: homeSectionHref('contact'), label: 'Contact', section: 'contact' }
];


function parseRouteValue(cleaned: string): Route {
  if (cleaned.startsWith('articles/')) return { type: 'article', slug: cleaned.replace('articles/', '') };
  if (cleaned.startsWith('pages/')) return { type: 'page', slug: cleaned.replace('pages/', '') };
  if (cleaned.startsWith('projects/')) return { type: 'project', slug: cleaned.replace('projects/', '') };
  const section = homeSections.find((candidate) => candidate === cleaned);
  return { type: 'home', section };
}

function parseLocationRoute(): Route {
  const legacyHash = window.location.hash.match(/^#\/(.+)/);
  if (legacyHash) return parseRouteValue(legacyHash[1].replace(/^\/+|\/+$/g, ''));

  const pathRoute = parseRouteValue(pathWithoutBase(window.location.pathname));
  if (pathRoute.type !== 'home') return pathRoute;

  const section = window.location.hash.replace(/^#/, '');
  return parseRouteValue(section);
}

function useLocationRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseLocationRoute());

  useEffect(() => {
    const onLocationChange = () => setRoute(parseLocationRoute());
    window.addEventListener('hashchange', onLocationChange);
    window.addEventListener('popstate', onLocationChange);
    return () => {
      window.removeEventListener('hashchange', onLocationChange);
      window.removeEventListener('popstate', onLocationChange);
    };
  }, []);

  return route;
}

function useHomeSectionScroll(route: Route) {
  useEffect(() => {
    if (route.type !== 'home') return undefined;

    const frame = window.requestAnimationFrame(() => {
      if (route.section) {
        document.getElementById(route.section)?.scrollIntoView({ block: 'start', behavior: 'auto' });
        return;
      }

      window.scrollTo({ top: 0, behavior: 'auto' });
    });

    return () => window.cancelAnimationFrame(frame);
  }, [route]);
}

type RouteMetadata = {
  title: string;
  description: string;
  image: string;
  canonicalPath: string;
  type: 'website' | 'article';
};

function setMetaContent(selector: string, attribute: 'name' | 'property', key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

function useRouteMetadata(metadata: RouteMetadata) {
  useEffect(() => {
    const canonicalUrl = new URL(metadata.canonicalPath, window.location.origin).href;
    const imageUrl = new URL(assetPath(metadata.image), window.location.origin).href;
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');

    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }

    document.title = metadata.title;
    canonical.href = canonicalUrl;
    setMetaContent('meta[name="description"]', 'name', 'description', metadata.description);
    setMetaContent('meta[property="og:title"]', 'property', 'og:title', metadata.title);
    setMetaContent('meta[property="og:description"]', 'property', 'og:description', metadata.description);
    setMetaContent('meta[property="og:type"]', 'property', 'og:type', metadata.type);
    setMetaContent('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    setMetaContent('meta[property="og:image"]', 'property', 'og:image', imageUrl);
    setMetaContent('meta[name="twitter:card"]', 'name', 'twitter:card', 'summary_large_image');
    setMetaContent('meta[name="twitter:title"]', 'name', 'twitter:title', metadata.title);
    setMetaContent('meta[name="twitter:description"]', 'name', 'twitter:description', metadata.description);
    setMetaContent('meta[name="twitter:image"]', 'name', 'twitter:image', imageUrl);
  }, [metadata]);
}

function Cipher({text}:{text:string}){
 const [value,setValue]=useState(text)
 const timer=useRef(0)
 useEffect(()=>()=>clearInterval(timer.current),[])
 return <span aria-label={text} onPointerEnter={()=>{
 if(matchMedia('(prefers-reduced-motion: reduce)').matches)return
 let n=0;clearInterval(timer.current)
 timer.current=window.setInterval(()=>{
 setValue(text.slice(0,n)+text.slice(n).replace(/./g,()=>'01$&@+%?'[Math.floor(Math.random()*8)]))
 if(n++>=text.length)clearInterval(timer.current)
 },28)
 }}>{value}</span>
}
function SiteNav({ activeSection }: { activeSection?: HomeSection }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(() => window.scrollY > 24);

  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className={`site-nav${isScrolled ? ' site-nav--scrolled' : ''}${isMenuOpen ? ' site-nav--open' : ''}`}>
      <a className="site-nav__brand" href={homeHref}>
        <Signature/>
        <span>VLAD MAFTEI<i className="prompt-caret">_</i></span>
        <small><b>VFX</b><b>/</b><b>3D</b><b>/</b><b>AI</b></small>
      </a>
      <DebugSwitch/><button className="site-nav__toggle" type="button" aria-label="Toggle navigation" aria-controls="main-navigation" aria-expanded={isMenuOpen} onClick={() => setIsMenuOpen((current) => !current)}>
        <span />
        <span />
        <span />
      </button>
      <nav aria-label="Main navigation" id="main-navigation">
        {navLinks.map((link) => (
          <a
            className={activeSection === link.section ? 'is-active' : undefined}
            href={link.href}
            aria-current={activeSection === link.section ? 'location' : undefined}
            key={link.href}
            onClick={() => setIsMenuOpen(false)}
          >
            <Cipher text={link.label}/>
          </a>
        ))}
      </nav>
    </header>
  );
}

function useActiveHomeSection(): HomeSection | undefined {
  const [activeSection, setActiveSection] = useState<HomeSection>();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const activationLine = Math.min(window.innerHeight * 0.34, 300);
      let current: HomeSection | undefined;

      for (const section of homeSections) {
        const element = document.getElementById(section);
        const bounds = element?.getBoundingClientRect();
        if (bounds && bounds.top <= activationLine && bounds.bottom > activationLine) current = section;
      }

      setActiveSection(current);
    };
    const schedule = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
    };
  }, []);

  return activeSection;
}

function SectionHeader({
  eyebrow,
  titleId,
  title,
  children
}: {
  eyebrow: string;
  titleId: string;
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-header">
      <p className="eyebrow">_{eyebrow}</p>
      <h2 id={titleId}>{title}</h2>
      {children ? <div className="section-header__copy">{children}</div> : null}
    </div>
  );
}

function useActiveHomeBunny(): ActiveBunny {
  const [activeBunny, setActiveBunny] = useState<ActiveBunny>('hero');

  useEffect(() => {
    let frame = 0;

    const updateActiveBunny = () => {
      frame = 0;
      const workSection = document.querySelector<HTMLElement>('#work');
      if (!workSection) return;

      const workBounds = workSection.getBoundingClientRect();
      const workIsFocus = workBounds.top <= window.innerHeight * 0.28
        && workBounds.bottom >= window.innerHeight * 0.2;

      setActiveBunny(workIsFocus ? 'work' : 'hero');
    };

    const scheduleUpdate = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(updateActiveBunny);
    };

    updateActiveBunny();
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return activeBunny;
}

function HomePage() {
  const heroRef = useRef<HTMLElement>(null);
  const [nowPlaying, setNowPlaying] = useState<ReelShot | null>(null);
  const [reelPaused, setReelPaused] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [reelProgress, setReelProgress] = useState(0);
  const activeBunny = useActiveHomeBunny();
  const activeSection = useActiveHomeSection();
  useReveal('home');

  return (
    <>
      <HomeField />
      <SiteNav activeSection={activeSection} />

      <section className="hero" ref={heroRef} aria-labelledby="hero-title">
        {/* The reel owns the first screen; only faint camera-style readouts sit on it. */}
        <div className="hero-stage">
          <HeroReel
            sectionRef={heroRef}
            paused={reelPaused}
            onPlay={() => setReelPaused(false)}
            onShotChange={setNowPlaying}
            onProgressChange={setReelProgress}
          />
          <div className="hero-hud">
            <div className="hero-hud__lines">
              <NowPlaying shot={nowPlaying} />
              <HeroTerminalLine /><small className="keys">J / K / L　−1s / pause / +1s　 ·　1–4 sections　 ·　B bunny</small>
            </div>
            <div className="hero-hud__meta">
              <div className="hero-hud__controls">
                <span className="hero-hud__label">REEL / 2025—2026</span>
                <button
                  type="button"
                  className="hero-reel__toggle"
                  aria-pressed={reelPaused}
                  aria-label={reelPaused ? 'Resume hero reel' : 'Pause hero reel'}
                  onClick={() => setReelPaused((current) => !current)}
                >
                  {reelPaused ? '[PLAY]' : '[PAUSE]'}
                </button>
              </div>
              <div className="hero-reel__progress">
                <input type="range" min="0" max="1" step="0.001" aria-label="Seek reel" value={reelProgress} onChange={(e)=>{
                  const v=heroRef.current?.querySelector('video')
                  if(v&&Number.isFinite(v.duration)){v.currentTime=v.duration*Number(e.target.value);setReelProgress(Number(e.target.value))}
                }}/>
                <span style={{ transform: `scaleX(${reelProgress})` }} />
              </div>
            </div>
          </div>
        </div>
        <div className="hero-identity">
          <div className="hero-identity__name">
            <h1 id="hero-title">
              <GlitchText text="VLAD" as="span" className="hero-name-line hero-name-line--vlad" />
              <GlitchText text="MAFTEI" as="span" className="hero-name-line" />
            </h1>
            <p className="eyebrow">3D generalist / VFX / AI video — Bucharest</p>
            <p className="hero-status"><i aria-hidden="true" /> {availability}</p>
          </div>
          <p className="hero-summary">
            I make cinematic images with 3D, simulation and generative video: creature animation and fur,
            product CGI and digital humans, LTX film sequences and point-cloud music videos.
          </p>
          {/* Buttons and social icons share one row so they always line up. */}
          <div className="hero-identity__actions">
            <a className="button button--signal" href={homeSectionHref('work')}>&gt; View work_</a>
            <a className="button" href={`mailto:${contactEmail}`}>Email me</a>
            <SocialIcons className="hero-social" />
          </div>
        </div>
      </section>

      <section id="work" className="work-section" aria-labelledby="work-title">
        {activeBunny === 'work' ? <AsciiBunny key="work-bunny" variant="work" /> : null}
        <SectionHeader eyebrow="WORK" titleId="work-title" title="Selected work">
          <p>AI video, CGI, simulation and product work. Pieces play on hover (or as you scroll on a phone); older projects live in the archive below.</p>
        </SectionHeader>
        <WorkShowcase featured={featuredProjects} archive={archiveProjects} />
      </section>

      <DiscoProcess />

      {articles.length > 0 ? (
        <section id="articles" className="articles-section" aria-labelledby="articles-title">
          <SectionHeader eyebrow="ARTICLES / CASE STUDIES" titleId="articles-title" title="Field Notes">
            <p>
              {featuredArticle ? <>Current featured note: <a href={featuredArticle.href}>{featuredArticle.title}</a>.</> : null}
            </p>
          </SectionHeader>
          <ArticleIndex articles={articles} />
        </section>
      ) : null}

      <section id="about" className="pages-section about-section" aria-labelledby="about-title">
        <div className="profile-lead"><Portrait/>
        <SectionHeader eyebrow="ABOUT" titleId="about-title" title="Artist profile">
          <p>
            3D generalist from Bucharest working across VFX, product CGI, digital humans, procedural motion and
            AI-driven image and video. I like projects where image-making, lookdev, motion and technical problem
            solving meet. <a href={pageHref('about')}>Full profile -&gt;</a>
          </p>
        </SectionHeader>
        </div>
        <dl className="profile-facts">
          {profileFacts.map((group) => (
            <div key={group.label} data-reveal>
              <dt>{group.label}</dt>
              {group.items.map((item) => <dd key={item}>{item}</dd>)}
            </div>
          ))}
        </dl>
      </section>

      <section id="contact" className="contact-section" aria-labelledby="contact-title">
        <SectionHeader eyebrow="CONTACT" titleId="contact-title" title="Let's make something">
          <p>Commissions, collaborations, breakdown requests or availability: email is fastest.</p>
        </SectionHeader>
        <ContactBlock />
      </section>

      <footer className="site-footer">
        <div className="site-footer__credits">
          <span>_SELECTED CREDITS</span>
          <p>StaticVFX · Medify · Framebreed · INDG / Philips</p>
        </div>
        <div className="site-footer__meta">
          <span>Vlad Maftei — Bucharest / Remote</span>
          <nav aria-label="Footer links">
            <a href={pageHref('about')}>Full profile</a>
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
            <a
              href={homeHref}
              onClick={(event) => {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              ^ TOP
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}

export function App() {
  const route = useLocationRoute();
  useSmoothScroll();
  useHomeSectionScroll(route);
  const article = route.type === 'article' ? getArticle(route.slug) : undefined;
  const page = route.type === 'page' ? getPage(route.slug) : undefined;
  const project = route.type === 'project' ? getProject(route.slug) : undefined;
  const orderedProjects = [...featuredProjects, ...archiveProjects];
  const projectIndex = project ? orderedProjects.findIndex((candidate) => candidate.slug === project.slug) : -1;
  const previousProject = projectIndex >= 0 ? orderedProjects[(projectIndex - 1 + orderedProjects.length) % orderedProjects.length] : undefined;
  const nextProject = projectIndex >= 0 ? orderedProjects[(projectIndex + 1) % orderedProjects.length] : undefined;
  const defaultImage = 'assets/share/vladmaftei-share.jpg';
  const listing = projectSearch(project?.slug);
  const metadata: RouteMetadata = project
    ? {
      title: `${listing?.title || project.title} — Vlad Maftei`,
      description: listing?.description ?? project.description ?? `${project.title}, a portfolio project by Vlad Maftei.`,
      image: project.cover,
      canonicalPath: projectHref(project.slug ?? (route.type === 'project' ? route.slug : '')),
      type: 'article'
    }
    : article
      ? {
        title: `${article.title} — Vlad Maftei`,
        description: article.excerpt ?? `${article.title}, a field note by Vlad Maftei.`,
        image: article.cover ?? defaultImage,
        canonicalPath: articleHref(article.slug),
        type: 'article'
      }
      : page
        ? {
          title: page.slug === 'about' ? search.about.title : `${page.title} — Vlad Maftei`,
          description: page.excerpt ?? `${page.title} — Vlad Maftei.`,
          image: page.cover ?? defaultImage,
          canonicalPath: pageHref(page.slug),
          type: 'website'
        }
        : {
          ...search.home,
          image: defaultImage,
          canonicalPath: homeHref,
          type: 'website'
        };
  useRouteMetadata(metadata);

  return (
    <SignalProvider><main className="site-shell">
      <WordSignal />
      <div className="crt-overlay" aria-hidden="true" />
      {route.type === 'article' && article ? <ContentPage document={article} /> : null}
      {route.type === 'page' && page ? <ContentPage document={page} /> : null}
      {route.type === 'project' && project ? <ProjectDetailPage project={project} previousProject={previousProject} nextProject={nextProject} /> : null}
      {route.type === 'home' ? <HomePage /> : null}
      {((route.type === 'article' && !article) || (route.type === 'page' && !page) || (route.type === 'project' && !project)) ? <NotFoundPage /> : null}
    </main></SignalProvider>
  );
}
