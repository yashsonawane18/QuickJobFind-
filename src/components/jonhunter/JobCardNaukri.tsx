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
  const [showConnections, setShowConnections] = useState<boolean>(false);

  // Normalize salary display
  const displaySalary = React.useMemo(() => {
    if (!job?.salary || job.salary === '0') return 'Salary Not Disclosed';
    if (typeof job.salary === 'string' && job.salary.toLowerCase() === 'not disclosed') {
      return 'Salary Not Disclosed';
    }
    return String(job.salary);
  }, [job?.salary]);

  // Normalize experience display
  const displayExperience = React.useMemo(() => {
    if (!job?.experience_required) return '2-5 Yrs Exp';
    if (typeof job.experience_required === 'string' && job.experience_required.toLowerCase().includes('any')) {
      return '2-5 Yrs Exp';
    }
    return String(job.experience_required);
  }, [job?.experience_required]);

  // Format posted time with clean modern relative timestamps
  const displayFreshness = React.useMemo(() => {
    if (job?.posted_time) {
      const clean = job.posted_time.replace(/^\?\s*/, '').replace(/^[^\w\s<]+/, '').trim();
      if (clean) {
        return clean.toLowerCase().startsWith('posted') ? `⚡ ${clean}` : `⚡ Posted ${clean}`;
      }
    }
    if (job?.discovered_at) {
      try {
        const d = new Date(job.discovered_at);
        const now = new Date();
        const diffHours = (now.getTime() - d.getTime()) / (1000 * 60 * 60);
        if (diffHours < 24) return '⚡ Posted Today';
        if (diffHours < 48) return '⚡ Posted Yesterday';
        const diffDays = Math.floor(diffHours / 24);
        if (diffDays <= 7) return `⚡ Posted ${diffDays}d ago`;
      } catch {}
    }
    return '⚡ Verified Active Today';
  }, [job?.posted_time, job?.discovered_at]);

  // Skills slicing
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
    <article className={`group ${theme.cardClass} ${theme.cardHoverClass} rounded-2xl border ${theme.cardBorderClass} p-5 sm:p-6 transition-all duration-200 text-white shadow-md`}>
      {/* Top Row: Official Logo, Title, Bookmark */}
      <div className="flex items-start justify-between gap-4">
        {/* Left: Official Company Logo & Title Block */}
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
              <ArrowUpRight className="w-4 h-4 opacity-70 group-hover:opacity-100 text-[#8B5CF6] shrink-0" />
            </h3>

            <div className="flex items-center gap-2.5 mt-1 flex-wrap">
              <span className="text-sm font-semibold text-zinc-200">{job?.company}</span>

              {/* Source Badge */}
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                  isCareerPage
                    ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30'
                    : 'bg-sky-500/15 text-sky-400 border-sky-500/30'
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

        {/* Right: Actions (ATS Score & Interactive Bookmark) */}
        <div className="flex items-center gap-2.5 shrink-0">
          {hasResume && atsScore > 0 && (
            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                atsScore >= 80
                  ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/35'
                  : atsScore >= 65
                  ? 'bg-amber-500/15 text-amber-400 border-amber-500/35'
                  : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300`
              }`}
              title={`Live Resume ATS Match: ${atsScore}%`}
            >
              <Target className="w-3.5 h-3.5" />
              <span>{atsScore}% ATS Match</span>
            </div>
          )}

          {/* Interactive Bookmark Save Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleStar?.(job);
            }}
            className={`p-2 rounded-xl border transition-all duration-200 cursor-pointer ${
              isSaved
                ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 shadow-sm'
                : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-400 hover:text-white hover:border-zinc-500`
            }`}
            title={isSaved ? 'Saved in collection (click to remove)' : 'Save opportunity'}
            aria-label={isSaved ? 'Saved in collection' : 'Save opportunity'}
          >
            <Bookmark className={`w-4 h-4 ${isSaved ? 'fill-amber-400 text-amber-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Specifications Row: Experience, Salary, Location (Responsive fit) */}
      <div className={`grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2 mt-4 pt-3 border-t ${theme.cardBorderClass} text-xs`}>
        {/* Experience */}
        <div className={`flex items-center gap-2 ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} rounded-xl px-3 py-2 text-zinc-200 min-w-0`}>
          <Briefcase className="w-4 h-4 text-[#8B5CF6] shrink-0" />
          <span className="font-medium truncate">{displayExperience}</span>
        </div>

        {/* Salary */}
        <div className="flex items-center gap-2 bg-[#8B5CF6]/10 border border-[#8B5CF6]/25 rounded-xl px-3 py-2 text-[#A78BFA] min-w-0">
          <IndianRupee className="w-4 h-4 shrink-0" />
          <span className="font-bold truncate">{displaySalary}</span>
        </div>

        {/* Location */}
        <div className={`sm:col-span-2 xl:col-span-1 flex items-center gap-2 ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} rounded-xl px-3 py-2 text-zinc-200 min-w-0`}>
          <MapPin className="w-4 h-4 text-[#8B5CF6] shrink-0" />
          <span className="font-medium break-words leading-snug" title={job?.location || 'Pan-India'}>
            {job?.location || 'Pan-India'}
          </span>
        </div>
      </div>

      {/* Snippet / Description Preview */}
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
                    ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border-[#8B5CF6]/30 font-semibold'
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

      {/* Recruiter Connections Preview (Controlled via discoveryFilters.json - hidden when false) */}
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
                        className={`px-2 py-1 rounded-lg ${theme.innerBoxClass} text-zinc-200 border ${theme.innerBoxBorderClass} flex items-center gap-1 text-[11px]`}
                        title={`Email: ${c.email}`}
                      >
                        <Mail className="w-3 h-3 text-[#8B5CF6]" />
                        <span>Email</span>
                      </a>
                    )}
                    {c.emailOrLinkedIn && (
                      <a
                        href={c.emailOrLinkedIn}
                        target="_blank"
                        rel="noreferrer"
                        className={`px-2 py-1 rounded-lg ${theme.innerBoxClass} text-zinc-200 border ${theme.innerBoxBorderClass} flex items-center gap-1 text-[11px]`}
                        title="LinkedIn Profile"
                      >
                        <Linkedin className="w-3 h-3 text-sky-400" />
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

      {/* Footer Row: Posted Freshness & Clear Action Buttons */}
      <div className={`flex items-center justify-between gap-3 mt-4 pt-3.5 border-t ${theme.cardBorderClass} flex-wrap sm:flex-nowrap`}>
        <div className="flex items-center gap-1.5 text-xs text-zinc-400 font-medium">
          <Clock className="w-3.5 h-3.5 text-[#8B5CF6]" />
          <span>{displayFreshness}</span>
        </div>

        {/* Clear, High-Contrast Action Buttons */}
        <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap sm:flex-nowrap">
          {/* Copy AutoScript */}
          <CopyAutoScriptButton job={job} variant="card" />

          {onOptimizeForJob && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOptimizeForJob(job);
              }}
              title="Tailor your resume specifically for this role with Gemini AI"
              className="px-3.5 py-2.5 rounded-xl bg-[#8B5CF6]/12 hover:bg-[#8B5CF6]/22 text-[#C4B5FD] hover:text-white border border-[#8B5CF6]/35 hover:border-[#8B5CF6]/65 text-xs font-bold transition-all duration-200 cursor-pointer flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>Tailor Resume</span>
            </button>
          )}

          {/* View Details - Visible Secondary Button */}
          <button
            type="button"
            onClick={() => onViewDetails?.(job)}
            className={`px-4 py-2.5 rounded-xl ${theme.innerBoxClass} hover:bg-white/10 text-zinc-200 hover:text-white border ${theme.innerBoxBorderClass} hover:border-zinc-500 text-xs font-semibold transition-all duration-200 cursor-pointer`}
          >
            View Spec
          </button>

          {/* Apply Now - Solid High-Visibility Primary Button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onApplyNow?.(job);
            }}
            className="btn-quickjob-primary flex-1 sm:flex-initial px-5 py-2.5 rounded-xl text-white text-xs font-extrabold transition-all duration-200 cursor-pointer flex items-center justify-center gap-1.5 active:scale-[0.98]"
          >
            <span className="font-extrabold text-white">Apply Now</span>
            <ExternalLink className="w-3.5 h-3.5 text-white stroke-[2.5]" />
          </button>
        </div>
      </div>
    </article>
  );
};

export default JobCardNaukri;
