import React, { useState } from 'react';
import {
  MapPin,
  Briefcase,
  IndianRupee,
  Bookmark,
  CheckCircle2,
  Clock,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Mail,
  Linkedin,
  Target,
  ArrowUpRight,
  ExternalLink,
} from 'lucide-react';
import { DiscoveredJobItem } from '../../lib/quickjobDiscoveryApi';
import { CompanyLogo } from './CompanyLogo';
import { getActiveTheme } from '../../config/themeConfig';
import discoveryFiltersConfig from '../../config/discoveryFilters.json';
import { CopyAutoScriptButton } from '../common/CopyAutoScriptButton';

export interface JobCardNaukriProps {
  job: DiscoveredJobItem;
  isSaved?: boolean;
  hasResume?: boolean;
  onToggleStar?: (job: DiscoveredJobItem) => void;
  onViewDetails?: (job: DiscoveredJobItem) => void;
  onApplyNow?: (job: DiscoveredJobItem) => void;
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
}) => {
  const [showConnections, setShowConnections] = useState<boolean>(false);

  const displaySalary = React.useMemo(() => {
    if (!job?.salary || job.salary === '0') return 'Salary Not Disclosed';
    if (typeof job.salary === 'string' && job.salary.toLowerCase() === 'not disclosed') {
      return 'Salary Not Disclosed';
    }
    return String(job.salary);
  }, [job?.salary]);

  const displayExperience = React.useMemo(() => {
    if (!job?.experience_required) return '2-5 Yrs Exp';
    if (typeof job.experience_required === 'string' && job.experience_required.toLowerCase().includes('any')) {
      return '2-5 Yrs Exp';
    }
    return String(job.experience_required);
  }, [job?.experience_required]);

  const displayFreshness = React.useMemo(() => {
    if (job?.posted_time) {
      const clean = job.posted_time.replace(/^\?\s*/, '').replace(/^[^\w\s<]+/, '').trim();
      if (clean) {
        return clean.toLowerCase().startsWith('posted') ? clean : `Posted ${clean}`;
      }
    }
    if (job?.discovered_at) {
      try {
        const d = new Date(job.discovered_at);
        const now = new Date();
        const diffHours = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
        if (diffHours < 24) return 'Posted Today';
        if (diffHours < 48) return 'Posted Yesterday';
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays <= 7) return `Posted ${diffDays}d ago`;
      } catch {}
    }
    return 'Verified Active Today';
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

  const visibleSkills = allSkills.slice(0, 5);
  const extraSkillsCount = Math.max(0, allSkills.length - 5);

  const isCareerPage =
    (typeof job?.source_type === 'string' && job.source_type.toLowerCase().includes('career')) ||
    (typeof job?.apply_type === 'string' && job.apply_type.toLowerCase().includes('career'));

  const atsScore = job?.ats_score || job?.match_score || 0;
  const theme = getActiveTheme();

  return (
    <article className={`group ${theme.cardClass} ${theme.cardHoverClass} rounded-2xl border ${theme.cardBorderClass} p-5 sm:p-6 transition-all duration-200 text-white`}>
      {/* Top Row: Official Logo, Title, ATS Score & Bookmark */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0 flex-1">
          <CompanyLogo
            company={job?.company || ''}
            applicationUrl={job?.application_url}
            className="w-12 h-12"
          />

          <div className="min-w-0 flex-1">
            <h3
              onClick={() => onViewDetails?.(job)}
              className="text-base sm:text-lg font-bold text-white hover:text-[#A78BFA] transition-colors cursor-pointer line-clamp-1 flex items-center gap-1.5"
              title={job?.job_title}
            >
              <span>{job?.job_title}</span>
              <ArrowUpRight className="w-4 h-4 opacity-70 group-hover:opacity-100 text-[#A78BFA] shrink-0" />
            </h3>

            <div className="flex items-center gap-2.5 mt-1 flex-wrap">
              <span className="text-sm font-semibold text-zinc-200">{job?.company}</span>

              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  isCareerPage
                    ? 'bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/35'
                    : 'bg-white/5 text-zinc-200 border-white/15'
                }`}
              >
                {isCareerPage ? 'Direct Career Portal' : 'LinkedIn Post'}
              </span>

              <span className="text-[11px] text-zinc-400 font-medium">
                Verified Opening
              </span>
            </div>
          </div>
        </div>

        {/* Right: ATS Score & Bookmark */}
        <div className="flex items-center gap-2.5 shrink-0">
          {hasResume && atsScore > 0 && (
            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                atsScore >= 80
                  ? 'bg-[#8B5CF6]/20 text-[#C4B5FD] border-[#8B5CF6]/45 shadow-[0_0_12px_rgba(139,92,246,0.25)]'
                  : atsScore >= 65
                  ? 'bg-purple-500/10 text-purple-200 border-purple-500/30'
                  : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300`
              }`}
              title={`Live Resume ATS Match: ${atsScore}%`}
            >
              <Target className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>{atsScore}% ATS Match</span>
            </div>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar?.(job);
            }}
            className={`p-2 rounded-xl border transition-all duration-200 cursor-pointer ${
              isSaved
                ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/60 text-[#C4B5FD] shadow-[0_0_12px_rgba(139,92,246,0.3)]'
                : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-400 hover:text-white hover:border-[#8B5CF6]/45`
            }`}
            title={isSaved ? 'Saved in collection (click to remove)' : 'Save opportunity'}
            aria-label={isSaved ? 'Saved in collection' : 'Save opportunity'}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-[#8B5CF6] text-[#A78BFA]' : ''}`} />
          </button>
        </div>
      </div>

      {/* Specifications Row */}
      <div className={`grid grid-cols-1 sm:grid-cols-3 gap-2 mt-4 pt-3 border-t ${theme.cardBorderClass} text-xs`}>
        <div className={`flex items-center gap-2 ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} rounded-xl px-3 py-2 text-zinc-200`}>
          <Briefcase className="w-4 h-4 text-[#A78BFA] shrink-0" />
          <span className="font-medium truncate">{displayExperience}</span>
        </div>

        <div className="flex items-center gap-2 bg-[#8B5CF6]/12 border border-[#8B5CF6]/30 rounded-xl px-3 py-2 text-[#DDD6FE]">
          <IndianRupee className="w-4 h-4 text-[#A78BFA] shrink-0" />
          <span className="font-bold truncate">{displaySalary}</span>
        </div>

        <div className={`flex items-center gap-2 ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} rounded-xl px-3 py-2 text-zinc-200`}>
          <MapPin className="w-4 h-4 text-[#A78BFA] shrink-0" />
          <span className="font-medium truncate" title={job?.location || 'Pan-India'}>
            {job?.location || 'Pan-India'}
          </span>
        </div>
      </div>

      {/* Snippet Preview */}
      {job?.job_description && (
        <p className="mt-3 text-xs sm:text-sm text-zinc-300 line-clamp-2 leading-relaxed">
          {job.job_description.replace(/^(Job Description|Role Overview):?\s*/i, '')}
        </p>
      )}

      {/* Skills Badges */}
      {visibleSkills.length > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap mt-3.5">
          {visibleSkills.map((skill, idx) => {
            const isMatched = Array.isArray(job?.matched_skills) && job.matched_skills.includes(skill);
            return (
              <span
                key={idx}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs border ${
                  isMatched
                    ? 'bg-[#8B5CF6]/15 text-[#DDD6FE] border-[#8B5CF6]/40 font-semibold'
                    : `${theme.innerBoxClass} text-zinc-300 border ${theme.innerBoxBorderClass} font-medium`
                }`}
              >
                {isMatched && <CheckCircle2 className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />}
                <span>{skill}</span>
              </span>
            );
          })}
          {extraSkillsCount > 0 && (
            <span className="text-xs text-zinc-400 font-semibold px-1.5 py-1">
              +{extraSkillsCount} more
            </span>
          )}
        </div>
      )}

      {/* Recruiter Connections Preview */}
      {discoveryFiltersConfig?.showLeadershipContacts && Array.isArray(job?.connections) && job.connections.length > 0 && (
        <div className={`mt-3 pt-3 border-t ${theme.cardBorderClass}`}>
          <button
            type="button"
            onClick={() => setShowConnections(!showConnections)}
            className="flex items-center gap-1.5 text-xs font-semibold text-[#A78BFA] hover:underline cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {job.connections.length} Direct Hiring Leadership {job.connections.length === 1 ? 'Contact' : 'Contacts'} Identified
            </span>
            {showConnections ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {showConnections && (
            <div className={`mt-2.5 space-y-2 ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} rounded-xl p-3`}>
              {job.connections.map((c, i) => (
                <div
                  key={i}
                  className={`flex items-center justify-between gap-2 text-xs text-zinc-200 pb-2 border-b ${theme.innerBoxBorderClass} last:border-0 last:pb-0`}
                >
                  <div className="min-w-0">
                    <span className="font-bold text-white block truncate">{c.name}</span>
                    <span className="text-[11px] text-zinc-400 block truncate">{c.title}</span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    {c.email && (
                      <a
                        href={`mailto:${c.email}`}
                        className={`px-2 py-1 rounded-lg ${theme.innerBoxClass} text-zinc-200 border ${theme.innerBoxBorderClass} hover:border-[#8B5CF6]/40 flex items-center gap-1 text-[11px]`}
                        title={`Email: ${c.email}`}
                      >
                        <Mail className="w-3 h-3 text-[#A78BFA]" />
                        <span>Email</span>
                      </a>
                    )}
                    {c.emailOrLinkedIn && (
                      <a
                        href={c.emailOrLinkedIn}
                        target="_blank"
                        rel="noreferrer"
                        className={`px-2 py-1 rounded-lg ${theme.innerBoxClass} text-zinc-200 border ${theme.innerBoxBorderClass} hover:border-[#8B5CF6]/40 flex items-center gap-1 text-[11px]`}
                        title="LinkedIn Profile"
                      >
                        <Linkedin className="w-3 h-3 text-[#A78BFA]" />
                        <span>Profile</span>
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Footer Row */}
      <div className={`flex items-center justify-between gap-3 mt-4 pt-3.5 border-t ${theme.cardBorderClass} flex-wrap sm:flex-nowrap`}>
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-medium">
          <Clock className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span>{displayFreshness}</span>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap sm:flex-nowrap">
          <CopyAutoScriptButton job={job} variant="card" />

          <button
            type="button"
            onClick={() => onViewDetails?.(job)}
            className={`px-4 py-2.5 rounded-xl ${theme.innerBoxClass} hover:bg-[#27272A] text-zinc-200 hover:text-white border ${theme.innerBoxBorderClass} hover:border-[#8B5CF6]/50 text-xs font-semibold transition-all duration-200 cursor-pointer`}
          >
            View Spec
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onApplyNow?.(job);
            }}
            className="btn-quickjob-primary flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <span className="font-bold text-white">Apply Now</span>
            <ExternalLink className="w-3.5 h-3.5 text-white stroke-[2.5]" />
          </button>
        </div>
      </div>
    </article>
  );
};

export default JobCardNaukri;
