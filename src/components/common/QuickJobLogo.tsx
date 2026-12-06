import React from 'react';

interface QuickJobLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showTagline?: boolean;
  tone?: 'workspace' | 'theme';
  className?: string;
}

const SIZE_MAP = {
  sm: { icon: 24, text: '1.125rem' },
  md: { icon: 28, text: '1.375rem' },
  lg: { icon: 34, text: '1.75rem' },
  xl: { icon: 42, text: '2.25rem' },
} as const;

export const QuickJobLogo: React.FC<QuickJobLogoProps> = ({
  size = 'md',
  showTagline = false,
  tone = 'workspace',
  className = '',
}) => {
  const { icon, text } = SIZE_MAP[size];
  const isTheme = tone === 'theme';

  return (
    <span className={`qj-brand-lockup ${isTheme ? 'qj-brand-lockup--theme' : 'qj-brand-lockup--workspace'} ${className}`}>
      <svg
        width={icon}
        height={icon}
        viewBox="0 0 32 32"
        fill="none"
        aria-hidden="true"
        className="qj-brand-mark"
      >
        <rect
          x="1.5"
          y="1.5"
          width="29"
          height="29"
          rx="8"
          className="qj-brand-mark__frame"
          strokeWidth="1.5"
        />
        <path
          d="M22.2 19.8A7.6 7.6 0 1 1 23.1 13.5"
          className="qj-brand-mark__ring"
          strokeWidth="3.1"
          strokeLinecap="round"
        />
        <path
          d="M16.2 16.2L24.2 24.2"
          className="qj-brand-mark__bolt"
          strokeWidth="3.1"
          strokeLinecap="round"
        />
        <circle cx="15.2" cy="15.2" r="2.1" className="qj-brand-mark__core" />
      </svg>

      <span className="inline-flex flex-col select-none leading-none">
        <span
          className="qj-brand-word"
          style={{ fontSize: text }}
        >
          <span className="qj-brand-word__lead">Quick</span>
          <span className="qj-brand-word__tail">Job</span>
        </span>
        {showTagline && (
          <span className="qj-brand-tagline">
            Find it fast. Land it faster.
          </span>
        )}
      </span>
    </span>
  );
};

export default QuickJobLogo;
