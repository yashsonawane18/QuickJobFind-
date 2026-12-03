import React, { useState } from 'react';
import {
  Bookmark,
  Search,
  Compass,
} from 'lucide-react';
import { DiscoveredJobItem } from '../../lib/quickjobDiscoveryApi';
import { JobCardNaukri } from './JobCardNaukri';
import { JobCardErrorBoundary } from './JobCardErrorBoundary';

export interface SavedJobsViewProps {
  allJobs: DiscoveredJobItem[];
  savedJobIds: string[];
  onToggleStar: (job: DiscoveredJobItem) => void;
  onViewDetails: (job: DiscoveredJobItem) => void;
  onApplyNow?: (job: DiscoveredJobItem) => void;
  onToggleStatus: (job: DiscoveredJobItem) => void;
  onSaveRemark: (job: DiscoveredJobItem, remark: string) => void;
  onExploreJobs: () => void;
}

export const SavedJobsView: React.FC<SavedJobsViewProps> = ({
  allJobs,
  savedJobIds,
  onToggleStar,
  onViewDetails,
  onApplyNow,
  onToggleStatus,
  onSaveRemark,
  onExploreJobs,
}) => {
  const [filterQuery, setFilterQuery] = useState('');

  const savedJobs = (allJobs || []).filter((job) => job && savedJobIds && savedJobIds.includes(job.id));

  const filteredSavedJobs = savedJobs.filter((job) => {
    if (!filterQuery) return true;
    const q = filterQuery.toLowerCase();
    const title = typeof job?.job_title === 'string' ? job.job_title.toLowerCase() : '';
    const comp = typeof job?.company === 'string' ? job.company.toLowerCase() : '';
    const loc = typeof job?.location === 'string' ? job.location.toLowerCase() : '';
    return title.includes(q) || comp.includes(q) || loc.includes(q);
  });

  return (
    <div className="space-y-6 text-white">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#262626]">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 flex items-center justify-center text-[#A78BFA]">
              <Bookmark className="w-4 h-4 fill-[#8B5CF6]" />
            </div>
            <h2 className="text-2xl font-extrabold text-white">Saved Opportunities</h2>
          </div>
          <p className="text-sm text-zinc-300 mt-1">
            {savedJobs.length} {savedJobs.length === 1 ? 'role' : 'roles'} saved for your application pipeline.
          </p>
        </div>

        {savedJobs.length > 0 && (
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-[#A78BFA] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
              placeholder="Search saved roles..."
              className="w-full bg-[#141414] border border-[#262626] rounded-xl pl-9 pr-4 py-2 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>
        )}
      </div>

      {/* Content */}
      {filteredSavedJobs.length > 0 ? (
        <div className="space-y-4">
          {filteredSavedJobs.map((job) => (
            <JobCardErrorBoundary key={job.id} jobId={job.id} jobTitle={job.job_title}>
              <JobCardNaukri
                job={job}
                isSaved={true}
                onToggleStar={onToggleStar}
                onViewDetails={onViewDetails}
                onApplyNow={onApplyNow || onViewDetails}
                onToggleStatus={onToggleStatus}
                onSaveRemark={onSaveRemark}
              />
            </JobCardErrorBoundary>
          ))}
        </div>
      ) : savedJobs.length > 0 ? (
        <div className="bg-[#141414] rounded-2xl border border-[#262626] p-12 text-center">
          <p className="text-sm text-zinc-300">No saved jobs matching "{filterQuery}"</p>
          <button
            type="button"
            onClick={() => setFilterQuery('')}
            className="mt-3 text-xs font-bold text-[#A78BFA] hover:underline cursor-pointer"
          >
            Clear Search
          </button>
        </div>
      ) : (
        <div className="bg-[#141414] rounded-2xl border border-dashed border-[#262626] p-12 text-center">
          <div className="w-14 h-14 rounded-2xl bg-[#18181B] border border-[#27272A] flex items-center justify-center text-[#A78BFA] mx-auto mb-4">
            <Bookmark className="w-7 h-7" />
          </div>
          <h3 className="text-lg font-bold text-white">No Saved Jobs Yet</h3>
          <p className="text-sm text-zinc-300 max-w-md mx-auto mt-1 mb-6 leading-relaxed">
            Click the bookmark icon on any job card in Discover to save it for quick review and direct application.
          </p>
          <button
            type="button"
            onClick={onExploreJobs}
            className="btn-quickjob-primary px-5 py-2.5 rounded-xl text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            <span>Discover Opportunities</span>
          </button>
        </div>
      )}
    </div>
  );
};

export default SavedJobsView;
