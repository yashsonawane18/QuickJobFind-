import React, { useRef } from 'react';
import {
  Filter,
  RotateCcw,
  Briefcase,
  Target,
  Sparkles,
  Layers,
  MapPin,
  Check,
  CheckCircle2,
  ShieldCheck,
  Zap,
  Upload,
  FileText,
  X,
  ArrowRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { getActiveTheme } from '../../config/themeConfig';
import { CandidateParsedProfile } from '../../lib/applicationApi';

export interface FiltersSidebarProps {
  selectedChannel: 'all' | 'career_page' | 'linkedin';
  onChannelChange: (ch: 'all' | 'career_page' | 'linkedin') => void;
  selectedSeniority: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager';
  onSeniorityChange: (sen: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager') => void;
  selectedWorkMode: 'all' | 'remote' | 'hybrid' | 'onsite';
  onWorkModeChange: (wm: 'all' | 'remote' | 'hybrid' | 'onsite') => void;
  minAtsScoreFilter: 'all' | '70' | '80' | '85';
  onMinAtsScoreChange: (score: 'all' | '70' | '80' | '85') => void;
  selectedSkills: string[];
  suggestedSkills: string[];
  onToggleSkill: (skill: string) => void;
  onResetFilters: () => void;
  totalFilteredCount: number;
  totalDiscoveredCount?: number;
  savedCount?: number;
  appliedCount?: number;
  showOnlySaved?: boolean;
  hasResume?: boolean;
  resumeProfile?: CandidateParsedProfile | null;
  resumeFileName?: string;
  isParsingResume?: boolean;
  onResumeUpload?: (file: File) => void;
  onClearResume?: () => void;
  onOpenOptimizer?: () => void;
  onToggleShowSaved?: () => void;
  onShowAllJobs?: () => void;
  onNavigateTracker?: () => void;
}

const EXPERIENCED_SENIORITY_LEVELS = [
  { id: 'all', label: 'All Seniority Levels', sub: '2-15+ Yrs', badge: '2+ Yrs' },
  { id: 'intermediate', label: 'Mid-Level Engineer', sub: 'Individual Contributor', badge: '2-5 Yrs' },
  { id: 'senior', label: 'Senior Specialist', sub: 'Core Engineering', badge: '5-8 Yrs' },
  { id: 'lead', label: 'Staff / Principal Architect', sub: 'Technical Leadership', badge: '8-12 Yrs' },
  { id: 'manager', label: 'Engineering Manager', sub: 'Director / VP', badge: '12+ Yrs' },
] as const;

export const FiltersSidebar: React.FC<FiltersSidebarProps> = ({
  selectedChannel,
  onChannelChange,
  selectedSeniority,
  onSeniorityChange,
  selectedWorkMode,
  onWorkModeChange,
  minAtsScoreFilter,
  onMinAtsScoreChange,
  selectedSkills,
  suggestedSkills,
  onToggleSkill,
  onResetFilters,
  totalFilteredCount,
  totalDiscoveredCount = 1500,
  savedCount = 0,
  appliedCount = 0,
  showOnlySaved = false,
  hasResume = false,
  resumeProfile = null,
  resumeFileName = '',
  isParsingResume = false,
  onResumeUpload,
  onClearResume,
  onOpenOptimizer,
  onToggleShowSaved,
  onShowAllJobs,
  onNavigateTracker,
}) => {
  const theme = getActiveTheme();
  const sidebarFileInputRef = useRef<HTMLInputElement>(null);

  const handleSidebarFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (sidebarFileInputRef.current) sidebarFileInputRef.current.value = '';
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File exceeds 10MB limit.');
      return;
    }
    const lower = file.name.toLowerCase();
    if (!['.pdf', '.docx', '.doc', '.txt'].some((ext) => lower.endsWith(ext))) {
      toast.error('Please upload a PDF, DOCX, or TXT resume.');
      return;
    }
    onResumeUpload?.(file);
  };

  const activeFiltersCount = React.useMemo(() => {
    let count = 0;
    if (selectedChannel !== 'all') count++;
    if (selectedSeniority !== 'all') count++;
    if (selectedWorkMode !== 'all') count++;
    if (selectedSkills.length > 0) count += selectedSkills.length;
    if (minAtsScoreFilter !== 'all') count++;
    if (showOnlySaved) count++;
    return count;
  }, [
    selectedChannel,
    selectedSeniority,
    selectedWorkMode,
    selectedSkills,
    minAtsScoreFilter,
    showOnlySaved,
  ]);

  return (
    <aside className={`${theme.cardClass} border ${theme.cardBorderClass} rounded-2xl p-5 shadow-xl text-white space-y-6 transition-all duration-200`}>
      {/* Header */}
      <div className={`flex items-center justify-between pb-4 border-b ${theme.cardBorderClass}`}>
        <div className="flex items-center gap-2.5">
          <div className={`w-8 h-8 rounded-xl ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} flex items-center justify-center text-[#A78BFA]`}>
            <Filter className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-white tracking-tight">Refine Openings</h3>
              {activeFiltersCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#8B5CF6]/20 text-[#C4B5FD] border border-[#8B5CF6]/40">
                  {activeFiltersCount}
                </span>
              )}
            </div>
            <span className="text-[11px] text-zinc-400 font-medium">
              {totalFilteredCount} matching roles
            </span>
          </div>
        </div>

        {activeFiltersCount > 0 && (
          <button
            type="button"
            onClick={onResetFilters}
            className="text-[11px] font-semibold text-zinc-400 hover:text-[#C4B5FD] transition-colors cursor-pointer flex items-center gap-1"
            title="Reset all filters"
          >
            <RotateCcw className="w-3 h-3 text-[#A78BFA]" />
            <span>Clear all</span>
          </button>
        )}
      </div>

      {/* Resume Upload & AI Job Recommender */}
      <div className="p-4 rounded-xl bg-[#0A0A0A] border border-[#8B5CF6]/35 space-y-3 relative overflow-hidden">
        <input
          ref={sidebarFileInputRef}
          type="file"
          accept=".pdf,.docx,.doc,.txt"
          onChange={handleSidebarFileChange}
          className="hidden"
        />
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/45 flex items-center justify-center text-[#C4B5FD]">
              <FileText className="w-3.5 h-3.5" />
            </div>
            <div>
              <h4 className="text-xs font-bold text-white leading-tight">Resume Match &amp; AI</h4>
              <span className="text-[10px] text-[#A78BFA] font-medium">
                {hasResume ? 'Auto-recommending best jobs' : 'Upload to match & tailor'}
              </span>
            </div>
          </div>
          {hasResume && onClearResume && (
            <button
              type="button"
              onClick={onClearResume}
              title="Clear uploaded resume"
              className="p-1 rounded-md text-zinc-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {hasResume && resumeProfile ? (
          <div className="space-y-2">
            <div className="px-2.5 py-2 rounded-lg bg-[#141414] border border-[#262626] text-[11px]">
              <div className="font-semibold text-white truncate" title={resumeFileName}>
                {resumeFileName || resumeProfile.name || 'Resume Active'}
              </div>
              <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                {resumeProfile.target_roles?.[0] || resumeProfile.primary_domain || 'Profile Indexed'} &bull; {resumeProfile.total_experience_years || 0} Yrs
              </div>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={isParsingResume}
                onClick={() => sidebarFileInputRef.current?.click()}
                className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] text-[11px] font-semibold text-zinc-200 hover:text-white transition-colors cursor-pointer"
              >
                {isParsingResume ? 'Scanning...' : 'Replace'}
              </button>
              <button
                type="button"
                onClick={() => onMinAtsScoreChange(minAtsScoreFilter === '70' ? 'all' : '70')}
                className={`flex-1 py-1.5 px-2.5 rounded-lg border text-[11px] font-bold transition-colors cursor-pointer ${
                  minAtsScoreFilter !== 'all'
                    ? 'bg-[#8B5CF6] text-white border-[#8B5CF6]'
                    : 'bg-[#8B5CF6]/15 text-[#C4B5FD] border-[#8B5CF6]/35 hover:bg-[#8B5CF6]/25'
                }`}
              >
                {minAtsScoreFilter !== 'all' ? '70%+ Active' : 'Top 70%+ Fit'}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            disabled={isParsingResume}
            onClick={() => sidebarFileInputRef.current?.click()}
            className="btn-quickjob-primary w-full py-2 px-3 rounded-xl text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-70"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{isParsingResume ? 'Scanning Resume...' : 'Upload Resume (PDF/DOCX)'}</span>
          </button>
        )}

        {onOpenOptimizer && (
          <button
            type="button"
            onClick={onOpenOptimizer}
            className="w-full py-2 px-3 rounded-xl bg-[#141414] hover:bg-[#1C1929] border border-[#8B5CF6]/40 hover:border-[#A78BFA] text-[#C4B5FD] hover:text-white text-[11px] font-bold flex items-center justify-between transition-all cursor-pointer"
          >
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>AI Optimizer (Title / JD)</span>
            </span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Verified Pipeline Summary */}
      <div className={`p-4 rounded-xl ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} relative overflow-hidden space-y-3`}>
        <div className="absolute top-0 right-0 w-24 h-24 bg-[#8B5CF6]/10 rounded-full blur-xl pointer-events-none" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8B5CF6] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#8B5CF6]" />
            </span>
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-200">
              Verified Pipeline
            </span>
          </div>
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 text-[#C4B5FD] border border-[#8B5CF6]/35">
            {totalDiscoveredCount > 0 ? `${totalDiscoveredCount}+ Roles` : '1500+ Roles'}
          </span>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          Direct openings from corporate career portals &amp; verified hiring leadership.
        </p>

        {/* 3-Pill Pipeline Strip */}
        <div className="grid grid-cols-3 gap-1.5 pt-1">
          <button
            type="button"
            onClick={onShowAllJobs}
            className={`py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer border ${
              !showOnlySaved
                ? 'bg-[#8B5CF6]/20 border-[#8B5CF6]/50 text-[#C4B5FD] font-bold'
                : `${theme.cardClass} border ${theme.cardBorderClass} text-zinc-300 hover:text-white`
            }`}
          >
            <span className="block text-[10px] uppercase font-medium text-zinc-400">All</span>
            <span className="block text-xs font-bold">{totalDiscoveredCount > 0 ? totalDiscoveredCount : '1500+'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleShowSaved}
            className={`py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer border ${
              showOnlySaved
                ? 'bg-[#8B5CF6]/25 border-[#8B5CF6]/60 text-white font-bold'
                : `${theme.cardClass} border ${theme.cardBorderClass} text-zinc-300 hover:text-[#C4B5FD]`
            }`}
          >
            <span className="block text-[10px] uppercase font-medium text-zinc-400">Saved</span>
            <span className="block text-xs font-bold text-[#C4B5FD]">{savedCount}</span>
          </button>

          <button
            type="button"
            onClick={onNavigateTracker}
            className={`py-1.5 px-2 rounded-lg text-center transition-all cursor-pointer border ${theme.cardClass} border ${theme.cardBorderClass} text-zinc-300 hover:text-white hover:border-[#8B5CF6]/45`}
            title="Open Application Tracker"
          >
            <span className="block text-[10px] uppercase font-medium text-zinc-400">Applied</span>
            <span className="block text-xs font-bold text-white">{appliedCount}</span>
          </button>
        </div>
      </div>

      {/* Work Mode */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span>Work Mode</span>
        </label>
        <div className={`grid grid-cols-4 p-1 rounded-xl ${theme.innerBoxClass} border ${theme.innerBoxBorderClass} gap-1`}>
          {[
            { id: 'all', label: 'All' },
            { id: 'remote', label: 'Remote' },
            { id: 'hybrid', label: 'Hybrid' },
            { id: 'onsite', label: 'Onsite' },
          ].map((wm) => {
            const isSelected = selectedWorkMode === wm.id;
            return (
              <button
                key={wm.id}
                type="button"
                onClick={() => onWorkModeChange(wm.id as any)}
                className={`py-1.5 rounded-lg text-xs font-semibold text-center transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white font-bold shadow-[0_0_14px_rgba(139,92,246,0.4)]'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                {wm.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Job Channel */}
      <div className="space-y-2">
        <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span>Job Channel</span>
        </label>
        <div className="space-y-1">
          {[
            { id: 'all', label: 'All Verified Channels', hint: 'Career Pages + LinkedIn' },
            { id: 'career_page', label: 'Direct Career Portals', hint: 'Greenhouse, Lever, Workday' },
            { id: 'linkedin', label: 'LinkedIn Verified Posts', hint: 'Direct hiring manager posts' },
          ].map((ch) => {
            const isSelected = selectedChannel === ch.id;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => onChannelChange(ch.id as any)}
                className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors flex items-center justify-between cursor-pointer ${
                  isSelected
                    ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/55 text-[#DDD6FE] font-semibold'
                    : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300 hover:text-white hover:border-[#8B5CF6]/35`
                }`}
              >
                <div className="min-w-0 pr-2">
                  <div className="font-medium text-xs truncate">{ch.label}</div>
                  <div className="text-[10px] text-zinc-400 truncate">{ch.hint}</div>
                </div>

                <div
                  className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                    isSelected
                      ? 'border-[#8B5CF6] bg-[#8B5CF6]'
                      : 'border-zinc-600 bg-transparent'
                  }`}
                >
                  {isSelected && <Check className="w-2.5 h-2.5 text-white stroke-[3]" />}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Experience Level */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
            <Briefcase className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>Experience Band</span>
          </label>
          <span className="text-[10px] font-semibold text-[#C4B5FD]">2+ to 15+ Yrs</span>
        </div>

        <div className="space-y-1">
          {EXPERIENCED_SENIORITY_LEVELS.map((sen) => {
            const isSelected = selectedSeniority === sen.id;
            return (
              <button
                key={sen.id}
                type="button"
                onClick={() => onSeniorityChange(sen.id as any)}
                className={`w-full text-left px-3 py-2 rounded-xl text-xs flex items-center justify-between transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#8B5CF6]/15 border-[#8B5CF6]/55 text-[#DDD6FE] font-semibold'
                    : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300 hover:text-white hover:border-[#8B5CF6]/35`
                }`}
              >
                <span className="truncate">{sen.label}</span>
                <span
                  className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
                    isSelected
                      ? 'bg-[#8B5CF6]/25 text-white font-bold'
                      : 'bg-[#262626] text-zinc-400'
                  }`}
                >
                  {sen.badge}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Resume ATS Compatibility Score */}
      {hasResume && (
        <div className="space-y-2">
          <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
            <Target className="w-3.5 h-3.5 text-[#A78BFA]" />
            <span>Resume ATS Match</span>
          </label>
          <div className="grid grid-cols-4 gap-1">
            {[
              { id: 'all', label: 'All' },
              { id: '70', label: '70%+' },
              { id: '80', label: '80%+' },
              { id: '85', label: '85%+' },
            ].map((score) => {
              const isSelected = minAtsScoreFilter === score.id;
              return (
                <button
                  key={score.id}
                  type="button"
                  onClick={() => onMinAtsScoreChange(score.id as any)}
                  className={`py-1.5 rounded-lg text-xs font-bold border text-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white border-transparent shadow-[0_0_12px_rgba(139,92,246,0.4)]'
                      : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300 hover:text-white`
                  }`}
                >
                  {score.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Target Skills */}
      {suggestedSkills.length > 0 && (
        <div className={`pt-4 border-t ${theme.cardBorderClass} space-y-2.5`}>
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
              <span>In-Demand Skills</span>
            </label>
            {selectedSkills.length > 0 && (
              <span className="text-[10px] text-[#C4B5FD] font-semibold">
                {selectedSkills.length} selected
              </span>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {suggestedSkills.slice(0, 10).map((skill) => {
              const isSelected = selectedSkills.includes(skill);
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => onToggleSkill(skill)}
                  className={`text-[11px] px-2.5 py-1 rounded-full border transition-all cursor-pointer flex items-center gap-1 ${
                    isSelected
                      ? 'bg-[#8B5CF6]/20 border-[#8B5CF6] text-white font-semibold shadow-[0_0_10px_rgba(139,92,246,0.25)]'
                      : `${theme.innerBoxClass} border ${theme.innerBoxBorderClass} text-zinc-300 hover:text-white hover:border-[#8B5CF6]/45`
                  }`}
                >
                  <span>{skill}</span>
                  {isSelected ? (
                    <Check className="w-2.5 h-2.5 text-[#C4B5FD]" />
                  ) : (
                    <span className="text-zinc-500 text-[10px]">+</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* QuickJob Highlights Card */}
      <div className="p-4 rounded-xl border border-[#8B5CF6]/35 bg-gradient-to-br from-[#8B5CF6]/12 via-[#8B5CF6]/5 to-transparent space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-[#8B5CF6]/20 border border-[#8B5CF6]/45 flex items-center justify-center text-[#C4B5FD]">
            <ShieldCheck className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-xs font-bold text-white">QuickJob Direct Apply Engine</h4>
            <span className="text-[10px] text-[#C4B5FD] font-medium">1-Click AutoScript &amp; ATS Fit</span>
          </div>
        </div>

        <p className="text-[11px] text-zinc-300 leading-relaxed">
          Scan your resume, score ATS compatibility, and copy AutoScript snippets to populate tracker forms instantly.
        </p>

        <div className="space-y-1 pt-1 text-[10px] text-zinc-300 font-medium">
          <div className="flex items-center gap-1.5">
            <Zap className="w-3 h-3 text-[#A78BFA] shrink-0" />
            <span>Fast-track direct ATS application URLs</span>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3 h-3 text-[#A78BFA] shrink-0" />
            <span>Verified corporate hiring portals</span>
          </div>
        </div>
      </div>
    </aside>
  );
};

export default FiltersSidebar;
