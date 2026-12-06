import React, { useRef } from 'react';
import {
  UserCircle2,
  Upload,
  CheckCircle2,
  Trash2,
  Search,
  Sparkles,
  Loader2,
  FileText,
  Briefcase,
} from 'lucide-react';
import { SavedUserProfile } from '../../lib/resumeOptimizerApi';

export interface ProfilesManagerViewProps {
  profiles: SavedUserProfile[];
  loading: boolean;
  uploading: boolean;
  onUploadProfile: (file: File) => void;
  onActivateAndSearch: (profile: SavedUserProfile) => void;
  onDeleteProfile: (profileId: number) => void;
  onOptimizeWithProfile: (profile: SavedUserProfile) => void;
}

export const ProfilesManagerView: React.FC<ProfilesManagerViewProps> = ({
  profiles,
  loading,
  uploading,
  onUploadProfile,
  onActivateAndSearch,
  onDeleteProfile,
  onOptimizeWithProfile,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 text-white">
      {/* Header */}
      <div className="bg-[#111114] border border-white/[0.08] rounded-2xl px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <UserCircle2 className="w-5 h-5 text-[#A78BFA]" />
            <h1 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-white">
              Saved Resume <span className="text-[#A78BFA]">Profiles</span>
            </h1>
          </div>
          <p className="text-[13px] text-zinc-400">
            Upload a resume once — Gemini parses and saves it permanently so you can search jobs anytime with zero repeat LLM cost.
          </p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.docx,.doc,.txt,.rtf"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadProfile(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {uploading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Parsing with AI...</span>
              </>
            ) : (
              <>
                <Upload className="w-4 h-4" />
                <span>Upload New Resume</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Profiles Grid */}
      {loading ? (
        <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-12 flex items-center justify-center gap-2 text-xs text-zinc-400">
          <Loader2 className="w-4 h-4 animate-spin text-[#8B5CF6]" />
          <span>Loading saved profiles...</span>
        </div>
      ) : profiles.length === 0 ? (
        <div className="bg-[#111114] border border-dashed border-white/[0.14] rounded-2xl p-12 text-center space-y-3">
          <FileText className="w-8 h-8 text-[#A78BFA] mx-auto" />
          <h2 className="text-base font-semibold text-white">No saved profiles yet</h2>
          <p className="text-xs text-zinc-400 max-w-md mx-auto">
            Upload your resume once. It will stay saved in your QuickJob account so every job search matches against your profile automatically.
          </p>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Upload First Resume</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {profiles.filter(Boolean).map((p) => (
            <div
              key={p.id}
              className={`bg-[#111114] rounded-2xl p-5 flex flex-col justify-between gap-4 border transition-colors ${
                p.is_active
                  ? 'border-[#8B5CF6]/60 shadow-[0_0_24px_rgba(139,92,246,0.12)]'
                  : 'border-white/[0.08]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-white truncate">
                        {p.name || 'Candidate'}
                      </h3>
                      {p.is_active && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#8B5CF6]/20 text-[#A78BFA] text-[10px] font-bold uppercase">
                          <CheckCircle2 className="w-3 h-3" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5 truncate">
                      {p.file_name || 'Saved Profile'} · {p.experience_text || `${p.total_experience_years || 0} Yrs`}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDeleteProfile(p.id)}
                    title="Delete saved profile"
                    className="p-2 rounded-lg bg-white/[0.03] hover:bg-rose-500/20 border border-white/[0.08] hover:border-rose-500/40 text-zinc-400 hover:text-rose-300 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {p.primary_domain && (
                  <div className="flex items-center gap-1.5 text-xs text-zinc-300">
                    <Briefcase className="w-3.5 h-3.5 text-[#A78BFA]" />
                    <span>{p.primary_domain}</span>
                  </div>
                )}

                {p.summary && (
                  <p className="text-xs text-zinc-400 leading-relaxed line-clamp-3">
                    {p.summary}
                  </p>
                )}

                {p.top_skills && p.top_skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {p.top_skills.slice(0, 10).map((skill) => (
                      <span
                        key={skill}
                        className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11px] text-zinc-300"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => onActivateAndSearch(p)}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" />
                  <span>{p.is_active ? 'Find Matching Jobs' : 'Activate & Find Jobs'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOptimizeWithProfile(p)}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-zinc-200 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                  <span>Optimize</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
