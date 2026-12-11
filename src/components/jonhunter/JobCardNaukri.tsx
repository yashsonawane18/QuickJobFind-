import React from 'react';
import {
  Bookmark,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import { DiscoveredJobItem } from '../../lib/quickjobDiscoveryApi';
import { CompanyLogo } from './CompanyLogo';
import { CopyAutoScriptButton } from '../common/CopyAutoScriptButton';

export interface JobCardNaukriProps {
  job: DiscoveredJobItem;
  isSaved?: boolean;
  hasResume?: boolean;
  onToggleStar?: (job: DiscoveredJobItem) => void;
  onViewDetails?: (job: DiscoveredJobItem) => void;
  onApplyNow?: (job: DiscoveredJobItem) => void;
  onOptimizeForJob?: (job: DiscoveredJobItem) => void;
  onToggleStatus?: (job: DiscoveredJobItem) => void;
  onSaveRemark?: (job: DiscoveredJobItem, remark: string) => void;
}

export const JobCardNaukri: React.FC<JobCardNaukriProps> = ({
  job,
  isSaved = false,
  hasResume = false,
  onToggleStar,
  onViewDetails,
  onApplyNow,
  onOptimizeForJob,
}) => {
  const displaySalary = React.useMemo(() => {
    if (!job?.salary || job.salary === '0') return '';
    if (typeof job.salary === 'string' && job.salary.toLowerCase() === 'not disclosed') {
      return '';
    }
    return String(job.salary);
  }, [job?.salary]);

  const displayExperience = React.useMemo(() => {
    if (!job?.experience_required) return '2-5 yrs';
    if (typeof job.experience_required === 'string' && job.experience_required.toLowerCase().includes('any')) {
      return '2-5 yrs';
    }
    return String(job.experience_required);
  }, [job?.experience_required]);

  const displayFreshness = React.useMemo(() => {
    if (job?.posted_time) {
      const clean = job.posted_time.replace(/^\?\s*/, '').replace(/^[^\w\s<]+/, '').trim();
      if (clean) return clean;
    }
    if (job?.discovered_at) {
      try {
        const d = new Date(job.discovered_at);
        const now = new Date();
        const diffHours = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
        if (diffHours < 24) return 'Today';
        if (diffHours < 48) return 'Yesterday';
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays <= 7) return `${diffDays}d ago`;
      } catch {}
    }
    return 'Active';
  }, [job?.posted_time, job?.discovered_at]);

  const allSkills = React.useMemo(() => {
    const list: string[] = [];
    if (Array.isArray(job?.matched_skills)) list.push(...job.matched_skills);
    if (Array.isArray(job?.key_skills)) {
      job.key_skills.forEach((s) => {
        if (!list.includes(s)) list.push(s);
      });
    }
    return list;
  }, [job?.matched_skills, job?.key_skills]);

  const visibleSkills = allSkills.slice(0, 4);

  const isCareerPage =
    (typeof job?.source_type === 'string' && job.source_type.toLowerCase().includes('career')) ||
    (typeof job?.apply_type === 'string' && job.apply_type.toLowerCase().includes('career'));

  const atsScore = job?.ats_score || job?.match_score || 0;

  return (
    <article className="group bg-[#111114] hover:bg-[#141418] rounded-xl border border-white/[0.07] hover:border-white/[0.16] p-4 sm:p-5 transition-colors text-white">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Left: Logo, Title, Company · Location, Skills & Meta */}
        <div className="flex items-start gap-3.5 min-w-0 flex-1">
          <CompanyLogo
            company={job?.company || ''}
            applicationUrl={job?.application_url}
            className="w-10 h-10 shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-1.5">
            <h3
              onClick={() => onViewDetails?.(job)}
              className="text-[15px] font-semibold text-white hover:text-[#A78BFA] transition-colors cursor-pointer line-clamp-1"
              title={job?.job_title}
            >
              {job?.job_title}
            </h3>

            <div className="flex items-center gap-1.5 text-xs text-zinc-400 flex-wrap">
              <span className="text-zinc-200 font-medium">{job?.company}</span>
              <span>·</span>
              <span className="truncate max-w-[200px]">{job?.location || 'India'}</span>
              <span>·</span>
              <span className="text-zinc-400">{isCareerPage ? 'Career portal' : 'LinkedIn'}</span>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap pt-1">
              {visibleSkills.map((skill, idx) => {
                const isMatched = Array.isArray(job?.matched_skills) && job.matched_skills.includes(skill);
                return (
                  <span
                    key={idx}
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] border ${
                      isMatched
                        ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30 font-medium'
                        : 'bg-white/[0.04] text-zinc-300 border-white/[0.06]'
                    }`}
                  >
                    {skill}
                  </span>
                );
              })}
              <span className="text-[11px] text-zinc-500 pl-1">
                {displayExperience} · {displayFreshness}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Salary / ATS, Bookmark, and Actions */}
        <div className="flex flex-wrap sm:flex-col items-center sm:items-end justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-2.5 flex-wrap">
            {hasResume && atsScore > 0 && (
              <span
                className={`px-2 py-0.5 rounded-md text-[11px] font-mono font-semibold border tabular-nums ${
                  atsScore >= 80
                    ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/35'
                    : atsScore >= 65
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-white/[0.04] text-zinc-300 border-white/[0.08]'
                }`}
              >
                {atsScore}% ATS
              </span>
            )}
            {displaySalary && (
              <span className="text-xs font-mono font-semibold text-zinc-200 tabular-nums whitespace-nowrap">
                {displaySalary}
              </span>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleStar?.(job);
              }}
              className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                isSaved ? 'text-[#A78BFA]' : 'text-zinc-500 hover:text-white'
              }`}
              title={isSaved ? 'Saved' : 'Save role'}
              aria-label={isSaved ? 'Saved' : 'Save role'}
            >
              <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#A78BFA] text-[#A78BFA]' : ''}`} />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <CopyAutoScriptButton job={job} variant="card" />
            {onOptimizeForJob && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onOptimizeForJob(job);
                }}
                title="Optimize resume for this job"
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] hover:bg-[#8B5CF6]/20 border border-white/[0.08] hover:border-[#8B5CF6]/40 text-zinc-300 hover:text-white text-xs font-medium transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3 text-[#A78BFA]" />
                <span>Tailor</span>
              </button>
            )}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onApplyNow?.(job);
              }}
              className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-[#8B5CF6] border border-white/[0.1] hover:border-[#8B5CF6] text-white text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              <span>Apply</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};

export default JobCardNaukri;
