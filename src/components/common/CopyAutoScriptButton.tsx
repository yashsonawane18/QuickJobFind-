import React, { useState } from 'react';
import { Code2, Check } from 'lucide-react';
import { toast } from 'sonner';
import { generateAutoScript, AutoScriptJobData } from '../../lib/autoScriptGenerator';

interface CopyAutoScriptButtonProps {
  job: {
    job_title?: string;
    jobTitle?: string;
    title?: string;
    company?: string;
    location?: string;
    job_type?: string;
    salary?: string;
    experience_required?: string;
    experience?: string;
    key_skills?: string[] | string;
    application_url?: string;
    career_url?: string;
    job_description?: string;
    description?: string;
  };
  variant?: 'card' | 'modal' | 'pill';
  className?: string;
}

export const CopyAutoScriptButton: React.FC<CopyAutoScriptButtonProps> = ({
  job,
  variant = 'card',
  className = '',
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();

    const data: AutoScriptJobData = {
      jobTitle: job.job_title || job.jobTitle || job.title || '',
      company: job.company || '',
      location: job.location || '',
      jobType: job.job_type || 'Full-time',
      salary: job.salary || '',
      experienceRequired: job.experience_required || job.experience || '',
      keySkills: job.key_skills || [],
      applicationUrl: job.application_url || '',
      careerPageUrl: job.career_url || job.application_url || '',
      jobDescription: job.job_description || job.description || '',
    };

    const script = generateAutoScript(data);

    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(script);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = script;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }

      setCopied(true);
      toast.success('AutoScript copied. Paste it in the tracker console.', {
        description: `Ready for "${data.jobTitle}" at ${data.company}`,
        duration: 4000,
      });

      setTimeout(() => setCopied(false), 2200);
    } catch {
      toast.error('Failed to copy script to clipboard');
    }
  };

  if (variant === 'pill') {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={`qj-agent-mini-btn ${className}`}
        title="Copy JavaScript AutoScript to fill this job into the tracker console"
        aria-label={`Copy AutoScript for ${job.job_title || job.title || 'job'}`}
        data-testid="qj-hermes-autoscript-btn"
      >
        {copied ? (
          <>
            <Check size={11} aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Code2 size={11} aria-hidden="true" />
            <span>AutoScript</span>
          </>
        )}
      </button>
    );
  }

  if (variant === 'modal') {
    return (
      <button
        type="button"
        onClick={handleCopy}
        className={`px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] border border-[#8B5CF6]/45 hover:border-[#A78BFA] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 ${className}`}
        title="Generate JavaScript snippet to autofill this job into tracker console"
      >
        {copied ? (
          <>
            <Check className="w-4 h-4 text-white shrink-0" />
            <span className="text-[#C4B5FD]">Copied</span>
          </>
        ) : (
          <>
            <Code2 className="w-4 h-4 text-[#A78BFA] shrink-0" />
            <span>Copy AutoScript</span>
          </>
        )}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleCopy}
      className={`px-3 py-2 rounded-xl bg-[#18181B] hover:bg-[#251E3D] text-zinc-100 hover:text-white border border-[#8B5CF6]/35 hover:border-[#A78BFA] text-xs font-semibold transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${className}`}
      title="Copy JavaScript snippet to fill tracker console"
    >
      {copied ? (
        <>
          <Check className="w-3.5 h-3.5 text-white" />
          <span className="text-[#C4B5FD] text-[11px]">Copied</span>
        </>
      ) : (
        <>
          <Code2 className="w-3.5 h-3.5 text-[#A78BFA]" />
          <span className="text-[11px]">AutoScript</span>
        </>
      )}
    </button>
  );
};
