import React, { useState } from 'react';
import {
  Zap,
  ArrowRight,
  Check,
  X,
  Sparkles,
  FileText,
  Building2,
  Target,
  ShieldCheck,
  ChevronDown,
} from 'lucide-react';

export interface QuickJobLandingPageProps {
  onNavigateSignIn: () => void;
}

const FAQS = [
  {
    q: 'How does QuickJob find jobs before they get saturated?',
    a: 'QuickJob pulls openings directly from 859+ corporate ATS feeds (Greenhouse, Lever, Ashby, SmartRecruiters) and major job boards every day so you apply early on the real requisition.',
  },
  {
    q: 'Does the AI Resume Optimizer invent fake experience or numbers?',
    a: 'Never. QuickJob runs deterministic verification on every output: contacts, companies, dates, and degrees are locked to your original resume, and unverified numbers are flagged before export.',
  },
  {
    q: 'What file formats are supported for resume upload and export?',
    a: 'You can upload PDF, DOCX, or TXT resumes. Optimized resumes can be exported as ATS-friendly single-column Word (.docx), printed to PDF, or copied as clean plain text.',
  },
  {
    q: 'How do I access the workspace?',
    a: 'Click Sign In in the top bar and enter your authorized QuickJob workspace credentials.',
  },
];

export const QuickJobLandingPage: React.FC<QuickJobLandingPageProps> = ({
  onNavigateSignIn,
}) => {
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  return (
    <div className="min-h-screen bg-[#09090B] text-white font-sans antialiased selection:bg-[#8B5CF6]/30 selection:text-white">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#09090B]/90 backdrop-blur-xl border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <a href="#top" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#8B5CF6] flex items-center justify-center text-white">
              <Zap className="w-4 h-4 fill-current" />
            </div>
            <span className="font-bold text-base tracking-[-0.02em] text-white">
              QuickJob
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-6 text-[13px] font-medium text-zinc-400">
            <a href="#how-it-works" className="hover:text-white transition-colors">
              How it works
            </a>
            <a href="#features" className="hover:text-white transition-colors">
              Features
            </a>
            <a href="#engine" className="hover:text-white transition-colors">
              Job engine
            </a>
            <a href="#pricing" className="hover:text-white transition-colors">
              Pricing
            </a>
            <a href="#faq" className="hover:text-white transition-colors">
              FAQ
            </a>
          </nav>

          <button
            type="button"
            onClick={onNavigateSignIn}
            className="px-4 py-2 rounded-lg bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-[13px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <span>Sign In</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section id="top" className="relative overflow-hidden pt-16 pb-20 sm:pt-24 sm:pb-28 border-b border-white/[0.08]">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[640px] h-[300px] bg-[#8B5CF6]/12 blur-[140px] rounded-full pointer-events-none" />

        <div className="max-w-6xl mx-auto px-4 sm:px-6 relative z-10">
          <div className="max-w-3xl mx-auto text-center space-y-6">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#8B5CF6]/10 border border-[#8B5CF6]/30 text-[#A78BFA] text-xs font-semibold">
              <Sparkles className="w-3.5 h-3.5" />
              <span>859+ Corporate ATS Feeds · Gemini AI Resume Optimizer</span>
            </span>

            <h1 className="text-4xl sm:text-6xl font-bold tracking-[-0.03em] leading-[1.08] text-white">
              Find tech jobs fast.{' '}
              <span className="text-[#A78BFA]">Land interviews faster.</span>
            </h1>

            <p className="text-base sm:text-lg text-zinc-400 max-w-2xl mx-auto leading-relaxed">
              QuickJob’s engine pulls verified openings straight from company hiring systems, scores every role against your resume, and tailors ATS-ready resumes in seconds.
            </p>

            <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="px-6 py-3 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-sm font-semibold transition-colors cursor-pointer inline-flex items-center gap-2"
              >
                <span>Open Workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href="#pricing"
                className="px-6 py-3 rounded-xl bg-[#111114] border border-white/[0.1] hover:border-white/25 text-zinc-200 hover:text-white text-sm font-semibold transition-colors"
              >
                View Pricing
              </a>
            </div>
          </div>

          {/* Lightweight Product Metrics Strip */}
          <div className="mt-14 grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-4xl mx-auto">
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5">
              <div className="text-2xl font-bold text-white tabular-nums">859+</div>
              <div className="text-xs text-zinc-400 mt-1">Direct company career pages tracked</div>
            </div>
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5">
              <div className="text-2xl font-bold text-white tabular-nums">1,000+</div>
              <div className="text-xs text-zinc-400 mt-1">Fresh tech openings indexed daily</div>
            </div>
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-5">
              <div className="text-2xl font-bold text-[#A78BFA] tabular-nums">100%</div>
              <div className="text-xs text-zinc-400 mt-1">Code-verified, zero-fabrication AI resumes</div>
            </div>
          </div>

          {/* Sources Bar */}
          <div className="mt-10 text-center">
            <p className="text-[11px] font-semibold uppercase tracking-widest text-zinc-500 mb-3">
              Jobs pulled daily from
            </p>
            <div className="flex items-center justify-center gap-3 flex-wrap text-xs font-medium text-zinc-300">
              {['Greenhouse', 'Lever', 'Ashby', 'SmartRecruiters', 'LinkedIn', 'Naukri'].map((src) => (
                <span
                  key={src}
                  className="px-3 py-1 rounded-lg bg-[#111114] border border-white/[0.07]"
                >
                  {src}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* How QuickJob Works (3 Steps) */}
      <section id="how-it-works" className="py-20 border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-white">
              How QuickJob gets you shortlisted
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 mt-2">
              Three focused steps. Zero clutter, zero generic blasts.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <span className="inline-block font-mono text-xs text-[#A78BFA] bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 px-2.5 py-0.5 rounded">
                Step 1
              </span>
              <h3 className="text-lg font-semibold text-white">Upload your resume</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Drop your PDF or DOCX. Our deterministic parser extracts skills, experience, and links cleanly in under 100ms.
              </p>
            </div>

            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <span className="inline-block font-mono text-xs text-[#A78BFA] bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 px-2.5 py-0.5 rounded">
                Step 2
              </span>
              <h3 className="text-lg font-semibold text-white">Match against live feeds</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Every opening is ranked by real ATS skill overlap so you focus only on high-probability roles.
              </p>
            </div>

            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 space-y-4">
              <span className="inline-block font-mono text-xs text-[#A78BFA] bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 px-2.5 py-0.5 rounded">
                Step 3
              </span>
              <h3 className="text-lg font-semibold text-white">Tailor &amp; export .DOCX</h3>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Optimize bullets for any job title or JD with Gemini AI, verify keyword coverage lift, and download a clean .DOCX.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Why QuickJob: Traps vs Fixes */}
      <section id="features" className="py-20 border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 space-y-10">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-white">
              Why generic job tools fail — and how QuickJob fixes it
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Traps */}
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 space-y-5">
              <div className="text-xs font-bold uppercase tracking-wider text-rose-400">
                Common Job Search Traps
              </div>
              {[
                {
                  title: 'One generic resume for 200 jobs',
                  desc: 'ATS filters rank un-tailored resumes low and recruiters skip them in seconds.',
                },
                {
                  title: 'Missing direct corporate portals',
                  desc: 'Relying only on crowded job boards means applying days after hiring managers shortlist.',
                },
                {
                  title: 'Hallucinated AI metrics',
                  desc: 'Basic AI writers invent fake percentages and companies that fail background checks.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <X className="w-4 h-4 text-rose-400 shrink-0 mt-1" />
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Fixes */}
            <div className="bg-[#111114] border border-[#8B5CF6]/30 rounded-2xl p-6 space-y-5">
              <div className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">
                The QuickJob Advantage
              </div>
              {[
                {
                  title: 'Role-specific ATS resume in seconds',
                  desc: 'Tailors summary, skills, and CAR/XYZ bullets with real-time keyword coverage diff.',
                },
                {
                  title: '859+ direct ATS feeds',
                  desc: 'Pulls directly from Greenhouse, Lever, Ashby, and SmartRecruiters career pages.',
                },
                {
                  title: 'Deterministic safety guardrails',
                  desc: 'Locks contacts, companies, and dates, and flags any unverified numbers automatically.',
                },
              ].map((item) => (
                <div key={item.title} className="flex items-start gap-3">
                  <Check className="w-4 h-4 text-[#A78BFA] shrink-0 mt-1" />
                  <div>
                    <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Job Engine */}
      <section id="engine" className="py-20 border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-8 sm:p-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
            <div className="space-y-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA]">
                <Building2 className="w-4 h-4" />
                <span>QuickJob Discovery Engine</span>
              </span>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white">
                Built on our own corporate job engine
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Instead of scraping stale aggregators, QuickJob queries company ATS endpoints directly, ranks matches against your uploaded resume, and lets you save, archive, or optimize for any role in one workspace.
              </p>
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#A78BFA] hover:text-white transition-colors cursor-pointer"
              >
                <span>Launch QuickJob Engine</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { icon: Target, label: 'ATS Match Scoring', value: 'Real-time' },
                { icon: FileText, label: 'DOCX & PDF Export', value: 'Single-col' },
                { icon: Sparkles, label: 'Gemini AI Engine', value: 'Multi-key' },
                { icon: ShieldCheck, label: 'Fact Verification', value: 'Zero-fake' },
              ].map((card) => {
                const Icon = card.icon;
                return (
                  <div
                    key={card.label}
                    className="bg-[#09090B] border border-white/[0.07] rounded-xl p-4 space-y-2"
                  >
                    <Icon className="w-4 h-4 text-[#A78BFA]" />
                    <div className="text-sm font-semibold text-white">{card.value}</div>
                    <div className="text-xs text-zinc-400">{card.label}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 border-b border-white/[0.08]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-4xl font-bold tracking-[-0.02em] text-white">
              Simple, transparent pricing
            </h2>
            <p className="text-sm sm:text-base text-zinc-400 mt-2">
              Start with core job discovery or unlock unlimited Gemini AI resume optimization.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Plan 1 */}
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-sm font-semibold text-zinc-300">Starter</div>
                <div className="text-3xl font-bold text-white tabular-nums">
                  ₹0 <span className="text-xs font-normal text-zinc-400">/ month</span>
                </div>
                <p className="text-xs text-zinc-400">
                  For candidates exploring direct corporate job feeds.
                </p>
                <ul className="space-y-2.5 text-xs text-zinc-300 pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Access 859+ corporate ATS feeds</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Deterministic resume skill matching</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Save &amp; archive job leads</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Sign In to Start
              </button>
            </div>

            {/* Plan 2 (Highlighted) */}
            <div className="bg-[#111114] border border-[#8B5CF6]/60 rounded-2xl p-6 flex flex-col justify-between gap-6 shadow-[0_0_40px_rgba(139,92,246,0.12)]">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">Pro Workspace</span>
                  <span className="px-2 py-0.5 rounded-full bg-[#8B5CF6]/20 text-[#A78BFA] text-[10px] font-bold uppercase">
                    Recommended
                  </span>
                </div>
                <div className="text-3xl font-bold text-white tabular-nums">
                  ₹999 <span className="text-xs font-normal text-zinc-400">/ month</span>
                </div>
                <p className="text-xs text-zinc-400">
                  Full AI Resume Optimizer + ATS keyword diff + .DOCX export.
                </p>
                <ul className="space-y-2.5 text-xs text-zinc-200 pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Everything in Starter</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Unlimited Gemini AI Resume Optimization</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Before/after ATS keyword coverage report</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Single-column .DOCX &amp; PDF export</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="w-full py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Open Pro Workspace
              </button>
            </div>

            {/* Plan 3 */}
            <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div className="text-sm font-semibold text-zinc-300">Team / Agency</div>
                <div className="text-3xl font-bold text-white tabular-nums">
                  Custom
                </div>
                <p className="text-xs text-zinc-400">
                  For career coaches and placement teams managing multiple candidates.
                </p>
                <ul className="space-y-2.5 text-xs text-zinc-300 pt-2">
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Dedicated Render backend &amp; API keys</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Custom ATS feed integrations</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Priority support</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="w-full py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                Sign In
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 border-b border-white/[0.08]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 space-y-6">
          <h2 className="text-2xl sm:text-3xl font-bold tracking-[-0.02em] text-white text-center">
            Frequently asked questions
          </h2>

          <div className="space-y-3">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-[#111114] border border-white/[0.08] rounded-xl overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left text-sm font-semibold text-white cursor-pointer"
                  >
                    <span>{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 transition-transform ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs text-zinc-400 leading-relaxed">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-10 text-center text-xs text-zinc-500">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-zinc-300 font-semibold">
            <Zap className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>QuickJob</span>
          </div>
          <span>© {new Date().getFullYear()} QuickJob. Built for fast, verified job discovery.</span>
          <button
            type="button"
            onClick={onNavigateSignIn}
            className="text-[#A78BFA] hover:text-white transition-colors cursor-pointer font-medium"
          >
            Sign In →
          </button>
        </div>
      </footer>
    </div>
  );
};
