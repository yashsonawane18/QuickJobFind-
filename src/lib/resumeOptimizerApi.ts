/**
 * Resume Optimizer API Client (resumeOptimizerApi.ts)
 * Connects the QuickJob UI to FastAPI /api/resume/optimizer/status, /api/resume/optimize, and /api/resume/export/docx.
 */

import { getJobEngineCandidates, setCachedWorkingEngineUrl } from './quickjobDiscoveryApi';
import { ApiError } from './errors/AppError';
import { errorLogger } from './errors/errorLogger';

export interface ResumeOptimizerStatus {
  ok: boolean;
  aiConfigured: boolean;
  keyCount?: number;
  fallbackEnabled?: boolean;
  models: string[];
}

export interface OptimizedResumeContact {
  email: string;
  phone: string;
  location: string;
  links: string[];
}

export interface OptimizedResumeSkillGroup {
  category: string;
  items: string[];
}

export interface OptimizedResumeExperience {
  company: string;
  role: string;
  location: string;
  dates: string;
  bullets: string[];
}

export interface OptimizedResumeProject {
  name: string;
  technologies: string[];
  bullets: string[];
}

export interface OptimizedResumeEducation {
  institution: string;
  degree: string;
  dates: string;
  details: string;
}

export interface OptimizedResumeData {
  name: string;
  headline: string;
  contact: OptimizedResumeContact;
  summary: string;
  skills: OptimizedResumeSkillGroup[];
  experience: OptimizedResumeExperience[];
  projects: OptimizedResumeProject[];
  education: OptimizedResumeEducation[];
  certifications: string[];
}

export interface KeywordMissingItem {
  keyword: string;
  reason: string;
}

export interface WeakBulletAudit {
  original: string;
  issue: string;
}

export interface MetricPlaceholderItem {
  section: string;
  hint: string;
  text: string;
}

export interface UnverifiedMetricItem {
  section: string;
  text: string;
  numbers: string[];
}

export interface ResumeOptimizeResult {
  jdAnalysis: {
    targetRole: string;
    seniority: string;
    source: string;
    requiredSkills: string[];
    tools: string[];
    responsibilities: string[];
    keywords: string[];
  };
  resumeAnalysis: {
    missingKeywords: string[];
    weakBullets: WeakBulletAudit[];
    lowValueContent: string[];
  };
  optimizedResume: OptimizedResumeData;
  optimizedResumeText: string;
  keywordReport: {
    totalKeywords: number;
    keywordsAdded: string[];
    keywordsAlreadyPresent: string[];
    keywordsMissing: KeywordMissingItem[];
  };
  keywordCoverage: {
    before: number;
    after: number;
  };
  recruiterFeedback: {
    brutalTruths: string[];
    improvementsMade: string[];
  };
  metricPlaceholders: MetricPlaceholderItem[];
  unverifiedMetrics: UnverifiedMetricItem[];
  warnings: string[];
  meta?: {
    mode: 'job_description' | 'job_title_only';
    jobTitle: string;
    company: string;
    model: string;
    tookMs: number;
    originalResumeChars: number;
  };
}

export async function fetchResumeOptimizerStatus(): Promise<ResumeOptimizerStatus> {
  const candidates = getJobEngineCandidates();
  for (const base of candidates) {
    const url = base ? `${base}/api/resume/optimizer/status` : '/api/resume/optimizer/status';
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (res.ok) {
        setCachedWorkingEngineUrl(base);
        return await res.json();
      }
    } catch {
      continue;
    }
  }
  return { ok: false, aiConfigured: false, models: [] };
}

export async function optimizeResume(params: {
  file?: File | null;
  resumeText?: string;
  jobTitle?: string;
  jobDescription?: string;
  company?: string;
}): Promise<ResumeOptimizeResult> {
  const candidates = getJobEngineCandidates();
  let lastError: Error | null = null;

  for (const base of candidates) {
    const url = base ? `${base}/api/resume/optimize` : '/api/resume/optimize';
    try {
      let res: Response;
      if (params.file) {
        const formData = new FormData();
        formData.append('resume', params.file);
        if (params.jobTitle) formData.append('jobTitle', params.jobTitle);
        if (params.jobDescription) formData.append('jobDescription', params.jobDescription);
        if (params.company) formData.append('company', params.company);
        res = await fetch(url, {
          method: 'POST',
          body: formData,
          signal: AbortSignal.timeout(125000),
        });
      } else {
        res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            resumeText: params.resumeText || '',
            jobTitle: params.jobTitle || '',
            jobDescription: params.jobDescription || '',
            company: params.company || '',
          }),
          signal: AbortSignal.timeout(125000),
        });
      }

      if (res.ok) {
        setCachedWorkingEngineUrl(base);
        return await res.json();
      }

      const errBody = await res.json().catch(() => ({ error: 'Optimization failed.' }));
      const msg = errBody.error || errBody.detail || 'Resume optimization failed.';
      // Client / key / validation / quota errors should surface immediately rather than falling back.
      if (res.status >= 400 && res.status < 500) {
        throw new ApiError(msg, {
          statusCode: res.status,
          endpoint: url,
          userMessage: msg,
        });
      }
      lastError = new ApiError(msg, { statusCode: res.status, endpoint: url, userMessage: msg });
    } catch (e: any) {
      if (e instanceof ApiError && e.statusCode && e.statusCode >= 400 && e.statusCode < 500) {
        throw e;
      }
      errorLogger.warn('resumeOptimizerApi', `Optimize request failed at ${url}`, { e });
      lastError = e instanceof ApiError
        ? e
        : new ApiError(e?.message || 'Unable to connect to Resume Optimizer service', {
            category: 'NETWORK_OFFLINE',
            endpoint: url,
            userMessage: 'Unable to reach QuickJob backend (port 5055). Please verify the server is running.',
          });
    }
  }

  throw lastError || new ApiError('Resume optimization failed.');
}

export async function exportOptimizedResumeDocx(optimizedResume: OptimizedResumeData): Promise<Blob> {
  const candidates = getJobEngineCandidates();
  let lastError: Error | null = null;

  for (const base of candidates) {
    const url = base ? `${base}/api/resume/export/docx` : '/api/resume/export/docx';
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ optimizedResume }),
        signal: AbortSignal.timeout(30000),
      });
      if (res.ok) {
        setCachedWorkingEngineUrl(base);
        return await res.blob();
      }
      const errBody = await res.json().catch(() => ({ error: 'Word export failed.' }));
      lastError = new Error(errBody.error || 'Failed to generate Word (.docx) file.');
    } catch (e: any) {
      lastError = e;
    }
  }

  throw lastError || new Error('Unable to export Word (.docx) file.');
}

const PLACEHOLDER_REGEX = /\[ADD METRIC:\s*([^\]]*)\]/gi;

export function extractPlaceholderHints(resume: OptimizedResumeData): { hint: string; key: string }[] {
  const seen = new Set<string>();
  const list: { hint: string; key: string }[] = [];

  const scan = (text: string) => {
    const re = new RegExp(PLACEHOLDER_REGEX.source, 'gi');
    let m: RegExpExecArray | null;
    while ((m = re.exec(text || ''))) {
      const hint = m[1].trim();
      const key = hint.toLowerCase();
      if (hint && !seen.has(key)) {
        seen.add(key);
        list.push({ hint, key });
      }
    }
  };

  scan(resume.summary);
  resume.experience.forEach((e) => e.bullets.forEach(scan));
  resume.projects.forEach((p) => p.bullets.forEach(scan));
  return list;
}

export function applyMetricReplacements(
  resume: OptimizedResumeData,
  replacements: Record<string, string>
): OptimizedResumeData {
  const replaceStr = (text: string): string =>
    (text || '').replace(PLACEHOLDER_REGEX, (full, hintText: string) => {
      const key = String(hintText || '').trim().toLowerCase();
      const val = (replacements[key] || '').trim();
      return val || full;
    });

  return {
    ...resume,
    summary: replaceStr(resume.summary),
    experience: resume.experience.map((e) => ({
      ...e,
      bullets: e.bullets.map(replaceStr),
    })),
    projects: resume.projects.map((p) => ({
      ...p,
      bullets: p.bullets.map(replaceStr),
    })),
  };
}

export function rebuildOptimizedPlainText(r: OptimizedResumeData): string {
  const lines: string[] = [];
  if (r.name) lines.push(r.name.toUpperCase());
  if (r.headline) lines.push(r.headline);
  const contact = [r.contact.email, r.contact.phone, r.contact.location, ...(r.contact.links || [])].filter(Boolean);
  if (contact.length) lines.push(contact.join(' | '));

  if (r.summary) {
    lines.push('', 'PROFESSIONAL SUMMARY', r.summary);
  }
  if (r.skills?.length) {
    lines.push('', 'SKILLS');
    r.skills.forEach((s) => lines.push(`${s.category ? `${s.category}: ` : ''}${s.items.join(', ')}`));
  }
  if (r.experience?.length) {
    lines.push('', 'PROFESSIONAL EXPERIENCE');
    r.experience.forEach((e, idx) => {
      if (idx) lines.push('');
      lines.push([e.role, e.company].filter(Boolean).join(' | '));
      const meta = [e.location, e.dates].filter(Boolean).join(' | ');
      if (meta) lines.push(meta);
      e.bullets.forEach((b) => lines.push(`- ${b}`));
    });
  }
  if (r.projects?.length) {
    lines.push('', 'PROJECTS');
    r.projects.forEach((p, idx) => {
      if (idx) lines.push('');
      lines.push(p.technologies?.length ? `${p.name} | ${p.technologies.join(', ')}` : p.name);
      p.bullets.forEach((b) => lines.push(`- ${b}`));
    });
  }
  if (r.education?.length) {
    lines.push('', 'EDUCATION');
    r.education.forEach((e) => {
      lines.push([e.degree, e.institution].filter(Boolean).join(' | '));
      const meta = [e.dates, e.details].filter(Boolean).join(' | ');
      if (meta) lines.push(meta);
    });
  }
  if (r.certifications?.length) {
    lines.push('', 'CERTIFICATIONS');
    r.certifications.forEach((c) => lines.push(`- ${c}`));
  }

  return lines.join('\n').trim();
}


export interface JobAiAtsEvaluation {
  ats_score: number;
  matched_skills: string[];
  missing_skills: string[];
  match_reason: string;
}

export async function scoreJobsWithGeminiAts(
  resumeText: string,
  jobs: Array<{
    id: string;
    title: string;
    company?: string;
    location?: string;
    skills?: string[];
    description?: string;
  }>
): Promise<{ model: string; matches: Record<string, JobAiAtsEvaluation> }> {
  const candidates = getJobEngineCandidates();
  let lastErr: Error = new Error('AI ATS matching failed.');

  for (const base of candidates) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 90000);
    try {
      const res = await fetch(`${base}/api/jobs/ai-ats-match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resume_text: resumeText, jobs }),
        signal: controller.signal,
      });
      clearTimeout(tid);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new ApiError(data?.error || 'AI ATS matching failed.', res.status, data?.code);
      }
      setCachedWorkingEngineUrl(base);
      return {
        model: data.model || 'gemini',
        matches: data.matches || {},
      };
    } catch (err: any) {
      clearTimeout(tid);
      lastErr = err;
      if (err instanceof ApiError && err.statusCode && err.statusCode < 500) {
        throw err;
      }
    }
  }
  throw lastErr;
}

export async function exportMatchedJobsExcel(
  jobs: Array<Record<string, any>>,
  candidateName: string = '',
  resumeSummary: string = ''
): Promise<void> {
  const candidates = getJobEngineCandidates();
  let lastErr: Error = new Error('Excel export failed.');

  for (const base of candidates) {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch(`${base}/api/jobs/export/excel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobs,
          candidate_name: candidateName,
          resume_summary: resumeSummary,
        }),
        signal: controller.signal,
      });
      clearTimeout(tid);
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || 'Could not export Excel sheet.');
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('spreadsheetml') && !contentType.includes('octet-stream')) {
        throw new Error('Backend returned non-Excel response.');
      }

      const blob = await res.blob();
      const disposition = res.headers.get('content-disposition') || '';
      const match = disposition.match(/filename="([^"]+)"/i);
      const fileName = match ? match[1] : 'QuickJob_Matched_Jobs_ATS.xlsx';

      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      return;
    } catch (err: any) {
      clearTimeout(tid);
      lastErr = err;
    }
  }
  throw lastErr;
}


export interface SavedUserProfile {
  id: number;
  user_id: number;
  file_name: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  primary_domain: string;
  target_roles: string[];
  top_skills: string[];
  skills: string[];
  total_experience_years: number;
  experience_text: string;
  education: string[];
  summary: string;
  raw_resume_text: string;
  parser_used?: string;
  is_active: boolean;
  created_at?: string;
}

export async function fetchSavedProfiles(
  token: string
): Promise<{ profiles: SavedUserProfile[]; activeProfile: SavedUserProfile | null }> {
  const candidates = getJobEngineCandidates();
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/api/profiles`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) continue;
      const data = await res.json();
      setCachedWorkingEngineUrl(base);
      return {
        profiles: data.profiles || [],
        activeProfile: data.activeProfile || null,
      };
    } catch {
      // try next candidate
    }
  }
  return { profiles: [], activeProfile: null };
}

export async function uploadAndSaveProfile(
  file: File,
  token: string
): Promise<{ profile: SavedUserProfile; parser: string }> {
  const candidates = getJobEngineCandidates();
  let lastErr: Error = new Error('Profile upload failed.');
  for (const base of candidates) {
    try {
      const form = new FormData();
      form.append('file', file);
      const res = await fetch(`${base}/api/profiles/upload`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.profile) {
        throw new Error(data.detail || data.error || 'Could not parse and save profile.');
      }
      setCachedWorkingEngineUrl(base);
      return { profile: data.profile, parser: data.parser || 'Gemini AI Parser' };
    } catch (err: any) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function activateSavedProfile(
  profileId: number,
  token: string
): Promise<SavedUserProfile> {
  const candidates = getJobEngineCandidates();
  let lastErr: Error = new Error('Could not activate profile.');
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/api/profiles/${profileId}/activate`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Could not activate profile.');
      }
      return data.profile;
    } catch (err: any) {
      lastErr = err;
    }
  }
  throw lastErr;
}

export async function deleteSavedProfile(
  profileId: number,
  token: string
): Promise<{ activeProfile: SavedUserProfile | null; profiles: SavedUserProfile[] }> {
  const candidates = getJobEngineCandidates();
  let lastErr: Error = new Error('Could not delete profile.');
  for (const base of candidates) {
    try {
      const res = await fetch(`${base}/api/profiles/${profileId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.detail || 'Could not delete profile.');
      }
      return {
        activeProfile: data.activeProfile || null,
        profiles: data.profiles || [],
      };
    } catch (err: any) {
      lastErr = err;
    }
  }
  throw lastErr;
}
