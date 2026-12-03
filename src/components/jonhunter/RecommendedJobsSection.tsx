import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  ArrowRight,
  MapPin,
  Briefcase,
  IndianRupee,
  Bookmark,
} from 'lucide-react';
import { DiscoveredJobItem, searchInstantJobs } from '../../lib/quickjobDiscoveryApi';
import { CompanyLogo } from './CompanyLogo';

export interface RecommendedJobsSectionProps {
  onApplyRoleToSearch: (roleKeyword: string, seniority?: 'intermediate' | 'senior' | 'lead' | 'manager') => void;
  onSelectJobForDetail: (job: DiscoveredJobItem) => void;
  savedJobIds: string[];
  onToggleStar: (job: DiscoveredJobItem) => void;
}

const RECOMMENDED_ROLE_TABS = [
  { id: 'fullstack', name: 'Full Stack Engineering', keyword: 'Full Stack Developer', seniority: 'senior' as const, tag: 'React + Python/Node' },
  { id: 'backend', name: 'Cloud & Backend', keyword: 'Python Cloud Architect', seniority: 'lead' as const, tag: 'Microservices / AWS' },
  { id: 'genai', name: 'GenAI & LLM Systems', keyword: 'GenAI & LLM Engineer', seniority: 'senior' as const, tag: 'LangChain / PyTorch' },
  { id: 'data', name: 'Data & Analytics', keyword: 'Data Engineer', seniority: 'senior' as const, tag: 'PySpark / Snowflake' },
  { id: 'devops', name: 'DevOps & SRE', keyword: 'DevOps Engineer', seniority: 'lead' as const, tag: 'Kubernetes / Terraform' },
  { id: 'frontend', name: 'Frontend Architecture', keyword: 'React Frontend Architect', seniority: 'lead' as const, tag: 'Next.js / TypeScript' },
];

export const RecommendedJobsSection: React.FC<RecommendedJobsSectionProps> = ({
  onApplyRoleToSearch,
  onSelectJobForDetail,
  savedJobIds,
  onToggleStar,
}) => {
  const [selectedRoleId, setSelectedRoleId] = useState<string>('fullstack');
  const [roleJobs, setRoleJobs] = useState<DiscoveredJobItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  const activeRoleObj = RECOMMENDED_ROLE_TABS.find((r) => r.id === selectedRoleId) || RECOMMENDED_ROLE_TABS[0];

  useEffect(() => {
    let isCurrent = true;
    const fetchRoleRecommendations = async () => {
      setLoading(true);
      try {
        const res = await searchInstantJobs({
          query: activeRoleObj.keyword,
          location: 'All India (Remote & Nationwide)',
          experience_level: activeRoleObj.seniority,
          limit: 6,
          offset: 0,
        });

        if (isCurrent && res.status === 'SUCCESS') {
          setRoleJobs(res.jobs || []);
        }
      } catch {
        if (isCurrent) setRoleJobs([]);
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    fetchRoleRecommendations();
    return () => {
      isCurrent = false;
    };
  }, [selectedRoleId, activeRoleObj.keyword, activeRoleObj.seniority]);

  return (
    <section className="bg-[#141414] border border-[#262626] rounded-2xl sm:rounded-3xl p-6 sm:p-8 text-white shadow-xl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-7">
        <div>
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B5CF6]/15 text-[#C4B5FD] text-xs font-semibold uppercase tracking-wider mb-2 border border-[#8B5CF6]/35">
            <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>Curated For Experienced Professionals</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
            Jobs We Think You'll Love
          </h2>
          <p className="mt-1 text-sm text-zinc-300 max-w-xl">
            Real openings automatically matched to your domain from direct career portals &amp; verified hiring batches.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onApplyRoleToSearch(activeRoleObj.keyword, activeRoleObj.seniority)}
          className="inline-flex items-center gap-1.5 text-sm font-bold text-[#A78BFA] hover:text-white transition-colors cursor-pointer shrink-0"
        >
          <span>Explore all {activeRoleObj.name} roles</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Role Pills */}
      <div className="flex items-center gap-2 overflow-x-auto pb-3 mb-6 no-scrollbar">
        {RECOMMENDED_ROLE_TABS.map((role) => {
          const isSelected = selectedRoleId === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedRoleId(role.id)}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-2 cursor-pointer border ${
                isSelected
                  ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white border-transparent shadow-[0_0_16px_rgba(139,92,246,0.4)]'
                  : 'bg-[#18181B] hover:bg-[#27272A] text-zinc-200 hover:text-white border-[#27272A] hover:border-[#8B5CF6]/45'
              }`}
            >
              <span>{role.name}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-mono ${
                  isSelected
                    ? 'bg-black/30 text-white font-bold'
                    : 'bg-[#262626] text-zinc-300'
                }`}
              >
                {role.tag}
              </span>
            </button>
          );
        })}
      </div>

      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div
              key={i}
              className="bg-[#0A0A0A] border border-[#262626] rounded-2xl p-5 animate-pulse space-y-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-[#18181B] rounded-xl" />
                <div className="space-y-1.5 flex-1">
                  <div className="h-4 bg-[#18181B] rounded w-3/4" />
                  <div className="h-3 bg-[#18181B] rounded w-1/2" />
                </div>
              </div>
              <div className="h-3 bg-[#18181B] rounded w-full" />
              <div className="h-8 bg-[#18181B] rounded-xl w-full" />
            </div>
          ))}
        </div>
      ) : roleJobs.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {roleJobs.map((job) => {
            const isSaved = savedJobIds.includes(job.id);
            const displaySalary =
              !job?.salary || job.salary === '0' || (typeof job.salary === 'string' && job.salary.toLowerCase() === 'not disclosed')
                ? 'Salary Not Disclosed'
                : String(job.salary);
            const displayExp =
              !job?.experience_required || (typeof job.experience_required === 'string' && job.experience_required.toLowerCase().includes('any'))
                ? '2-5 Yrs Exp'
                : String(job.experience_required);

            return (
              <div
                key={job.id}
                className="bg-[#0A0A0A] hover:bg-[#18181B] border border-[#262626] hover:border-[#8B5CF6]/55 hover:shadow-[0_0_20px_rgba(139,92,246,0.2)] rounded-2xl p-5 transition-all duration-200 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <CompanyLogo
                        company={job?.company || ''}
                        applicationUrl={job?.application_url}
                        className="w-11 h-11"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-xs font-semibold text-zinc-300 block truncate">
                          {job?.company}
                        </span>
                        <h4
                          onClick={() => onSelectJobForDetail(job)}
                          className="text-sm font-bold text-white hover:text-[#A78BFA] transition-colors cursor-pointer line-clamp-1"
                          title={job?.job_title}
                        >
                          {job?.job_title}
                        </h4>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleStar(job)}
                      aria-label="Save job"
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
                        isSaved
                          ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/50 text-[#C4B5FD]'
                          : 'bg-[#141414] hover:bg-[#27272A] border-[#262626] text-zinc-300 hover:text-white'
                      }`}
                    >
                      <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-[#8B5CF6] text-[#A78BFA]' : ''}`} />
                    </button>
                  </div>

                  <div className="space-y-1.5 text-xs text-zinc-200 mb-3 bg-[#141414] border border-[#262626] rounded-xl p-3">
                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>Experience</span>
                      </span>
                      <span className="font-semibold text-zinc-100 truncate">{displayExp}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 flex items-center gap-1.5">
                        <IndianRupee className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>Compensation</span>
                      </span>
                      <span className="font-bold text-[#C4B5FD] truncate">{displaySalary}</span>
                    </div>

                    <div className="flex items-center justify-between">
                      <span className="text-zinc-400 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#A78BFA]" />
                        <span>Location</span>
                      </span>
                      <span className="font-medium text-zinc-200 truncate max-w-[140px]">
                        {job?.location || 'Pan-India'}
                      </span>
                    </div>
                  </div>

                  {Array.isArray(job?.key_skills) && job.key_skills.length > 0 && (
                    <div className="flex items-center gap-1.5 flex-wrap mb-4">
                      {job.key_skills.slice(0, 3).map((s, idx) => (
                        <span
                          key={idx}
                          className="text-[11px] px-2 py-0.5 rounded-md bg-[#141414] text-zinc-300 border border-[#262626] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                      {job.key_skills.length > 3 && (
                        <span className="text-[10px] text-zinc-400 px-1 font-semibold">
                          +{job.key_skills.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[#262626]">
                  <button
                    type="button"
                    onClick={() => onSelectJobForDetail(job)}
                    className="flex-1 py-2 px-3 rounded-xl bg-[#141414] hover:bg-[#27272A] text-white text-xs font-semibold border border-[#262626] hover:border-[#8B5CF6]/50 transition-colors text-center cursor-pointer"
                  >
                    View Details
                  </button>

                  <button
                    type="button"
                    onClick={() => onApplyRoleToSearch(job.job_title)}
                    className="btn-quickjob-primary py-2 px-3.5 rounded-xl text-white text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
                    title="Find more jobs like this"
                  >
                    <span>More</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-[#0A0A0A] rounded-2xl border border-dashed border-[#262626] p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-[#141414] text-[#A78BFA] flex items-center justify-center mx-auto mb-3 border border-[#262626]">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-white">No live recommendations cached right now</h3>
          <p className="text-xs text-zinc-400 max-w-sm mx-auto mt-1 mb-4">
            Try querying directly in the main search bar or explore other domains above.
          </p>
          <button
            type="button"
            onClick={() => onApplyRoleToSearch(activeRoleObj.keyword)}
            className="btn-quickjob-primary px-5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>Search {activeRoleObj.name} Roles</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </section>
  );
};

export default RecommendedJobsSection;
