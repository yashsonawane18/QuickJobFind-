import React, { useRef } from 'react';
import {
  Upload,
  CheckCircle2,
  X,
} from 'lucide-react';
import { CandidateParsedProfile } from '../../lib/applicationApi';
import { toast } from 'sonner';
import { errorLogger } from '../../lib/errors/errorLogger';

export interface ResumeAtsBannerProps {
  resumeProfile: CandidateParsedProfile | null;
  resumeFileName: string;
  isParsing: boolean;
  onFileUpload: (file: File) => void;
  onClearResume: () => void;
  onOpenOptimizer?: () => void;
}

export const ResumeAtsBanner: React.FC<ResumeAtsBannerProps> = ({
  resumeProfile,
  resumeFileName,
  isParsing,
  onFileUpload,
  onClearResume,
  onOpenOptimizer,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset input value so user can re-upload same file if desired
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }

    // 1. Check file size (max 10MB)
    const MAX_SIZE_BYTES = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE_BYTES) {
      toast.error('File exceeds 10MB limit. Please upload a smaller resume.');
      errorLogger.warn('ResumeAtsBanner', `File too large: ${file.name} (${file.size} bytes)`);
      return;
    }

    // 2. Check 0-byte file
    if (file.size === 0) {
      toast.error('The selected file appears to be empty. Please choose a valid resume.');
      return;
    }

    // 3. Check allowed extensions
    const validExtensions = ['.pdf', '.docx', '.doc', '.txt'];
    const fileNameLower = file.name.toLowerCase();
    const hasValidExt = validExtensions.some((ext) => fileNameLower.endsWith(ext));
    if (!hasValidExt) {
      toast.error('Unsupported file format. Please upload a PDF, DOCX, or TXT document.');
      errorLogger.warn('ResumeAtsBanner', `Unsupported extension: ${file.name}`);
      return;
    }

    onFileUpload(file);
  };

  return (
    <div className="bg-[#14131D] border border-[#2A2738] rounded-xl p-5 sm:p-6 text-white">
      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.docx,.doc"
        onChange={handleFileChange}
        className="hidden"
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
        {/* Left: Operational Matcher Description */}
        <div>
          <h3 className="text-base sm:text-lg font-semibold text-[#F4F2FA]">
            {resumeProfile
              ? `Matched for ${resumeProfile.name || 'Candidate'} (${resumeProfile.total_experience_years || 0} Yrs Experience)`
              : 'Score your resume against every opening'}
          </h3>

          <p className="text-xs sm:text-sm text-[#A1A1AA] max-w-xl mt-1 leading-relaxed">
            {resumeProfile ? (
              <span>
                Real-time keyword overlap computed against:{' '}
                <strong className="text-white">
                  {(resumeProfile.top_skills || []).slice(0, 4).join(', ') || 'General Engineering'}
                </strong>.
              </span>
            ) : (
              'Deterministic local parsing evaluates keyword overlap across job descriptions before calling Gemini.'
            )}
          </p>
        </div>

        {/* Right: Upload Button / Active File Badge & AI Optimizer CTA */}
        <div className="shrink-0 flex flex-wrap items-center gap-2.5">
          {resumeProfile ? (
            <div className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0E0D15] border border-[#2A2738] text-xs text-zinc-300">
              <CheckCircle2 className="w-4 h-4 text-[#C6F432] shrink-0" />
              <span className="font-semibold text-white truncate max-w-[160px]" title={resumeFileName}>
                {resumeFileName || 'Resume Attached'}
              </span>
              <button
                type="button"
                onClick={onClearResume}
                className="p-1 rounded-md hover:bg-white/10 text-zinc-400 hover:text-rose-400 transition-colors cursor-pointer ml-1"
                title="Remove resume"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isParsing}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2.5 rounded-lg bg-[#C6F432] hover:bg-[#B4E026] text-[#111018] font-semibold text-xs transition-colors cursor-pointer flex items-center gap-2 disabled:opacity-75"
            >
              {isParsing ? (
                <>
                  <div className="w-4 h-4 border-2 border-[#111018] border-t-transparent rounded-full animate-spin" />
                  <span>Scanning profile</span>
                </>
              ) : (
                <>
                  <Upload className="w-4 h-4 text-[#111018] stroke-[2.2]" />
                  <span>Upload resume (PDF / DOCX)</span>
                </>
              )}
            </button>
          )}
          {onOpenOptimizer && (
            <button
              type="button"
              onClick={onOpenOptimizer}
              className="px-4 py-2.5 rounded-lg bg-[#1A1826] hover:bg-[#232033] text-zinc-200 hover:text-white border border-white/[0.12] text-xs font-medium transition-colors cursor-pointer"
              title="Open Gemini Resume Studio"
            >
              Tailor resume
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default ResumeAtsBanner;
