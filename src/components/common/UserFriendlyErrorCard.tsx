import React from 'react';
import { WifiOff, AlertCircle, RefreshCw, XCircle, Bookmark } from 'lucide-react';

export interface UserFriendlyErrorCardProps {
  title?: string;
  message?: string;
  query?: string;
  location?: string;
  isNetwork?: boolean;
  onRetry: () => void;
  onClearFilters?: () => void;
  onViewSaved?: () => void;
  isRetrying?: boolean;
}

export const UserFriendlyErrorCard: React.FC<UserFriendlyErrorCardProps> = ({
  title = 'Temporarily Unable to Reach Live Job Feeds',
  message = 'We could not reach the live job network right now. Please check your internet connection or try again in a few moments.',
  query,
  location,
  isNetwork = true,
  onRetry,
  onClearFilters,
  onViewSaved,
  isRetrying = false,
}) => {
  return (
    <div className="rounded-2xl border border-[#262626] bg-[#141414]/95 p-6 sm:p-8 shadow-xl backdrop-blur-md relative overflow-hidden transition-all duration-300">
      <div className="absolute top-0 right-0 w-64 h-64 bg-[#8B5CF6]/10 rounded-full blur-3xl pointer-events-none" />

      <div className="flex flex-col sm:flex-row items-start gap-5 relative z-10">
        <div className="w-12 h-12 rounded-2xl bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#A78BFA] shrink-0 shadow-inner">
          {isNetwork ? <WifiOff className="w-6 h-6" /> : <AlertCircle className="w-6 h-6" />}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2.5 flex-wrap mb-1.5">
            <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
              {title}
            </h3>
            <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#8B5CF6]/15 text-[#C4B5FD] border border-[#8B5CF6]/35">
              {isNetwork ? 'Network Notice' : 'Service Notice'}
            </span>
          </div>

          {query && (
            <p className="text-xs sm:text-sm font-medium text-zinc-300 mt-1">
              Active search: <span className="text-[#C4B5FD] font-semibold">"{query}"</span>
              {location && location !== 'All India (Remote & Nationwide)' && (
                <span className="text-zinc-400"> in {location}</span>
              )}
            </p>
          )}

          <p className="text-xs sm:text-sm text-zinc-400 mt-2.5 leading-relaxed max-w-2xl">
            {message}
          </p>

          <div className="flex items-center gap-3 mt-6 flex-wrap">
            <button
              type="button"
              onClick={onRetry}
              disabled={isRetrying}
              className="btn-quickjob-primary px-5 py-2.5 rounded-xl text-white text-xs font-bold transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50 active:scale-95"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
              <span>{isRetrying ? 'Retrying Connection...' : 'Try Again'}</span>
            </button>

            {onClearFilters && (
              <button
                type="button"
                onClick={onClearFilters}
                className="px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] text-zinc-200 border border-[#27272A] text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 active:scale-95"
              >
                <XCircle className="w-3.5 h-3.5 text-zinc-400" />
                <span>Show All Openings</span>
              </button>
            )}

            {onViewSaved && (
              <button
                type="button"
                onClick={onViewSaved}
                className="px-4 py-2.5 rounded-xl bg-[#0A0A0A] hover:bg-[#18181B] text-zinc-300 border border-[#262626] text-xs font-medium transition-all cursor-pointer flex items-center gap-2 active:scale-95"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>View Saved Jobs</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserFriendlyErrorCard;
