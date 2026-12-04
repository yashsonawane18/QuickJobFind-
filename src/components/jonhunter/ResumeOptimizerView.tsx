import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Sparkles,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ShieldCheck,
  Download,
  Copy,
  Check,
  ArrowLeft,
  SlidersHorizontal,
  Briefcase,
  Target,
  MessageSquareWarning,
  Printer,
  Loader2,
  X,
  KeyRound,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { CandidateParsedProfile } from '../../lib/applicationApi';
import {
  ResumeOptimizerStatus,
  ResumeOptimizeResult,
  fetchResumeOptimizerStatus,
  optimizeResume,
  exportOptimizedResumeDocx,
  extractPlaceholderHints,
  applyMetricReplacements,
  rebuildOptimizedPlainText,
} from '../../lib/resumeOptimizerApi';

export interface ResumeOptimizerPrefillTarget {
  jobTitle: string;
  company: string;
  jobDescription: string;
  jobId?: string;
}

export interface ResumeOptimizerViewProps {
  activeResumeProfile?: CandidateParsedProfile | null;
  activeResumeFileName?: string;
  prefillTarget?: ResumeOptimizerPrefillTarget | null;
  onClearPrefill?: () => void;
  onBackToDiscover?: () => void;
}

type ResultTabId = 'resume' | 'keywords' | 'feedback' | 'audit';

export const ResumeOptimizerView: React.FC<ResumeOptimizerViewProps> = ({
  activeResumeProfile,
  activeResumeFileName,
  prefillTarget,
  onClearPrefill,
  onBackToDiscover,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [status, setStatus] = useState<ResumeOptimizerStatus | null>(null);
  const [resumeMode, setResumeMode] = useState<'session' | 'file' | 'text'>(() =>
    activeResumeProfile?.raw_resume_text && activeResumeProfile.raw_resume_text.trim().length >= 100
      ? 'session'
      : 'file'
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [pastedResumeText, setPastedResumeText] = useState('');

  const [jobMode, setJobMode] = useState<'jd' | 'title'>(() =>
    prefillTarget?.jobDescription ? 'jd' : 'title'
  );
  const [jobTitle, setJobTitle] = useState(() => prefillTarget?.jobTitle || '');
  const [company, setCompany] = useState(() => prefillTarget?.company || '');
  const [jobDescription, setJobDescription] = useState(() => prefillTarget?.jobDescription || '');

  const [optimizing, setOptimizing] = useState(false);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<ResumeOptimizeResult | null>(null);
  const [activeResultTab, setActiveResultTab] = useState<ResultTabId>('resume');
  const [metricReplacements, setMetricReplacements] = useState<Record<string, string>>({});
  const [inputsCollapsed, setInputsCollapsed] = useState(false);

  const hasSessionResume = Boolean(
    activeResumeProfile?.raw_resume_text && activeResumeProfile.raw_resume_text.trim().length >= 100
  );

  // Sync status on mount
  useEffect(() => {
    fetchResumeOptimizerStatus().then(setStatus).catch(() => {});
  }, []);

  // Sync prefill target when user jumps from a job card / modal
  useEffect(() => {
    if (prefillTarget) {
      setJobTitle(prefillTarget.jobTitle || '');
      setCompany(prefillTarget.company || '');
      setJobDescription(prefillTarget.jobDescription || '');
      setJobMode(prefillTarget.jobDescription && prefillTarget.jobDescription.trim().length >= 60 ? 'jd' : 'title');
      setInputsCollapsed(false);
    }
  }, [prefillTarget]);

  // Auto-switch to session resume if available and user hasn't picked a file/text yet
  useEffect(() => {
    if (hasSessionResume && !selectedFile && !pastedResumeText.trim()) {
      setResumeMode('session');
    } else if (!hasSessionResume && resumeMode === 'session') {
      setResumeMode('file');
    }
  }, [hasSessionResume, selectedFile, pastedResumeText, resumeMode]);

  const placeholderHints = useMemo(() => {
    if (!result?.optimizedResume) return [];
    return extractPlaceholderHints(result.optimizedResume);
  }, [result]);

  const liveResume = useMemo(() => {
    if (!result?.optimizedResume) return null;
    return applyMetricReplacements(result.optimizedResume, metricReplacements);
  }, [result, metricReplacements]);

  const livePlainText = useMemo(() => {
    if (!liveResume) return '';
    return rebuildOptimizedPlainText(liveResume);
  }, [liveResume]);

  const unverifiedNumberSet = useMemo(() => {
    const nums = new Set<string>();
    (result?.unverifiedMetrics || []).forEach((u) => {
      u.numbers.forEach((n) => nums.add(n));
    });
    return nums;
  }, [result]);

  const handlePickedFile = (file: File | null) => {
    if (!file) return;
    const extOk = /\.(pdf|docx|txt|md)$/i.test(file.name);
    if (!extOk) {
      toast.error('Please upload a PDF, DOCX, TXT, or MD file.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Maximum file size is 5 MB.');
      return;
    }
    setSelectedFile(file);
    setResumeMode('file');
    setErrorMsg(null);
  };

  const handleOptimize = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (resumeMode === 'file' && !selectedFile) {
      setErrorMsg('Please choose or drop a resume file (PDF, DOCX, or TXT).');
      return;
    }
    if (resumeMode === 'text' && pastedResumeText.trim().length < 100) {
      setErrorMsg('Please paste your full resume text (at least 100 characters).');
      return;
    }
    if (resumeMode === 'session' && !hasSessionResume) {
      setErrorMsg('Session resume text is unavailable. Please upload or paste your resume.');
      return;
    }

    if (jobMode === 'title' && !jobTitle.trim()) {
      setErrorMsg('Please enter a target job title (e.g. Senior Backend Engineer).');
      return;
    }
    if (jobMode === 'jd' && !jobDescription.trim() && !jobTitle.trim()) {
      setErrorMsg('Please paste a target job description or provide a job title.');
      return;
    }

    setOptimizing(true);
    try {
      const payloadText =
        resumeMode === 'session'
          ? activeResumeProfile?.raw_resume_text || ''
          : resumeMode === 'text'
          ? pastedResumeText.trim()
          : undefined;

      const data = await optimizeResume({
        file: resumeMode === 'file' ? selectedFile : null,
        resumeText: payloadText,
        jobTitle: jobTitle.trim(),
        jobDescription: jobMode === 'jd' ? jobDescription.trim() : '',
        company: company.trim(),
      });

      setResult(data);
      setMetricReplacements({});
      setActiveResultTab('resume');
      setInputsCollapsed(true);
      toast.success(
        `Resume optimized (${data.keywordCoverage.before}% → ${data.keywordCoverage.after}% keyword match)`
      );
    } catch (err: any) {
      const msg = err?.userMessage || err?.message || 'Could not optimize resume right now.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setOptimizing(false);
    }
  };

  const handleDownloadDocx = async () => {
    if (!liveResume) return;
    setExportingDocx(true);
    try {
      const blob = await exportOptimizedResumeDocx(liveResume);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      const safeName = (liveResume.name || 'Candidate').replace(/[^A-Za-z0-9_-]+/g, '_');
      a.download = `${safeName}_Resume_Optimized.docx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success('Downloaded ATS-optimized Word (.docx) file');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to download .docx');
    } finally {
      setExportingDocx(false);
    }
  };

  const handleCopyPlainText = async () => {
    if (!livePlainText) return;
    try {
      await navigator.clipboard.writeText(livePlainText);
      setCopiedText(true);
      toast.success('Optimized resume text copied to clipboard');
      setTimeout(() => setCopiedText(false), 2000);
    } catch {
      toast.error('Clipboard permission denied');
    }
  };

  const handlePrintPdf = () => {
    if (!liveResume) return;
    const printWin = window.open('', '_blank', 'width=860,height=900');
    if (!printWin) {
      toast.error('Popup blocked. Allow popups to save as PDF.');
      return;
    }
    const escapeHtml = (s: string) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const contactLine = [
      liveResume.contact.email,
      liveResume.contact.phone,
      liveResume.contact.location,
      ...(liveResume.contact.links || []),
    ]
      .filter(Boolean)
      .map(escapeHtml)
      .join('  |  ');

    const html = `<!DOCTYPE html><html><head><meta charset="utf-8" /><title>${escapeHtml(liveResume.name || 'Resume')} - Optimized</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Arial, Helvetica, sans-serif; color: #111827; font-size: 10.5pt; line-height: 1.45; margin: 0; }
  h1 { text-align: center; font-size: 18pt; margin: 0 0 2px; }
  .hd { text-align: center; color: #4b5563; font-size: 11pt; margin-bottom: 3px; }
  .ct { text-align: center; color: #4b5563; font-size: 9.5pt; margin-bottom: 10px; }
  h2 { font-size: 10.5pt; text-transform: uppercase; letter-spacing: .06em; border-bottom: 1.5px solid #374151; padding-bottom: 2px; margin: 14px 0 6px; }
  .row { display: flex; justify-content: space-between; font-weight: 700; margin-top: 6px; }
  .meta { color: #6b7280; font-style: italic; font-size: 9.5pt; margin-bottom: 3px; }
  ul { margin: 3px 0 6px; padding-left: 18px; }
  li { margin-bottom: 2px; }
</style></head><body>
  <h1>${escapeHtml(liveResume.name)}</h1>
  ${liveResume.headline ? `<div class="hd">${escapeHtml(liveResume.headline)}</div>` : ''}
  ${contactLine ? `<div class="ct">${contactLine}</div>` : ''}
  ${liveResume.summary ? `<h2>Professional Summary</h2><p>${escapeHtml(liveResume.summary)}</p>` : ''}
  ${liveResume.skills.length ? `<h2>Skills</h2>${liveResume.skills.map((s) => `<p style="margin:2px 0"><strong>${escapeHtml(s.category)}:</strong> ${escapeHtml(s.items.join(', '))}</p>`).join('')}` : ''}
  ${liveResume.experience.length ? `<h2>Professional Experience</h2>${liveResume.experience.map((e) => `<div class="row"><span>${escapeHtml(e.role)} | ${escapeHtml(e.company)}</span></div><div class="meta">${escapeHtml([e.location, e.dates].filter(Boolean).join(' | '))}</div><ul>${e.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`).join('')}` : ''}
  ${liveResume.projects.length ? `<h2>Projects</h2>${liveResume.projects.map((p) => `<div class="row"><span>${escapeHtml(p.name)}${p.technologies.length ? ` | ${escapeHtml(p.technologies.join(', '))}` : ''}</span></div><ul>${p.bullets.map((b) => `<li>${escapeHtml(b)}</li>`).join('')}</ul>`).join('')}` : ''}
  ${liveResume.education.length ? `<h2>Education</h2>${liveResume.education.map((ed) => `<div class="row"><span>${escapeHtml(ed.degree)} | ${escapeHtml(ed.institution)}</span></div><div class="meta">${escapeHtml([ed.dates, ed.details].filter(Boolean).join(' | '))}</div>`).join('')}` : ''}
  ${liveResume.certifications.length ? `<h2>Certifications</h2><ul>${liveResume.certifications.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>` : ''}
</body></html>`;
    printWin.document.open();
    printWin.document.write(html);
    printWin.document.close();
    printWin.focus();
    setTimeout(() => printWin.print(), 250);
  };

  const renderAnnotatedText = (text: string) => {
    if (!text) return null;
    const parts = text.split(/(\[ADD METRIC:[^\]]*\])/gi);
    return parts.map((segment, i) => {
      if (/^\[ADD METRIC:/i.test(segment)) {
        return (
          <mark
            key={i}
            className="bg-amber-200 text-amber-950 px-1.5 py-0.5 rounded font-semibold text-[11px]"
          >
            {segment}
          </mark>
        );
      }
      if (unverifiedNumberSet.size > 0) {
        const words = segment.split(/(\b\d[\d,]*(?:\.\d+)?(?:\s?(?:%|x|X|k|K|M|\+))?)/g);
        return (
          <React.Fragment key={i}>
            {words.map((w, idx) =>
              w && unverifiedNumberSet.has(w.trim()) ? (
                <mark
                  key={idx}
                  className="bg-rose-200 text-rose-900 px-1 rounded font-semibold"
                  title="Number not present in original resume — verify before sending"
                >
                  {w}
                </mark>
              ) : (
                <React.Fragment key={idx}>{w}</React.Fragment>
              )
            )}
          </React.Fragment>
        );
      }
      return <React.Fragment key={i}>{segment}</React.Fragment>;
    });
  };

  const coverageLift = result ? result.keywordCoverage.after - result.keywordCoverage.before : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-white">
      {/* Executive Studio Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-[#141414] border border-[#262626] p-6 sm:p-8 shadow-2xl">
        <div className="absolute top-0 right-0 -mt-12 -mr-12 w-80 h-80 rounded-full bg-[#8B5CF6]/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-3xl space-y-3">
            <div className="flex items-center gap-2 flex-wrap">
              {onBackToDiscover && (
                <button
                  type="button"
                  onClick={onBackToDiscover}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A0A0A] border border-[#262626] hover:border-[#8B5CF6]/40 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Back to Feed</span>
                </button>
              )}

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/35">
                <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Gemini AI Resume Optimizer</span>
              </span>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                  status?.aiConfigured
                    ? 'bg-[#8B5CF6]/15 text-purple-200 border-[#8B5CF6]/40'
                    : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                }`}
              >
                <KeyRound className="w-3 h-3" />
                <span>
                  {status === null
                    ? 'Checking AI Config...'
                    : status.aiConfigured
                    ? status.fallbackEnabled
                      ? `Gemini Ready (${status.keyCount || 2}-Key Fallback)`
                      : 'Gemini Key Connected'
                    : 'Awaiting GEMINI_API_KEY in .env'}
                </span>
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-white tracking-tight">
              ATS Resume <span className="text-[#A78BFA]">Tailoring Studio</span>
            </h1>

            <p className="text-sm text-[#A1A1AA] leading-relaxed max-w-2xl">
              Rewrites your summary, skills, and experience bullets around target requisitions with zero fabricated employers, dates, or fake numbers — plus code-verified keyword coverage and single-column Word (.docx) export.
            </p>
          </div>

          {/* Value Metrics Strip */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0 lg:w-[400px]">
            <div className="p-3.5 rounded-2xl bg-[#0A0A0A] border border-[#262626]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Safety Layer
              </span>
              <span className="text-sm font-extrabold text-white mt-1 block">Zero Fake Data</span>
              <span className="text-[11px] text-[#A78BFA]">Code-verified</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#0A0A0A] border border-[#262626]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Metrics Policy
              </span>
              <span className="text-sm font-extrabold text-white mt-1 block">Guided Fill</span>
              <span className="text-[11px] text-zinc-400">[ADD METRIC]</span>
            </div>
            <div className="p-3.5 rounded-2xl bg-[#0A0A0A] border border-[#262626]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                Export Ready
              </span>
              <span className="text-sm font-extrabold text-white mt-1 block">.DOCX & PDF</span>
              <span className="text-[11px] text-zinc-400">ATS single-col</span>
            </div>
          </div>
        </div>

        {status && !status.aiConfigured && (
          <div className="relative z-10 mt-5 p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-start gap-3 text-xs text-amber-200">
            <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold text-amber-300">Gemini API Key Pending Setup:</span>{' '}
              Add <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-amber-200">GEMINI_API_KEY=...</code> in your project{' '}
              <code className="px-1.5 py-0.5 rounded bg-black/40 font-mono text-amber-200">.env</code> file to activate live optimization. Everything else is wired and ready.
            </div>
          </div>
        )}
      </div>

      {/* Input Workbench (auto-collapses after optimization so results appear above the fold) */}
      {inputsCollapsed && result ? (
        <div className="bg-[#141414] border border-[#262626] rounded-2xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center gap-3 flex-wrap text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[#A78BFA] font-semibold">
              <FileText className="w-3.5 h-3.5" />
              {resumeMode === 'session'
                ? activeResumeProfile?.name || 'Session Resume'
                : resumeMode === 'file'
                ? selectedFile?.name || 'Uploaded Resume'
                : 'Pasted Resume'}
            </span>
            <span className="text-zinc-500">→</span>
            <span className="font-bold text-white">
              {jobTitle || result.jdAnalysis.targetRole || 'Target Role'}
              {company ? ` @ ${company}` : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={() => setInputsCollapsed(false)}
            className="px-3.5 py-1.5 rounded-xl bg-[#0A0A0A] border border-[#262626] hover:border-[#8B5CF6]/50 text-xs font-semibold text-zinc-200 hover:text-white cursor-pointer shrink-0"
          >
            Edit Inputs & Re-run
          </button>
        </div>
      ) : (
      <form onSubmit={handleOptimize} className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Card 1: Candidate Current Resume */}
          <div className="bg-[#141414] border border-[#262626] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA]">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">1. Current Candidate Resume</h2>
                  <p className="text-[11px] text-zinc-400">PDF, DOCX, TXT, or synced session profile</p>
                </div>
              </div>

              {/* Source Mode Selector */}
              <div className="inline-flex p-1 rounded-xl bg-[#0A0A0A] border border-[#262626] gap-1">
                {hasSessionResume && (
                  <button
                    type="button"
                    onClick={() => setResumeMode('session')}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                      resumeMode === 'session'
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-400 hover:text-white'
                    }`}
                  >
                    Session Resume
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setResumeMode('file')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    resumeMode === 'file' ? 'bg-[#8B5CF6] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Upload File
                </button>
                <button
                  type="button"
                  onClick={() => setResumeMode('text')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    resumeMode === 'text' ? 'bg-[#8B5CF6] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {resumeMode === 'session' && hasSessionResume && (
              <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#8B5CF6]/35 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <CheckCircle2 className="w-4 h-4 text-[#A78BFA]" />
                    <span className="font-bold text-white">
                      {activeResumeFileName || `${activeResumeProfile?.name || 'Candidate'} Resume`}
                    </span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/30">
                    Synced from Feed
                  </span>
                </div>
                <p className="text-xs text-zinc-400 line-clamp-4 font-mono leading-relaxed">
                  {activeResumeProfile?.raw_resume_text?.slice(0, 320)}...
                </p>
              </div>
            )}

            {resumeMode === 'file' && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,.md"
                  hidden
                  onChange={(e) => handlePickedFile(e.target.files?.[0] || null)}
                />
                <div
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragging(false);
                    handlePickedFile(e.dataTransfer.files?.[0] || null);
                  }}
                  className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                    isDragging
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]/10'
                      : 'border-[#262626] hover:border-[#8B5CF6]/50 bg-[#0A0A0A]'
                  }`}
                >
                  <Upload className="w-6 h-6 text-[#A78BFA] mx-auto mb-2" />
                  <p className="text-xs font-semibold text-white">
                    {selectedFile ? selectedFile.name : 'Click to choose or drag your resume here'}
                  </p>
                  <p className="text-[11px] text-zinc-400 mt-1">PDF, DOCX, TXT, or MD &middot; max 5 MB</p>
                </div>
              </div>
            )}

            {resumeMode === 'text' && (
              <textarea
                value={pastedResumeText}
                onChange={(e) => setPastedResumeText(e.target.value)}
                rows={6}
                placeholder="Paste the full text of the candidate's current resume here..."
                className="w-full rounded-xl bg-[#0A0A0A] border border-[#262626] focus:border-[#8B5CF6] p-3 text-xs text-white placeholder-zinc-500 outline-none resize-y font-mono"
              />
            )}
          </div>

          {/* Card 2: Target Job / Requisition */}
          <div className="bg-[#141414] border border-[#262626] rounded-2xl p-5 sm:p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 flex items-center justify-center text-[#A78BFA]">
                  <Target className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm font-bold text-white">2. Target Role & Job Requirements</h2>
                  <p className="text-[11px] text-zinc-400">Optimize by role title or full JD</p>
                </div>
              </div>

              <div className="inline-flex p-1 rounded-xl bg-[#0A0A0A] border border-[#262626] gap-1">
                <button
                  type="button"
                  onClick={() => setJobMode('title')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    jobMode === 'title' ? 'bg-[#8B5CF6] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Job Title Only
                </button>
                <button
                  type="button"
                  onClick={() => setJobMode('jd')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors cursor-pointer ${
                    jobMode === 'jd' ? 'bg-[#8B5CF6] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Full Job Description
                </button>
              </div>
            </div>

            {prefillTarget && (
              <div className="px-3 py-2 rounded-xl bg-[#8B5CF6]/10 border border-[#8B5CF6]/30 flex items-center justify-between text-xs">
                <span className="text-purple-200 truncate">
                  Target loaded: <strong className="text-white">{prefillTarget.jobTitle}</strong>
                  {prefillTarget.company ? ` @ ${prefillTarget.company}` : ''}
                </span>
                {onClearPrefill && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearPrefill();
                      setJobTitle('');
                      setCompany('');
                      setJobDescription('');
                    }}
                    className="text-zinc-400 hover:text-white p-0.5 cursor-pointer"
                    title="Clear loaded job"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Target Job Title {jobMode === 'title' ? '*' : '(Optional)'}
                </label>
                <input
                  type="text"
                  value={jobTitle}
                  onChange={(e) => setJobTitle(e.target.value)}
                  maxLength={150}
                  placeholder="e.g. Senior Python Backend Engineer"
                  className="w-full rounded-xl bg-[#0A0A0A] border border-[#262626] focus:border-[#8B5CF6] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-zinc-300 mb-1">
                  Company (Optional)
                </label>
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  maxLength={150}
                  placeholder="e.g. Stripe, Razorpay, Databricks"
                  className="w-full rounded-xl bg-[#0A0A0A] border border-[#262626] focus:border-[#8B5CF6] px-3 py-2 text-xs text-white placeholder-zinc-500 outline-none"
                />
              </div>
            </div>

            {jobMode === 'jd' ? (
              <textarea
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
                rows={4}
                placeholder="Paste the full job description here (responsibilities, required skills, qualifications)..."
                className="w-full rounded-xl bg-[#0A0A0A] border border-[#262626] focus:border-[#8B5CF6] p-3 text-xs text-white placeholder-zinc-500 outline-none resize-y"
              />
            ) : (
              <p className="text-[11px] text-zinc-400 bg-[#0A0A0A] border border-[#262626] rounded-xl p-3">
                In <strong className="text-zinc-200">Job Title Only</strong> mode, Gemini infers standard ATS keywords and seniority competencies recruiters screen for in that title. Switch to <strong className="text-zinc-200">Full Job Description</strong> for role-specific tailoring.
              </p>
            )}
          </div>
        </div>

        {/* Submit & Error Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#141414] border border-[#262626] rounded-2xl p-4">
          <div className="text-xs text-zinc-400 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#A78BFA] shrink-0" />
            <span>Contacts locked to original resume · Metrics never fabricated · Real-time keyword diff</span>
          </div>

          <button
            type="submit"
            disabled={optimizing}
            className="btn-quickjob-primary px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {optimizing ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Optimizing with Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Optimize Resume</span>
              </>
            )}
          </button>
        </div>

        {errorMsg && (
          <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-3 text-xs text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
        )}
      </form>
      )}

      {/* Results Studio */}
      {result && liveResume && (
        <div className="space-y-5 animate-in fade-in duration-300">
          {/* Score Delta & Telemetry Card */}
          <div className="bg-[#141414] border border-[#262626] rounded-2xl p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-[#A78BFA]" />
                  <span className="text-xs font-bold uppercase tracking-wider text-[#A78BFA]">
                    ATS Keyword Match Impact
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-white mt-1">
                  {result.jdAnalysis.targetRole || jobTitle || 'Target Role'}
                  {result.meta?.company ? ` — ${result.meta.company}` : ''}
                </h3>
                {result.meta && (
                  <p className="text-[11px] text-zinc-400 mt-0.5 font-mono">
                    Model: {result.meta.model} · {(result.meta.tookMs / 1000).toFixed(1)}s · {result.keywordReport.totalKeywords} target keywords evaluated
                  </p>
                )}
              </div>

              {/* Coverage Gauges */}
              <div className="flex items-center gap-5 flex-wrap">
                <div>
                  <span className="text-[11px] text-zinc-400 block">Original Coverage</span>
                  <div className="flex items-center gap-2.5 mt-1">
                    <div className="w-32 h-2.5 rounded-full bg-[#0A0A0A] border border-[#262626] overflow-hidden">
                      <div
                        className="h-full bg-zinc-500 rounded-full"
                        style={{ width: `${result.keywordCoverage.before}%` }}
                      />
                    </div>
                    <span className="text-sm font-bold text-zinc-300 tabular-nums">
                      {result.keywordCoverage.before}%
                    </span>
                  </div>
                </div>

                <div>
                  <span className="text-[11px] text-[#A78BFA] font-semibold block">Optimized Coverage</span>
                  <div className="flex items-center gap-2.5 mt-1">
                    <div className="w-32 h-2.5 rounded-full bg-[#0A0A0A] border border-[#262626] overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-[#7C3AED] to-[#A78BFA] rounded-full"
                        style={{ width: `${result.keywordCoverage.after}%` }}
                      />
                    </div>
                    <span className="text-sm font-extrabold text-white tabular-nums">
                      {result.keywordCoverage.after}%
                    </span>
                  </div>
                </div>

                {coverageLift > 0 && (
                  <span className="px-3 py-1 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-[#A78BFA] text-xs font-extrabold tabular-nums">
                    +{coverageLift}% Lift
                  </span>
                )}
              </div>
            </div>

            {/* Guided Placeholder Metric Inputs */}
            {placeholderHints.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                    <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                    <span>Fill Real Metrics Before Downloading ({placeholderHints.length} suggested)</span>
                  </div>
                  <span className="text-[11px] text-amber-200/80">
                    No numbers were fabricated. Type real values below to replace [ADD METRIC: ...] live.
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  {placeholderHints.map((item) => (
                    <div key={item.key} className="flex items-center gap-3 bg-[#0A0A0A] border border-[#262626] rounded-xl px-3 py-2.5">
                      <span className="text-[11px] text-zinc-300 flex-1 leading-snug" title={item.hint}>
                        {item.hint}
                      </span>
                      <input
                        type="text"
                        value={metricReplacements[item.key] || ''}
                        onChange={(e) =>
                          setMetricReplacements((prev) => ({ ...prev, [item.key]: e.target.value }))
                        }
                        placeholder="e.g. 35%"
                        className="w-28 rounded-lg bg-[#141414] border border-[#262626] focus:border-[#8B5CF6] px-2 py-1 text-xs text-white placeholder-zinc-500 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Unverified Metric Warnings */}
            {result.unverifiedMetrics.length > 0 && (
              <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 space-y-1.5">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>Unverified Numbers Detected — Please Check Before Sending</span>
                </div>
                <ul className="list-disc pl-5 space-y-1 text-rose-200/90">
                  {result.unverifiedMetrics.map((m, idx) => (
                    <li key={idx}>
                      <strong>{m.section}:</strong> {m.numbers.join(', ')}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Safety Net Warnings */}
            {result.warnings.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#0A0A0A] border border-[#262626] text-xs text-zinc-300 space-y-1">
                <div className="font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>Deterministic Guardrail Checks</span>
                </div>
                <ul className="list-disc pl-5 space-y-0.5 text-zinc-400">
                  {result.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Sub-Tabs & Export Toolbar */}
          <div className="bg-[#141414] border border-[#262626] rounded-2xl overflow-hidden shadow-xl">
            <div className="px-5 py-3.5 border-b border-[#262626] flex flex-col md:flex-row md:items-center justify-between gap-3 bg-[#101014]">
              <div className="flex items-center gap-1.5 flex-wrap">
                {[
                  { id: 'resume' as const, label: 'Optimized Resume' },
                  { id: 'keywords' as const, label: `Keyword Report (${result.keywordReport.totalKeywords})` },
                  { id: 'feedback' as const, label: 'Recruiter Feedback' },
                  { id: 'audit' as const, label: 'JD & Bullet Audit' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveResultTab(tab.id)}
                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      activeResultTab === tab.id
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={handleCopyPlainText}
                  className="px-3 py-1.5 rounded-xl bg-[#0A0A0A] border border-[#262626] hover:border-[#8B5CF6]/40 text-xs font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedText ? <Check className="w-3.5 h-3.5 text-[#A78BFA]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedText ? 'Copied Text' : 'Copy Text'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrintPdf}
                  className="px-3 py-1.5 rounded-xl bg-[#0A0A0A] border border-[#262626] hover:border-[#8B5CF6]/40 text-xs font-semibold text-zinc-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>

                <button
                  type="button"
                  disabled={exportingDocx}
                  onClick={handleDownloadDocx}
                  className="btn-quickjob-primary px-4 py-1.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {exportingDocx ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  <span>Download .DOCX</span>
                </button>
              </div>
            </div>

            <div className="p-5 sm:p-6">
              {/* Tab 1: Formatted ATS Document Preview */}
              {activeResultTab === 'resume' && (
                <div className="bg-white text-zinc-900 rounded-xl p-6 sm:p-10 max-w-4xl mx-auto shadow-2xl font-sans text-[13.5px] leading-relaxed">
                  {liveResume.name && (
                    <h2 className="text-2xl font-bold text-center text-zinc-950 tracking-tight">
                      {liveResume.name}
                    </h2>
                  )}
                  {liveResume.headline && (
                    <p className="text-center text-zinc-600 text-sm font-medium mt-0.5">
                      {liveResume.headline}
                    </p>
                  )}
                  <p className="text-center text-zinc-500 text-xs mt-1 break-words">
                    {[
                      liveResume.contact.email,
                      liveResume.contact.phone,
                      liveResume.contact.location,
                      ...(liveResume.contact.links || []),
                    ]
                      .filter(Boolean)
                      .join('  |  ')}
                  </p>

                  {liveResume.summary && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Professional Summary
                      </h3>
                      <p className="text-zinc-800">{renderAnnotatedText(liveResume.summary)}</p>
                    </div>
                  )}

                  {liveResume.skills.length > 0 && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Skills
                      </h3>
                      <div className="space-y-1">
                        {liveResume.skills.map((grp, i) => (
                          <p key={i} className="text-zinc-800">
                            {grp.category && <strong className="text-zinc-950">{grp.category}: </strong>}
                            {grp.items.join(', ')}
                          </p>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveResume.experience.length > 0 && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Professional Experience
                      </h3>
                      <div className="space-y-4">
                        {liveResume.experience.map((exp, idx) => (
                          <div key={idx}>
                            <div className="flex flex-wrap justify-between gap-2 font-bold text-zinc-950">
                              <span>
                                {exp.role}
                                {exp.company ? ` | ${exp.company}` : ''}
                              </span>{' '}
                              <span className="font-normal text-zinc-600 text-xs">
                                {[exp.location, exp.dates].filter(Boolean).join(' · ')}
                              </span>
                            </div>
                            <ul className="list-disc pl-5 mt-1 space-y-1 text-zinc-800">
                              {exp.bullets.map((b, bIdx) => (
                                <li key={bIdx}>{renderAnnotatedText(b)}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveResume.projects.length > 0 && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Projects
                      </h3>
                      <div className="space-y-3">
                        {liveResume.projects.map((proj, idx) => (
                          <div key={idx}>
                            <div className="font-bold text-zinc-950">
                              {proj.name}
                              {proj.technologies.length > 0 && (
                                <span className="font-normal text-zinc-600 text-xs">
                                  {' '}
                                  | {proj.technologies.join(', ')}
                                </span>
                              )}
                            </div>
                            <ul className="list-disc pl-5 mt-1 space-y-1 text-zinc-800">
                              {proj.bullets.map((b, bIdx) => (
                                <li key={bIdx}>{renderAnnotatedText(b)}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveResume.education.length > 0 && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Education
                      </h3>
                      <div className="space-y-2">
                        {liveResume.education.map((edu, idx) => (
                          <div key={idx} className="flex flex-wrap justify-between gap-2">
                            <div>
                              <strong className="text-zinc-950">{edu.degree}</strong>
                              {edu.institution && <span className="text-zinc-700"> | {edu.institution}</span>}
                              {edu.details && <span className="text-zinc-600 text-xs"> · {edu.details}</span>}
                            </div>
                            <span className="text-zinc-600 text-xs">{edu.dates}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {liveResume.certifications.length > 0 && (
                    <div className="mt-5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-800 border-b border-zinc-300 pb-1 mb-2">
                        Certifications
                      </h3>
                      <ul className="list-disc pl-5 space-y-1 text-zinc-800">
                        {liveResume.certifications.map((c, idx) => (
                          <li key={idx}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Keyword Report */}
              {activeResultTab === 'keywords' && (
                <div className="space-y-5">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#A78BFA] mb-2">
                      Keywords Newly Integrated ({result.keywordReport.keywordsAdded.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {result.keywordReport.keywordsAdded.length > 0 ? (
                        result.keywordReport.keywordsAdded.map((kw, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-full text-xs font-semibold bg-[#8B5CF6]/20 text-purple-200 border border-[#8B5CF6]/40"
                          >
                            + {kw}
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-zinc-400">All supported skills were already present or needed explicit evidence.</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-300 mb-2">
                      Already Present in Original ({result.keywordReport.keywordsAlreadyPresent.length})
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      {result.keywordReport.keywordsAlreadyPresent.map((kw, i) => (
                        <span
                          key={i}
                          className="px-2.5 py-1 rounded-full text-xs bg-[#0A0A0A] text-zinc-300 border border-[#262626]"
                        >
                          ✓ {kw}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-rose-300 mb-2">
                      Still Missing ({result.keywordReport.keywordsMissing.length})
                    </h4>
                    {result.keywordReport.keywordsMissing.length > 0 ? (
                      <ul className="space-y-2">
                        {result.keywordReport.keywordsMissing.map((item, idx) => (
                          <li
                            key={idx}
                            className="p-3 rounded-xl bg-[#0A0A0A] border border-[#262626] text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1"
                          >
                            <strong className="text-rose-300">{item.keyword}</strong>
                            <span className="text-zinc-400">{item.reason}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-zinc-400">Zero missing JD keywords detected.</p>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 3: Recruiter Feedback */}
              {activeResultTab === 'feedback' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  <div className="p-5 rounded-2xl bg-[#0A0A0A] border border-rose-500/25 space-y-3">
                    <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
                      <MessageSquareWarning className="w-4 h-4 text-rose-400" />
                      <span>3 Honest Critiques of Original Resume</span>
                    </div>
                    <ol className="list-decimal pl-5 space-y-2.5 text-xs text-zinc-300 leading-relaxed">
                      {result.recruiterFeedback.brutalTruths.map((t, i) => (
                        <li key={i}>{t}</li>
                      ))}
                    </ol>
                  </div>

                  <div className="p-5 rounded-2xl bg-[#0A0A0A] border border-[#8B5CF6]/35 space-y-3">
                    <div className="flex items-center gap-2 text-[#A78BFA] font-bold text-sm">
                      <CheckCircle2 className="w-4 h-4 text-[#8B5CF6]" />
                      <span>3 Key Improvements Applied</span>
                    </div>
                    <ol className="list-decimal pl-5 space-y-2.5 text-xs text-zinc-200 leading-relaxed">
                      {result.recruiterFeedback.improvementsMade.map((imp, i) => (
                        <li key={i}>{imp}</li>
                      ))}
                    </ol>
                  </div>
                </div>
              )}

              {/* Tab 4: JD & Weakness Audit */}
              {activeResultTab === 'audit' && (
                <div className="space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        Required Skills Extracted
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {result.jdAnalysis.requiredSkills.map((s, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md bg-[#141414] border border-[#262626] text-[11px] text-zinc-200">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] space-y-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                        Tools & Platforms
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {result.jdAnalysis.tools.map((t, i) => (
                          <span key={i} className="px-2 py-0.5 rounded-md bg-[#141414] border border-[#262626] text-[11px] text-zinc-200">
                            {t}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {result.resumeAnalysis.weakBullets.length > 0 && (
                    <div className="rounded-xl border border-[#262626] overflow-hidden">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead>
                          <tr className="bg-[#0A0A0A] border-b border-[#262626] text-zinc-400 uppercase text-[11px]">
                            <th className="p-3 font-semibold">Original Weak Bullet</th>
                            <th className="p-3 font-semibold">Diagnosis</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#262626]">
                          {result.resumeAnalysis.weakBullets.map((wb, i) => (
                            <tr key={i} className="bg-[#141414]">
                              <td className="p-3 text-zinc-300 align-top">{wb.original}</td>
                              <td className="p-3 text-amber-300 align-top">{wb.issue}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {result.resumeAnalysis.lowValueContent.length > 0 && (
                    <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#262626] text-xs space-y-1.5">
                      <span className="font-bold text-zinc-300 block">Low-Value / Fluff Trimmed</span>
                      <ul className="list-disc pl-5 text-zinc-400 space-y-1">
                        {result.resumeAnalysis.lowValueContent.map((lv, i) => (
                          <li key={i}>{lv}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ResumeOptimizerView;
