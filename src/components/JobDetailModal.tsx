import React from 'react';
import {
  X,
  Building2,
  MapPin,
  Briefcase,
  DollarSign,
  Clock3,
  ExternalLink,
  CheckCircle2,
  Share2,
  Sparkles,
  Users,
  AlertTriangle,
  Target,
  Zap,
} from 'lucide-react';
import { toast } from 'sonner';
import { CopyAutoScriptButton } from './common/CopyAutoScriptButton';
import { CandidateParsedProfile } from '../lib/applicationApi';

export interface JobDetailData {
  id: string;
  title: string;
  company: string;
  location?: string;
  jobType?: string;
  salary?: string;
  experience?: string;
  description?: string;
  skills?: string[];
  applicationUrl?: string;
  matchScore?: number;
  ats_score?: number;
  matched_skills?: string[];
  missing_skills?: string[];
  experience_fit_text?: string;
  connections?: {
    name: string;
    title: string;
    linkedin_url: string;
    email?: string;
  }[];
  discoveredAt?: string;
  posted_time?: string;
}

interface JobDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  job: JobDetailData | null;
  candidateProfile?: CandidateParsedProfile | null;
  onApply: (job: JobDetailData) => void;
  onUploadResumeClick?: () => void;
  onOptimizeResume?: (job: JobDetailData) => void;
}

export const JobDetailModal: React.FC<JobDetailModalProps> = ({
  isOpen,
  onClose,
  job,
  candidateProfile,
  onApply,
  onUploadResumeClick,
  onOptimizeResume,
}) => {
  if (!isOpen || !job) return null;

  const handleShare = () => {
    if (navigator.share) {
      navigator.share({
        title: `${job.title} at ${job.company}`,
        url: window.location.href,
      }).catch(() => {});
    } else {
      navigator.clipboard.writeText(window.location.href);
      toast.success('Job link copied to clipboard!');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-[#111] border border-zinc-800 rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-6 border-b border-zinc-800 bg-zinc-900/50 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[#A78BFA]">
                  Verified Tech Job
                </span>
                {job.posted_time && (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center gap-1">
                    <Clock3 className="w-3.5 h-3.5 text-amber-400" />
                    <span>{job.posted_time}</span>
                  </span>
                )}
                {candidateProfile && job.ats_score ? (
                  <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold border inline-flex items-center gap-1 ${
                    job.ats_score >= 85
                      ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/35 text-[#A78BFA]'
                      : job.ats_score >= 70
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-zinc-800 border-zinc-700 text-zinc-300'
                  }`}>
                    <Target className="w-3 h-3 shrink-0" />
                    ATS Score: {job.ats_score}%
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-zinc-800 border border-zinc-700 text-zinc-300 inline-flex items-center gap-1">
                    <Zap className="w-3 h-3 text-[#C6F432] shrink-0" />
                    Verified Active Requisition
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-black text-white">{job.title}</h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-zinc-300">
                <span className="flex items-center gap-1 font-bold text-white">
                  <Building2 className="w-3.5 h-3.5 text-zinc-400" />
                  {job.company}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-zinc-400" />
                  {job.location || 'All India'}
                </span>
                {job.experience && (
                  <span className="flex items-center gap-1">
                    <Briefcase className="w-3.5 h-3.5 text-zinc-400" />
                    {job.experience} Exp
                  </span>
                )}
                {job.salary && (
                  <span className="flex items-center gap-1 text-[#A78BFA] font-semibold">
                    <DollarSign className="w-3.5 h-3.5" />
                    {job.salary}
                  </span>
                )}
                {job.posted_time && (
                  <span className="flex items-center gap-1 text-amber-300 font-medium">
                    <Clock3 className="w-3.5 h-3.5 text-amber-400" />
                    {job.posted_time}
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-zinc-800 hover:bg-zinc-700 text-zinc-400 hover:text-white flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 text-sm">
          {/* ATS Analysis Section */}
          {candidateProfile && job.ats_score ? (
            <div className="p-4 rounded-2xl bg-zinc-900/90 border border-[#8B5CF6]/30 space-y-3 shadow-lg shadow-[#8B5CF6]/5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCheck className="w-5 h-5 text-[#A78BFA]" />
                  <span className="text-sm font-bold text-white">Real-Time ATS Resume Evaluation</span>
                </div>
                <span className="px-3 py-1 rounded-full bg-[#8B5CF6]/20 text-[#A78BFA] font-black text-sm">
                  {job.ats_score}% Match
                </span>
              </div>
              {job.experience_fit_text && (
                <p className="text-xs text-zinc-300 font-medium">{job.experience_fit_text}</p>
              )}
              {Array.isArray(job.matched_skills) && job.matched_skills.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-bold text-[#A78BFA] uppercase tracking-wider block">
                    ✓ Matched Skills ({job.matched_skills.length})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {job.matched_skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded text-[10px] font-medium bg-[#8B5CF6]/15 text-purple-200 border border-[#8B5CF6]/25">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {Array.isArray(job.missing_skills) && job.missing_skills.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-amber-400 inline-flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    Missing Keywords / Skills Gap ({job.missing_skills.length})
                  </span>
                  <div className="flex flex-wrap gap-1">
                    {job.missing_skills.map((s) => (
                      <span key={s} className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-500/10 text-amber-300 border border-amber-500/20">
                        + {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {onOptimizeResume && (
                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between gap-3">
                  <span className="text-[11px] text-zinc-400">
                    Tailor your bullets &amp; keywords truthfully for this requisition.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOptimizeResume(job);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-[#C4B5FD] hover:text-white border border-[#8B5CF6]/35 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0 transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Optimize Resume</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-[#A78BFA]" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-white">Want to see your live ATS Match Score?</h4>
                  <p className="text-[11px] text-zinc-400">Upload your resume to check keyword gaps and optimize for this opening.</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {onOptimizeResume && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOptimizeResume(job);
                    }}
                    className="px-3.5 py-2 rounded-xl bg-[#18181D] hover:bg-[#22222A] text-[#C4B5FD] hover:text-white border border-[#8B5CF6]/35 text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>Tailor Resume</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onApply(job)}
                  className="btn-quickjob-primary px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-black shrink-0 transition-all hover:scale-105 cursor-pointer"
                >
                  Scan Resume
                </button>
              </div>
            </div>
          )}

          {/* Key Skills */}
          {Array.isArray(job.skills) && job.skills.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                Required Technical Stack & Skills
              </h3>
              <div className="flex flex-wrap gap-1.5">
                {job.skills.map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1.5 rounded-xl bg-zinc-800 border border-zinc-700 text-xs font-bold text-zinc-100"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Job Description */}
          <div className="space-y-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300">
              Full Job Description
            </h3>
            <div className="p-4 rounded-2xl bg-zinc-900 border border-zinc-700 text-zinc-200 leading-relaxed whitespace-pre-line text-xs sm:text-sm font-sans">
              {job.description ||
                `${job.title} at ${job.company}. Please review required technical skills and submit your resume directly.`}
            </div>
          </div>

          {/* Hiring Team / Connections */}
          {Array.isArray(job.connections) && job.connections.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-300 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Verified Talent Acquisition / Hiring Team</span>
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {job.connections.map((c, i) => (
                  <div
                    key={i}
                    className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 flex items-center justify-between"
                  >
                    <div>
                      <p className="text-xs font-bold text-white">{c.name}</p>
                      <p className="text-[11px] text-zinc-400">{c.title}</p>
                    </div>
                    {c.linkedin_url && (
                      <a
                        href={c.linkedin_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 transition-colors shadow-sm"
                      >
                        <span>LinkedIn</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer / Action Bar */}
        <div className="p-4 sm:p-5 border-t border-zinc-800 bg-zinc-900/95 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={handleShare}
              className="p-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-600 hover:border-zinc-400 text-white transition-colors shrink-0 cursor-pointer"
              title="Share Job Link"
              aria-label="Share job link"
            >
              <Share2 className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-[11px] text-zinc-300 min-w-0">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#8B5CF6] shrink-0" />
              <span className="truncate">Verified Direct Requisition</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 flex-wrap sm:flex-nowrap justify-end">
            <CopyAutoScriptButton job={job} variant="modal" />
            <button
              type="button"
              onClick={() => onApply(job)}
              className="px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Apply Direct</span>
              <ExternalLink className="w-4 h-4 text-white shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
