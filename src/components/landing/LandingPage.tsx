import React, { useState, useId, useRef, useEffect } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Cpu,
  FileCheck,
  Gauge,
  Mail,
  Menu,
  ShieldCheck,
  X,
} from 'lucide-react';
import QuickJobLogo from '../common/QuickJobLogo';
import {
  QUICKJOB_THEMES,
  QuickJobHallmarkThemeId,
} from '../../styles/quickjobThemes';

export interface LandingPageProps {
  themeId: QuickJobHallmarkThemeId;
  onChangeTheme: (theme: QuickJobHallmarkThemeId) => void;
  isAuthenticated: boolean;
  onOpenSignIn: () => void;
  onOpenWorkspace: () => void;
}

interface WorkspaceCaptureItem {
  id: 'discover' | 'career_pages' | 'resume_optimizer';
  label: string;
  imageSrc: string;
  imageAlt: string;
  summary: string;
  detail: string;
}

const WORKSPACE_CAPTURES: ReadonlyArray<WorkspaceCaptureItem> = [
  {
    id: 'resume_optimizer',
    label: 'Resume studio',
    imageSrc: '/captures/resume-optimizer.webp',
    imageAlt:
      'QuickJob ATS Resume Tailoring Studio showing Gemini dual-key readiness and job description input',
    summary: 'Gemini tailoring workspace paired with deterministic ATS evaluation',
    detail:
      'Load a target posting from Discover and generate a tailored Word resume with locked personal details.',
  },
  {
    id: 'career_pages',
    label: 'Career pages',
    imageSrc: '/captures/career-pages.webp',
    imageAlt:
      'QuickJob Career Pages index listing 859 verified companies across Greenhouse, Ashby, and Lever',
    summary: 'Directory of 859 verified employer boards grouped by ATS source',
    detail:
      'Jump directly to company career pages on Greenhouse, Ashby, and Lever without aggregator detours.',
  },
  {
    id: 'discover',
    label: 'Discover feed',
    imageSrc: '/captures/discover.webp',
    imageAlt:
      'QuickJob Discover workspace showing role filters, company listings, and live search controls',
    summary: 'Unified search and sidebar filters across direct company boards',
    detail:
      'Filter by channel, work mode, or seniority, and inspect ATS compatibility before opening.',
  },
];

const WORKFLOW_STEPS = [
  {
    index: '01',
    title: 'Discover direct openings',
    description:
      'Query indexed company boards alongside live searches from one workspace bar.',
  },
  {
    index: '02',
    title: 'Compute deterministic fit',
    description:
      'Check role overlap, technical keywords, and missing phrases before modifying a line.',
  },
  {
    index: '03',
    title: 'Tailor resume with Gemini',
    description:
      'Align summary and bullet phrasing to the posting while locking identity fields and factual scope.',
  },
  {
    index: '04',
    title: 'Export clean Word files',
    description:
      'Download formatted DOCX files structured for corporate applicant tracking parsers.',
  },
];

const SAMPLE_SKILLS = [
  { id: 'fastapi', label: 'FastAPI', weight: 28 },
  { id: 'postgres', label: 'PostgreSQL', weight: 22 },
  { id: 'typescript', label: 'TypeScript', weight: 20 },
  { id: 'queues', label: 'Worker queues', weight: 18 },
  { id: 'docker', label: 'Docker', weight: 12 },
];

const ENGINE_CAPABILITIES = [
  {
    id: 'realtime',
    title: 'Real-time',
    subtitle: 'Deterministic local ATS overlap ranking',
    icon: 'gauge',
  },
  {
    id: 'export',
    title: 'Single-column',
    subtitle: 'Parser-safe DOCX and PDF exports',
    icon: 'file',
  },
  {
    id: 'multikey',
    title: 'Multi-key',
    subtitle: 'Automatic Gemini fallback engine',
    icon: 'cpu',
  },
  {
    id: 'zerofake',
    title: 'Zero-fake',
    subtitle: 'Verified dates and metric guardrails',
    icon: 'shield',
  },
] as const;

const SEARCH_TRAPS = [
  {
    title: 'One generic resume for 200 jobs',
    description:
      'ATS parsers rank static resumes low and automated screens drop them early.',
  },
  {
    title: 'Delayed aggregator reposts',
    description:
      'Crowd boards surface openings days after corporate portals start reviewing.',
  },
  {
    title: 'Fabricated AI metrics',
    description:
      'Unchecked writers invent percentages or employers that fail technical screening.',
  },
];

const QUICKJOB_ADVANTAGES = [
  {
    title: 'Role-specific ATS resume in seconds',
    description:
      'Aligns summary, skills, and CAR/XYZ bullets with real-time keyword coverage.',
  },
  {
    title: '859 direct corporate ATS feeds',
    description:
      'Pulls openings directly from Greenhouse, Lever, Ashby, and SmartRecruiters.',
  },
  {
    title: 'Deterministic safety guardrails',
    description:
      'Locks contacts, employers, and dates while flagging unverified impact numbers.',
  },
];

const PRICING_PLANS = [
  {
    id: 'starter',
    tier: 'Starter',
    price: '₹0',
    cadence: '/ month',
    summary: 'For candidates exploring direct corporate job feeds.',
    featured: false,
    cta: 'Sign in to start',
    ctaSignedIn: 'Open Starter',
    features: [
      'Access 859+ corporate ATS feeds',
      'Deterministic resume skill matching',
      'Save and archive role leads',
    ],
  },
  {
    id: 'pro',
    tier: 'Pro Workspace',
    badge: 'Recommended',
    price: '₹999',
    cadence: '/ month',
    summary: 'Full Gemini AI Resume Optimizer, keyword diff, and Word export.',
    featured: true,
    cta: 'Open Pro Workspace',
    ctaSignedIn: 'Open Pro Workspace',
    features: [
      'Everything in Starter',
      'Full Gemini AI resume tailoring',
      'Before and after ATS keyword report',
      'Single-column DOCX and PDF export',
    ],
  },
  {
    id: 'team',
    tier: 'Team & Agency',
    price: 'Custom',
    cadence: '',
    summary: 'For career coaches and placement cohorts.',
    featured: false,
    cta: 'Sign in',
    ctaSignedIn: 'Open workspace',
    features: [
      'Dedicated Render backend and API keys',
      'Custom corporate ATS integrations',
      'Priority workspace support',
    ],
  },
];

const SUPPORTED_SOURCES = [
  {
    provider: 'Greenhouse',
    coverage: '545 indexed boards',
    behavior: 'Direct role search, location filters, and verified application URLs',
  },
  {
    provider: 'Ashby',
    coverage: '165 indexed boards',
    behavior: 'Direct company postings fetched from public board endpoints',
  },
  {
    provider: 'Lever',
    coverage: '108 indexed boards',
    behavior: 'Corporate team listings merged cleanly into workspace cards',
  },
  {
    provider: 'SmartRecruiters',
    coverage: '41 indexed boards',
    behavior: 'Enterprise postings normalized into uniform role summaries',
  },
  {
    provider: 'Gemini Optimizer',
    coverage: 'Dual-key fallback',
    behavior: 'Deterministic ATS scoring paired with locked contact headers and zero invented metrics',
  },
];

const QUESTIONS = [
  {
    question: 'Where do listings in QuickJob come from?',
    answer:
      'QuickJob indexes 859 direct corporate ATS boards across Greenhouse, Ashby, Lever, and SmartRecruiters alongside live search queries so candidates apply at the source.',
  },
  {
    question: 'Does the resume studio invent job titles or numbers?',
    answer:
      'No. Contact fields stay locked, existing roles stay unchanged, and missing impact figures are flagged explicitly for candidate confirmation instead of fabrication.',
  },
  {
    question: 'What happens if the primary Gemini key hits a rate limit?',
    answer:
      'Scoring runs deterministically first, and Gemini calls automatically fail over to the secondary configured key so optimization work continues without manual retries.',
  },
  {
    question: 'Where do selected visual themes apply?',
    answer:
      'Switching between Night, Lavender, Rim, and Cobalt updates the active CSS three-color token palette across the landing overview and sign-in screen, and persists in browser storage across reloads.',
  },
];

const CONTACT_EMAIL = 'quickjob.ai.finder@gmail.com';

const CONTACT_TOPICS = [
  {
    id: 'support',
    label: 'General support',
    subject: 'QuickJob Support Inquiry',
    placeholder: 'Describe your question about search, resume parsing, or workspace access.',
  },
  {
    id: 'access',
    label: 'Access approval',
    subject: 'QuickJob Account Approval Request',
    placeholder: 'Share the email address you registered with for faster approval.',
  },
  {
    id: 'team',
    label: 'Team & agency',
    subject: 'QuickJob Team & Agency Setup',
    placeholder: 'Share your cohort size, candidate volume, or custom workflow needs.',
  },
  {
    id: 'ats',
    label: 'ATS board request',
    subject: 'QuickJob Direct ATS Feed Request',
    placeholder: 'Share company career URLs (Greenhouse, Ashby, Lever, SmartRecruiters) to request.',
  },
] as const;

export const LandingPage: React.FC<LandingPageProps> = ({
  themeId,
  onChangeTheme,
  isAuthenticated,
  onOpenSignIn,
  onOpenWorkspace,
}) => {
  const [activeSkills, setActiveSkills] = useState<ReadonlyArray<string>>([
    'fastapi',
    'postgres',
    'typescript',
  ]);
  const [diffMode, setDiffMode] = useState<'before' | 'after'>('after');
  const [activeScreen, setActiveScreen] =
    useState<WorkspaceCaptureItem['id']>('resume_optimizer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const [boardCount, setBoardCount] = useState(859);
  const [contactTopic, setContactTopic] =
    useState<(typeof CONTACT_TOPICS)[number]['id']>('support');
  const [contactName, setContactName] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [emailCopied, setEmailCopied] = useState(false);

  const mainId = useId();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement | null>(null);
  const heroFrameRef = useRef<HTMLDivElement | null>(null);
  const pipelineSectionRef = useRef<HTMLElement | null>(null);
  const diffBeforeRef = useRef<HTMLButtonElement | null>(null);
  const diffAfterRef = useRef<HTMLButtonElement | null>(null);
  const screenTabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    const onAgentLandingCommand = (event: Event) => {
      const detail = (event as CustomEvent<{
        type?: string;
        target?: string;
        payload?: Record<string, any>;
      }>).detail;
      if (!detail || !detail.type) return;

      if (detail.type === 'scroll_section' && detail.target) {
        const el = document.querySelector(detail.target);
        if (el) {
          el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else if (detail.type === 'prefill_contact') {
        const topic = detail.payload?.topic;
        if (topic === 'support' || topic === 'access' || topic === 'team' || topic === 'ats') {
          setContactTopic(topic);
        }
        if (typeof detail.payload?.message === 'string' && detail.payload.message.trim()) {
          setContactMessage(detail.payload.message.trim());
        }
        const contactEl = document.querySelector('#contact');
        if (contactEl) {
          contactEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    };

    window.addEventListener('quickjob:landing-command', onAgentLandingCommand as EventListener);
    return () => {
      window.removeEventListener('quickjob:landing-command', onAgentLandingCommand as EventListener);
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    root.classList.add('qj-reveal-ready');
    const items = Array.from(
      root.querySelectorAll<HTMLElement>(
        '.qj-bento__cell, .qj-engine__row, .qj-steps__row, .qj-compare__col, .qj-pricing__plan, .qj-table tbody tr, .qj-rows__item'
      )
    );
    const markVisible = () => {
      const cutoff = window.innerHeight * 1.05;
      items.forEach((el) => {
        if (el.getAttribute('data-reveal') === 'seen') return;
        const rect = el.getBoundingClientRect();
        if (rect.top <= cutoff) {
          el.setAttribute('data-reveal', 'seen');
        }
      });
    };

    items.forEach((el, idx) => {
      el.style.setProperty('--i', String(idx % 4));
      el.setAttribute('data-reveal', 'pending');
    });
    markVisible();

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.setAttribute('data-reveal', 'seen');
          io.unobserve(entry.target);
        });
      },
      { rootMargin: '0px 0px -6% 0px', threshold: 0.04 }
    );

    items.forEach((el) => {
      if (el.getAttribute('data-reveal') === 'pending') {
        io.observe(el);
      }
    });

    window.addEventListener('scroll', markVisible, { passive: true });

    return () => {
      window.removeEventListener('scroll', markVisible);
      io.disconnect();
      root.classList.remove('qj-reveal-ready');
    };
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 24);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const target = pipelineSectionRef.current;
    if (!target) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    let rafId = 0;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        const startValue = 680;
        const endValue = 859;
        const durationMs = 560;
        const startedAt = performance.now();

        const tick = (now: number) => {
          const elapsed = Math.min(1, (now - startedAt) / durationMs);
          const eased = 1 - Math.pow(1 - elapsed, 3);
          setBoardCount(Math.round(startValue + (endValue - startValue) * eased));
          if (elapsed < 1) {
            rafId = window.requestAnimationFrame(tick);
          }
        };
        rafId = window.requestAnimationFrame(tick);
      },
      { threshold: 0.2 }
    );

    observer.observe(target);
    return () => {
      observer.disconnect();
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleStageMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    const frame = heroFrameRef.current;
    if (!frame) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = frame.getBoundingClientRect();
    const xRatio = (event.clientX - rect.left) / Math.max(1, rect.width) - 0.5;
    const yRatio = (event.clientY - rect.top) / Math.max(1, rect.height) - 0.5;
    frame.style.setProperty('--rx', `${(-yRatio * 3.5).toFixed(2)}deg`);
    frame.style.setProperty('--ry', `${(xRatio * 4.2).toFixed(2)}deg`);
  };

  const handleStageMouseLeave = () => {
    const frame = heroFrameRef.current;
    if (!frame) return;
    frame.style.setProperty('--rx', '0deg');
    frame.style.setProperty('--ry', '0deg');
  };

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const primaryAction = isAuthenticated ? onOpenWorkspace : onOpenSignIn;
  const primaryActionLabel = isAuthenticated ? 'Open workspace' : 'Sign in';
  const heroActionLabel = isAuthenticated ? 'Open workspace' : 'Launch workspace';

  const currentCapture =
    WORKSPACE_CAPTURES.find((item) => item.id === activeScreen) ??
    WORKSPACE_CAPTURES[0];

  const activeThemeMeta =
    QUICKJOB_THEMES.find((item) => item.id === themeId) ?? QUICKJOB_THEMES[0];

  const activeContactTopic =
    CONTACT_TOPICS.find((item) => item.id === contactTopic) ?? CONTACT_TOPICS[0];

  const contactMailHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    activeContactTopic.subject
  )}&body=${encodeURIComponent(
    [
      contactName.trim() ? `Name: ${contactName.trim()}` : null,
      `Inquiry type: ${activeContactTopic.label}`,
      '',
      contactMessage.trim() || 'Hello QuickJob team,',
    ]
      .filter((line) => line !== null)
      .join('\n')
  )}`;

  const handleCopyContactEmail = () => {
    navigator.clipboard?.writeText(CONTACT_EMAIL).catch(() => {});
    setEmailCopied(true);
    window.setTimeout(() => setEmailCopied(false), 2000);
  };

  const simulatedScore = SAMPLE_SKILLS.reduce(
    (sum, item) => (activeSkills.includes(item.id) ? sum + item.weight : sum),
    0
  );

  const toggleSampleSkill = (id: string) => {
    setActiveSkills((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleScreenTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    const count = WORKSPACE_CAPTURES.length;
    let nextIndex = index;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % count;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + count) % count;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = count - 1;
    else return;

    event.preventDefault();
    const nextId = WORKSPACE_CAPTURES[nextIndex].id;
    setActiveScreen(nextId);
    screenTabRefs.current[nextId]?.focus();
  };

  const handleDiffTabKeyDown = (
    event: React.KeyboardEvent<HTMLButtonElement>
  ) => {
    let nextMode: 'before' | 'after' | null = null;
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      nextMode = diffMode === 'before' ? 'after' : 'before';
    } else if (event.key === 'Home') {
      nextMode = 'before';
    } else if (event.key === 'End') {
      nextMode = 'after';
    }
    if (!nextMode) return;

    event.preventDefault();
    setDiffMode(nextMode);
    if (nextMode === 'before') diffBeforeRef.current?.focus();
    else diffAfterRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="qj-landing" data-qj-theme={themeId}>
      <div className="qj-spine" aria-hidden="true">
        <div className="qj-spine__fill" />
      </div>

      <a className="qj-skip" href={`#${mainId}`}>
        Skip to content
      </a>

      <header className="qj-nav" data-scrolled={isScrolled ? 'true' : undefined}>
        <div className="qj-container qj-nav__inner">
          <a
            href="#top"
            className="qj-wordmark"
            aria-label="QuickJob home"
            onClick={(event) => {
              event.preventDefault();
              const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
              window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
            }}
          >
            <QuickJobLogo size="sm" tone="theme" />
          </a>

          <nav className="qj-nav__links" aria-label="Landing sections">
            <a className="qj-nav__link" href="#engine">
              Engine
            </a>
            <a className="qj-nav__link" href="#studio">
              Studio
            </a>
            <a className="qj-nav__link" href="#comparison">
              Compare
            </a>
            <a className="qj-nav__link" href="#pricing">
              Pricing
            </a>
            <a className="qj-nav__link" href="#boards">
              Providers
            </a>
            <a className="qj-nav__link" href="#contact">
              Contact
            </a>
          </nav>

          <div className="qj-nav__actions">
            <div
              className="qj-themes qj-themes--desktop"
              role="group"
              aria-label="Three-color theme"
            >
              {QUICKJOB_THEMES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="qj-themes__btn"
                  aria-pressed={themeId === option.id}
                  onClick={() => onChangeTheme(option.id)}
                  title={`${option.triadLabel}: ${option.description}`}
                >
                  <span className="qj-themes__pair" aria-hidden="true">
                    <span className="qj-themes__swatch" data-swatch={option.id} />
                    <span
                      className="qj-themes__swatch-signal"
                      data-swatch-signal={option.id}
                    />
                  </span>
                  <span>{option.label}</span>
                </button>
              ))}
            </div>

            <button
              type="button"
              className="qj-btn qj-btn--primary qj-btn--sm"
              onClick={primaryAction}
            >
              {primaryActionLabel}
            </button>

            <button
              ref={menuButtonRef}
              type="button"
              className="qj-nav__menu-btn"
              aria-expanded={mobileMenuOpen}
              aria-controls="qj-mobile-drawer"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileMenuOpen((open) => !open)}
            >
              {mobileMenuOpen ? (
                <X size={18} aria-hidden="true" />
              ) : (
                <Menu size={18} aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div id="qj-mobile-drawer" className="qj-drawer">
            <div className="qj-container qj-drawer__inner">
              <nav className="qj-drawer__links" aria-label="Mobile sections">
                <a
                  className="qj-drawer__link"
                  href="#engine"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Engine
                </a>
                <a
                  className="qj-drawer__link"
                  href="#studio"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Studio
                </a>
                <a
                  className="qj-drawer__link"
                  href="#comparison"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Compare
                </a>
                <a
                  className="qj-drawer__link"
                  href="#pricing"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Pricing
                </a>
                <a
                  className="qj-drawer__link"
                  href="#boards"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Providers
                </a>
                <a
                  className="qj-drawer__link"
                  href="#contact"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  Contact
                </a>
              </nav>

              <div>
                <p className="qj-drawer__themes-label">
                  Three-color theme ({activeThemeMeta.triadLabel})
                </p>
                <div
                  className="qj-themes--mobile"
                  role="group"
                  aria-label="Mobile three-color theme"
                >
                  {QUICKJOB_THEMES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      className="qj-themes__btn"
                      aria-pressed={themeId === option.id}
                      onClick={() => onChangeTheme(option.id)}
                    >
                      <span className="qj-themes__pair" aria-hidden="true">
                        <span className="qj-themes__swatch" data-swatch={option.id} />
                        <span
                          className="qj-themes__swatch-signal"
                          data-swatch-signal={option.id}
                        />
                      </span>
                      <span>{option.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <main id={mainId}>
        <section id="top" className="qj-hero">
          <div className="qj-container qj-hero__grid">
            <div className="qj-hero__copy">
              <h1>
                <span className="qj-h1-mask">
                  <span
                    className="qj-h1-line"
                    style={{ '--i': 0 } as React.CSSProperties}
                  >
                    Skip boards.
                  </span>
                </span>
                <span className="qj-h1-mask">
                  <span
                    className="qj-h1-line"
                    style={{ '--i': 1 } as React.CSSProperties}
                  >
                    Apply at
                  </span>
                </span>
                <span className="qj-h1-mask">
                  <span
                    className="qj-h1-line"
                    style={{ '--i': 2 } as React.CSSProperties}
                  >
                    the source.
                  </span>
                </span>
              </h1>
              <p
                className="qj-lead qj-enter"
                style={{ '--i': 1 } as React.CSSProperties}
              >
                Search 859 company career boards and tailor Word resumes with Gemini.
              </p>

              <div
                className="qj-hero__actions qj-enter"
                style={{ '--i': 2 } as React.CSSProperties}
              >
                <button
                  type="button"
                  className="qj-btn qj-btn--primary"
                  onClick={primaryAction}
                >
                  <span>{heroActionLabel}</span>
                  <ArrowRight
                    size={16}
                    className="qj-btn__arrow"
                    aria-hidden="true"
                  />
                </button>
                <a className="qj-btn qj-btn--quiet" href="#studio">
                  Explore resume studio
                </a>
              </div>
            </div>

            <div
              className="qj-hero__stage"
              onMouseMove={handleStageMouseMove}
              onMouseLeave={handleStageMouseLeave}
            >
              <div
                ref={heroFrameRef}
                className="qj-hero__frame"
                data-kind="product"
                data-slot="hero-preview"
              >
                <img
                  src="/captures/discover.webp"
                  alt="QuickJob workspace showing live corporate job discovery and filtering"
                  width={1600}
                  height={1000}
                  className="qj-hero__img"
                />
                <div className="qj-hero__stage-bar">
                  <span>Active palette: {activeThemeMeta.triadLabel}</span>
                  <span className="qj-stage-metric">
                    859 verified career indexes
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section
          ref={pipelineSectionRef}
          id="pipeline"
          className="qj-band"
          aria-labelledby="figures-heading"
        >
          <div className="qj-container">
            <div className="qj-head-split">
              <div className="qj-head-split__title">
                <h2 id="figures-heading">Built around real hiring indexes.</h2>
              </div>
              <div className="qj-head-split__copy">
                <p className="qj-lead">
                  Every index figure and safeguard reflects live registries and
                  backend routes running inside QuickJob.
                </p>
              </div>
            </div>

            <div className="qj-bento">
              <div className="qj-bento__cell qj-bento__cell--wide">
                <div>
                  <span className="qj-bento__numeral">{boardCount}</span>
                  <h3 className="qj-bento__title" style={{ marginTop: 'var(--space-xs)' }}>
                    Verified company career boards
                  </h3>
                  <p className="qj-bento__desc" style={{ marginTop: 'var(--space-xs)' }}>
                    Indexed directly across public ATS registries so role links land
                    straight on the employer portal.
                  </p>
                </div>

                <div>
                  <div className="qj-bar-meter" aria-hidden="true">
                    <span className="qj-bar-meter__seg qj-bar-meter__seg--gh" />
                    <span className="qj-bar-meter__seg qj-bar-meter__seg--ashby" />
                    <span className="qj-bar-meter__seg qj-bar-meter__seg--lever" />
                    <span className="qj-bar-meter__seg qj-bar-meter__seg--sr" />
                  </div>
                  <div className="qj-bar-legend">
                    <span>Greenhouse 545</span>
                    <span>Ashby 165</span>
                    <span>Lever 108</span>
                    <span>SmartRecruiters 41</span>
                  </div>
                </div>
              </div>

              <div className="qj-bento__cell qj-bento__cell--narrow">
                <div>
                  <span className="qj-bento__numeral qj-bento__numeral--violet">
                    2x
                  </span>
                  <h3 className="qj-bento__title" style={{ marginTop: 'var(--space-xs)' }}>
                    Gemini failover engine
                  </h3>
                  <p className="qj-bento__desc" style={{ marginTop: 'var(--space-xs)' }}>
                    Primary and fallback API keys rotate cleanly during rate limits
                    after local ATS scoring settles first.
                  </p>
                </div>
                <p className="qj-bento__desc">
                  Zero manual key swapping needed inside Resume Studio.
                </p>
              </div>

              <div className="qj-bento__cell qj-bento__cell--narrow">
                <div>
                  <h3 className="qj-bento__title">Identity-locked exports</h3>
                  <p className="qj-bento__desc" style={{ marginTop: 'var(--space-xs)' }}>
                    Candidate contact lines and employer dates stay pinned while
                    bullet phrasing aligns cleanly to the target posting.
                  </p>
                </div>
                <dl className="qj-lock-spec">
                  <div>
                    <dt>Contact fields</dt>
                    <dd>Pinned</dd>
                  </div>
                  <div>
                    <dt>Work history</dt>
                    <dd>Locked</dd>
                  </div>
                  <div>
                    <dt>Missing metrics</dt>
                    <dd>Flagged</dd>
                  </div>
                </dl>
              </div>

              <div className="qj-bento__cell qj-bento__cell--wide">
                <div className="qj-skill-sim">
                  <div className="qj-skill-sim__head">
                    <h3 className="qj-bento__title">
                      Interactive skill coverage preview
                    </h3>
                    <span className="qj-skill-sim__score">
                      Sample local coverage: {simulatedScore}%
                    </span>
                  </div>
                  <p className="qj-bento__desc">
                    Toggle skills below to preview how deterministic matching weighs
                    posting terms locally before opening Gemini.
                  </p>
                  <div
                    className="qj-skill-sim__list"
                    role="group"
                    aria-label="Sample skill toggles"
                  >
                    {SAMPLE_SKILLS.map((skill) => (
                      <button
                        key={skill.id}
                        type="button"
                        className="qj-skill-toggle"
                        aria-pressed={activeSkills.includes(skill.id)}
                        onClick={() => toggleSampleSkill(skill.id)}
                      >
                        {skill.label} ({skill.weight}%)
                      </button>
                    ))}
                  </div>
                  <div className="qj-meter-track" aria-hidden="true">
                    <div
                      className="qj-meter-fill"
                      style={{ transform: `scaleX(${simulatedScore / 100})` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="engine" className="qj-section" aria-labelledby="engine-heading">
          <div className="qj-container qj-engine">
            <div className="qj-engine__intro">
              <h2 id="engine-heading">Built on our own corporate job engine.</h2>
              <p className="qj-lead">
                QuickJob queries employer ATS endpoints directly, ranks overlap against
                your uploaded resume, and keeps saved or tailored roles inside one workspace.
              </p>
              <button
                type="button"
                className="qj-btn qj-btn--quiet"
                onClick={primaryAction}
              >
                <span>{isAuthenticated ? 'Open engine workspace' : 'Launch QuickJob Engine'}</span>
                <ArrowRight size={16} className="qj-btn__arrow" aria-hidden="true" />
              </button>
            </div>

            <div className="qj-engine__specs">
              {ENGINE_CAPABILITIES.map((cap) => (
                <div key={cap.id} className="qj-engine__row">
                  <div className="qj-engine__head">
                    {cap.icon === 'gauge' && <Gauge size={18} aria-hidden="true" />}
                    {cap.icon === 'file' && <FileCheck size={18} aria-hidden="true" />}
                    {cap.icon === 'cpu' && <Cpu size={18} aria-hidden="true" />}
                    {cap.icon === 'shield' && <ShieldCheck size={18} aria-hidden="true" />}
                    <h3 className="qj-engine__label">{cap.title}</h3>
                  </div>
                  <p className="qj-engine__detail">{cap.subtitle}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="studio" className="qj-band" aria-labelledby="studio-heading">
          <div className="qj-container qj-split">
            <div className="qj-split__copy">
              <h2 id="studio-heading">Deterministic scoring before every edit.</h2>
              <p className="qj-lead">
                Candidate contact headers stay locked while Gemini aligns bullets
                to the active job description.
              </p>

              <ol className="qj-steps">
                {WORKFLOW_STEPS.map((step) => (
                  <li key={step.index} className="qj-steps__row">
                    <span className="qj-steps__idx">{step.index}</span>
                    <div className="qj-steps__content">
                      <div className="qj-steps__title">{step.title}</div>
                      <p className="qj-steps__desc">{step.description}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="qj-split__panel" data-slot="illustrative-diff">
              <div
                className="qj-seg"
                role="tablist"
                aria-label="Resume tailoring comparison"
              >
                <button
                  ref={diffBeforeRef}
                  type="button"
                  role="tab"
                  id="tab-diff-before"
                  aria-selected={diffMode === 'before'}
                  aria-controls="panel-diff-view"
                  tabIndex={diffMode === 'before' ? 0 : -1}
                  className="qj-seg__tab"
                  onClick={() => setDiffMode('before')}
                  onKeyDown={handleDiffTabKeyDown}
                >
                  Original summary
                </button>
                <button
                  ref={diffAfterRef}
                  type="button"
                  role="tab"
                  id="tab-diff-after"
                  aria-selected={diffMode === 'after'}
                  aria-controls="panel-diff-view"
                  tabIndex={diffMode === 'after' ? 0 : -1}
                  className="qj-seg__tab"
                  onClick={() => setDiffMode('after')}
                  onKeyDown={handleDiffTabKeyDown}
                >
                  Tailored summary
                </button>
              </div>

              <div
                key={diffMode}
                id="panel-diff-view"
                role="tabpanel"
                aria-labelledby={
                  diffMode === 'before' ? 'tab-diff-before' : 'tab-diff-after'
                }
                className="qj-diff qj-panel-animate"
              >
                <div className="qj-diff__meta">
                  <span>
                    {diffMode === 'before'
                      ? 'Sample resume input (illustrative before state)'
                      : 'Illustrative sample alignment (Staff Platform Engineer, identity locked)'}
                  </span>
                  <span className="qj-diff__score">
                    {diffMode === 'before'
                      ? 'Sample baseline: 64 / 100'
                      : 'Sample aligned: 91 / 100'}
                  </span>
                </div>

                <dl className="qj-diff__list">
                  <div className="qj-diff__block">
                    <dt>Target role framing</dt>
                    <dd>
                      {diffMode === 'before'
                        ? 'Worked on backend APIs, deployment pipelines, and cloud tools across internal teams.'
                        : 'Built high-throughput Python and FastAPI microservices handling asynchronous job orchestration and multi-region queue workers.'}
                    </dd>
                  </div>
                  <div className="qj-diff__block">
                    <dt>Evidence and impact guardrail</dt>
                    <dd>
                      {diffMode === 'before' ? (
                        'Improved system speed and helped teammates ship faster releases.'
                      ) : (
                        <>
                          Reduced API queue contention across indexing workers{' '}
                          <span className="qj-metric-token">
                            [ADD METRIC: % throughput gain]
                          </span>{' '}
                          while keeping existing employer history and dates intact.
                        </>
                      )}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        <section id="comparison" className="qj-section" aria-labelledby="compare-heading">
          <div className="qj-container">
            <div className="qj-head-split">
              <div className="qj-head-split__title">
                <h2 id="compare-heading">Why generic job tools stall.</h2>
              </div>
              <div className="qj-head-split__copy">
                <p className="qj-lead">
                  How direct corporate routing and deterministic resume checks solve
                  broken aggregator workflows.
                </p>
              </div>
            </div>

            <div className="qj-compare">
              <div className="qj-compare__col">
                <div className="qj-compare__heading">
                  <X size={18} className="qj-compare__icon--trap" aria-hidden="true" />
                  <h3>Common job search traps</h3>
                </div>
                <ul className="qj-compare__list">
                  {SEARCH_TRAPS.map((item) => (
                    <li key={item.title} className="qj-compare__item">
                      <X size={16} className="qj-compare__icon--trap" aria-hidden="true" />
                      <div>
                        <div className="qj-compare__title">{item.title}</div>
                        <p className="qj-compare__desc">{item.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="qj-compare__col qj-compare__col--advantage">
                <div className="qj-compare__heading">
                  <Check size={18} className="qj-compare__icon--adv" aria-hidden="true" />
                  <h3>The QuickJob workflow</h3>
                </div>
                <ul className="qj-compare__list">
                  {QUICKJOB_ADVANTAGES.map((item) => (
                    <li key={item.title} className="qj-compare__item">
                      <Check size={16} className="qj-compare__icon--adv" aria-hidden="true" />
                      <div>
                        <div className="qj-compare__title">{item.title}</div>
                        <p className="qj-compare__desc">{item.description}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section
          id="workflow"
          className="qj-band"
          aria-labelledby="workspace-heading"
        >
          <div className="qj-container">
            <div className="qj-head-split">
              <div className="qj-head-split__title">
                <h2 id="workspace-heading">Inside one working tab bar.</h2>
              </div>
              <div className="qj-head-split__copy">
                <p className="qj-lead">
                  Move from live board search to verified career directories and
                  resume tailoring inside the same workspace.
                </p>
              </div>
            </div>

            <div
              className="qj-seg"
              role="tablist"
              aria-label="QuickJob product screens"
            >
              {WORKSPACE_CAPTURES.map((item, idx) => (
                <button
                  key={item.id}
                  ref={(el) => {
                    screenTabRefs.current[item.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-screen-${item.id}`}
                  aria-selected={activeScreen === item.id}
                  aria-controls={`panel-screen-${item.id}`}
                  tabIndex={activeScreen === item.id ? 0 : -1}
                  className="qj-seg__tab"
                  onClick={() => setActiveScreen(item.id)}
                  onKeyDown={(event) => handleScreenTabKeyDown(event, idx)}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div
              key={currentCapture.id}
              id={`panel-screen-${currentCapture.id}`}
              role="tabpanel"
              aria-labelledby={`tab-screen-${currentCapture.id}`}
              className="qj-showcase qj-panel-animate"
              data-kind="product"
              data-slot={`screen-${currentCapture.id}`}
            >
              <img
                src={currentCapture.imageSrc}
                alt={currentCapture.imageAlt}
                width={1600}
                height={1000}
                loading="eager"
                className="qj-showcase__img"
              />
              <div className="qj-showcase__caption">
                <div>
                  <strong>{currentCapture.summary}.</strong>{' '}
                  <span>{currentCapture.detail}</span>
                </div>
                <button
                  type="button"
                  className="qj-btn qj-btn--quiet qj-btn--sm"
                  onClick={primaryAction}
                >
                  Open in app
                </button>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="qj-section" aria-labelledby="pricing-heading">
          <div className="qj-container">
            <div className="qj-head-split">
              <div className="qj-head-split__title">
                <h2 id="pricing-heading">Simple, transparent access.</h2>
              </div>
              <div className="qj-head-split__copy">
                <p className="qj-lead">
                  Start with core corporate discovery or upgrade to full Gemini AI
                  resume optimization and Word export.
                </p>
              </div>
            </div>

            <div className="qj-pricing__grid">
              {PRICING_PLANS.map((plan) => (
                <div
                  key={plan.id}
                  className={`qj-pricing__plan ${
                    plan.featured ? 'qj-pricing__plan--featured' : ''
                  }`}
                >
                  <div>
                    <div className="qj-pricing__top">
                      <h3 className="qj-pricing__tier">{plan.tier}</h3>
                      {plan.badge && (
                        <span className="qj-pricing__badge">{plan.badge}</span>
                      )}
                    </div>

                    <div className="qj-pricing__amount-row">
                      <span className="qj-pricing__price">{plan.price}</span>
                      {plan.cadence && (
                        <span className="qj-pricing__cadence">{plan.cadence}</span>
                      )}
                    </div>

                    <p className="qj-pricing__summary">{plan.summary}</p>

                    <ul className="qj-pricing__features">
                      {plan.features.map((feat) => (
                        <li key={feat} className="qj-pricing__feature">
                          <Check size={15} className="qj-pricing__check" aria-hidden="true" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    className={`qj-btn ${
                      plan.featured ? 'qj-btn--primary' : 'qj-btn--quiet'
                    } qj-pricing__cta`}
                    onClick={primaryAction}
                  >
                    {isAuthenticated ? plan.ctaSignedIn : plan.cta}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="boards" className="qj-band" aria-labelledby="boards-heading">
          <div className="qj-container">
            <div className="qj-head-split">
              <div className="qj-head-split__title">
                <h2 id="boards-heading">Verified ATS feeds and runtime safeguards.</h2>
              </div>
              <div className="qj-head-split__copy">
                <p className="qj-lead">
                  Direct company indexes keep dead links out of your pipeline and
                  preserve plain-text Word compatibility.
                </p>
              </div>
            </div>

            <div className="qj-table-wrap">
              <table className="qj-table">
                <thead>
                  <tr>
                    <th scope="col">Source</th>
                    <th scope="col">Scope</th>
                    <th scope="col">Workspace behavior</th>
                  </tr>
                </thead>
                <tbody>
                  {SUPPORTED_SOURCES.map((row) => (
                    <tr key={row.provider}>
                      <td>{row.provider}</td>
                      <td>{row.coverage}</td>
                      <td>{row.behavior}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section id="faq" className="qj-section" aria-labelledby="faq-heading">
          <div className="qj-container">
            <h2 id="faq-heading">Questions</h2>
            <div className="qj-rows">
              {QUESTIONS.map((item) => (
                <div key={item.question} className="qj-rows__item">
                  <div className="qj-rows__q">{item.question}</div>
                  <div className="qj-rows__a">{item.answer}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="qj-band" aria-labelledby="contact-heading">
          <div className="qj-container qj-contact">
            <div className="qj-contact__info">
              <h2 id="contact-heading">Contact QuickJob directly.</h2>
              <p className="qj-lead">
                Select an email category to prepare your message, or copy the support
                address directly.
              </p>

              <div className="qj-contact__direct">
                <a className="qj-contact__address" href={`mailto:${CONTACT_EMAIL}`}>
                  <Mail size={16} aria-hidden="true" />
                  <span>{CONTACT_EMAIL}</span>
                </a>
                <button
                  type="button"
                  className="qj-btn qj-btn--quiet qj-btn--sm"
                  onClick={handleCopyContactEmail}
                >
                  {emailCopied ? (
                    <>
                      <Check size={14} aria-hidden="true" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} aria-hidden="true" />
                      <span>Copy email</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="qj-contact__composer">
              <div
                className="qj-contact__types"
                role="group"
                aria-label="Contact email type"
              >
                {CONTACT_TOPICS.map((topic) => (
                  <button
                    key={topic.id}
                    type="button"
                    className="qj-contact__type"
                    aria-pressed={contactTopic === topic.id}
                    onClick={() => setContactTopic(topic.id)}
                  >
                    {topic.label}
                  </button>
                ))}
              </div>

              <div className="qj-contact__fields">
                <div className="qj-contact__field">
                  <label className="qj-contact__label" htmlFor="qj-contact-name">
                    Your name (optional)
                  </label>
                  <input
                    id="qj-contact-name"
                    type="text"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="e.g. Aarav Sharma"
                    className="qj-contact__input"
                  />
                </div>

                <div className="qj-contact__field">
                  <label className="qj-contact__label" htmlFor="qj-contact-message">
                    Message
                  </label>
                  <textarea
                    id="qj-contact-message"
                    value={contactMessage}
                    onChange={(e) => setContactMessage(e.target.value)}
                    placeholder={activeContactTopic.placeholder}
                    className="qj-contact__textarea"
                  />
                </div>
              </div>

              <div className="qj-contact__foot">
                <span className="qj-contact__subject">
                  Subject: {activeContactTopic.subject}
                </span>
                <a className="qj-btn qj-btn--primary" href={contactMailHref}>
                  <span>Compose email</span>
                  <ArrowRight
                    size={16}
                    className="qj-btn__arrow"
                    aria-hidden="true"
                  />
                </a>
              </div>
            </div>
          </div>
        </section>

        <section
          className="qj-section qj-section--tight"
          aria-labelledby="close-heading"
        >
          <div className="qj-container qj-close">
            <h2 id="close-heading">Open the job search and resume workspace.</h2>
            <p className="qj-lead">
              Sign in to search direct employer boards, inspect ATS fit, and
              tailor your next submission.
            </p>
            <button
              type="button"
              className="qj-btn qj-btn--primary"
              onClick={primaryAction}
            >
              <span>{primaryActionLabel}</span>
              <ArrowRight
                size={16}
                className="qj-btn__arrow"
                aria-hidden="true"
              />
            </button>
          </div>
        </section>
      </main>

      <footer className="qj-footer">
        <div className="qj-container qj-footer__inner">
          <div className="qj-footer__row">
            <a href="#top" className="qj-wordmark" aria-label="QuickJob back to top">
              <QuickJobLogo size="sm" tone="theme" />
            </a>

            <nav className="qj-footer__links" aria-label="Footer navigation">
              <a className="qj-nav__link" href="#engine">
                Engine
              </a>
              <a className="qj-nav__link" href="#studio">
                Studio
              </a>
              <a className="qj-nav__link" href="#comparison">
                Compare
              </a>
              <a className="qj-nav__link" href="#pricing">
                Pricing
              </a>
              <a className="qj-nav__link" href="#boards">
                Providers
              </a>
              <a className="qj-nav__link" href="#contact">
                Contact
              </a>
            </nav>
          </div>

          <p className="qj-footer__note">
            Direct employer board search, deterministic ATS scoring, and Gemini
            resume tailoring. Support:{' '}
            <a className="qj-nav__link" href={`mailto:${CONTACT_EMAIL}`}>
              {CONTACT_EMAIL}
            </a>
          </p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
