import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Compass,
  RotateCcw,
  RefreshCw,
  Bookmark,
  Archive,
  AlertTriangle,
  Activity,
  Search,
  WifiOff,
  Sparkles,
  Loader2,
  SlidersHorizontal,
  ShieldCheck,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { toast } from 'sonner';
import QuickJobLogo from '../common/QuickJobLogo';
import {
  DiscoveredJobItem,
  searchInstantJobs,
  fetchPanIndiaLocations,
  updateJobStatus,
  checkJobEngineHealth,
  getDiscoveredJobsHistory,
} from '../../lib/quickjobDiscoveryApi';
import { useUser } from '../../contexts/UserContext';
import { JobDetailModal, JobDetailData } from '../JobDetailModal';
import { ApplicationFlowModal } from '../application/ApplicationFlowModal';
import { ErrorBoundary } from '../ErrorBoundary';
import {
  CandidateParsedProfile,
  parseCandidateResume,
} from '../../lib/applicationApi';

import { JonHunterNav, JonHunterNavTab } from './JonHunterNav';
import { WorkspaceSidebar } from './WorkspaceSidebar';
import { JonHunterHero } from './JonHunterHero';
import { RecommendedJobsSection } from './RecommendedJobsSection';
import { JobCardNaukri } from './JobCardNaukri';
import { JobCardErrorBoundary } from './JobCardErrorBoundary';
import { ResumeAtsBanner } from './ResumeAtsBanner';
import { SavedJobsView } from './SavedJobsView';
import { DiscoveredArchiveView } from './DiscoveredArchiveView';
import { CareerPagesView } from './CareerPagesView';
import { FiltersSidebar } from './FiltersSidebar';
import { ResumeOptimizerView, ResumeOptimizerPrefillTarget } from './ResumeOptimizerView';
import { AdminApprovalsView } from './AdminApprovalsView';
import { ProfilesManagerView } from './ProfilesManagerView';
import {
  scoreJobsWithGeminiAts,
  exportMatchedJobsExcel,
  SavedUserProfile,
  fetchSavedProfiles,
  uploadAndSaveProfile,
  activateSavedProfile,
  deleteSavedProfile,
} from '../../lib/resumeOptimizerApi';
import { DiagnosticsModal } from '../common/DiagnosticsModal';
import { safeStorage } from '../../lib/storage/safeStorage';
import { searchDirectCorporateAtsJobs } from '../../lib/directAtsClient';
import { openExternalJobLink } from '../../lib/safeExternalLink';
import { errorLogger } from '../../lib/errors/errorLogger';
import { getUserFriendlyErrorMessage, isNetworkError } from '../../lib/errors/AppError';
import discoveryFiltersConfig from '../../config/discoveryFilters.json';
import { getActiveTheme } from '../../config/themeConfig';
import { QuickJobHallmarkThemeId } from '../../styles/quickjobThemes';

export interface JonHunterJobPortalProps {
  themeId?: QuickJobHallmarkThemeId;
  onChangeTheme?: (theme: QuickJobHallmarkThemeId) => void;
  onNavigateHome?: () => void;
  onNavigateSignIn?: () => void;
  onNavigateAdmin?: () => void;
  onNavigateTracker?: () => void;
  onActiveTabChange?: (tab: JonHunterNavTab) => void;
  onResumeProfileSync?: (profile: CandidateParsedProfile | null) => void;
}

const POPULAR_SKILLS_BY_DOMAIN: Record<string, string[]> = {
  frontend: ['React', 'TypeScript', 'Next.js', 'Tailwind CSS', 'Redux', 'Vue.js', 'HTML5/CSS3', 'GraphQL', 'JavaScript'],
  backend: ['Python', 'FastAPI', 'Node.js', 'Java', 'Spring Boot', 'PostgreSQL', 'Docker', 'AWS', 'Microservices', 'SQL'],
  fullstack: ['React', 'Node.js', 'TypeScript', 'Python', 'AWS', 'Docker', 'PostgreSQL', 'Next.js', 'MongoDB', 'REST API'],
  data: ['Python', 'SQL', 'PySpark', 'Snowflake', 'Power BI', 'Pandas', 'Databricks', 'ETL', 'Tableau', 'BigQuery'],
  devops: ['AWS', 'Docker', 'Kubernetes', 'Terraform', 'CI/CD', 'Linux', 'Azure', 'GitHub Actions', 'Jenkins', 'Ansible'],
  ai: ['Python', 'PyTorch', 'TensorFlow', 'LLM', 'LangChain', 'RAG', 'GenAI', 'OpenAI', 'Computer Vision', 'NLP', 'FastAPI'],
  cloud: ['AWS', 'Azure', 'GCP', 'Terraform', 'Docker', 'Kubernetes', 'Cloud Security', 'DevOps', 'Microservices'],
  qa: ['Selenium', 'Playwright', 'Cypress', 'Python', 'Java', 'Manual Testing', 'API Testing', 'Postman', 'JIRA'],
  product: ['Product Strategy', 'Agile', 'Scrum', 'JIRA', 'User Stories', 'Roadmapping', 'Data Analytics', 'A/B Testing'],
  default: ['Python', 'React', 'AWS', 'SQL', 'Docker', 'Node.js', 'FastAPI', 'TypeScript', 'Kubernetes', 'Spring Boot', 'PySpark', 'GenAI'],
};

const getSuggestedSkillsForRole = (roleQuery?: string): string[] => {
  const q = String(roleQuery || '').toLowerCase();
  if (q.includes('front') || q.includes('ui') || q.includes('react') || q.includes('angular') || q.includes('design')) return POPULAR_SKILLS_BY_DOMAIN['frontend'];
  if (q.includes('back') || q.includes('java') || q.includes('api') || q.includes('node') || q.includes('django')) return POPULAR_SKILLS_BY_DOMAIN['backend'];
  if (q.includes('full') || q.includes('mern') || q.includes('web') || q.includes('software')) return POPULAR_SKILLS_BY_DOMAIN['fullstack'];
  if (q.includes('data') || q.includes('etl') || q.includes('analytics') || q.includes('bi')) return POPULAR_SKILLS_BY_DOMAIN['data'];
  if (q.includes('devops') || q.includes('sre') || q.includes('infra') || q.includes('platform')) return POPULAR_SKILLS_BY_DOMAIN['devops'];
  if (q.includes('ai') || q.includes('ml') || q.includes('genai') || q.includes('llm') || q.includes('intelligence')) return POPULAR_SKILLS_BY_DOMAIN['ai'];
  if (q.includes('cloud') || q.includes('aws') || q.includes('azure')) return POPULAR_SKILLS_BY_DOMAIN['cloud'];
  if (q.includes('qa') || q.includes('test') || q.includes('automation')) return POPULAR_SKILLS_BY_DOMAIN['qa'];
  if (q.includes('product') || q.includes('pm') || q.includes('owner')) return POPULAR_SKILLS_BY_DOMAIN['product'];
  return POPULAR_SKILLS_BY_DOMAIN['default'];
};

const sanitizeJobsForCache = (jobs: DiscoveredJobItem[]): DiscoveredJobItem[] => {
  if (!Array.isArray(jobs)) return [];
  return jobs.slice(0, 150).map((j) => ({
    ...j,
    job_description: j.job_description ? j.job_description.slice(0, 180) : '',
    connections: [],
  }));
};

export const JonHunterJobPortal: React.FC<JonHunterJobPortalProps> = ({
  themeId = 'ultraviolet-night',
  onChangeTheme,
  onNavigateHome,
  onNavigateSignIn,
  onNavigateAdmin,
  onNavigateTracker,
  onActiveTabChange,
  onResumeProfileSync,
}) => {
  const { user, token } = useUser();

  // Navigation tab state: 'discover' | 'recommended' | 'saved' | 'tracker'
  const [activeNavTab, setActiveNavTab] = useState<JonHunterNavTab>('discover');

  // Engine state
  const [engineOnline, setEngineOnline] = useState<boolean | null>(null);
  const [searching, setSearching] = useState<boolean>(false);
  const [isAppending, setIsAppending] = useState<boolean>(false);

  // Resume & Live ATS state
  const [resumeProfile, setResumeProfile] = useState<CandidateParsedProfile | null>(null);
  const [resumeFileName, setResumeFileName] = useState<string>('');
  const [savedProfiles, setSavedProfiles] = useState<SavedUserProfile[]>([]);
  const [loadingProfiles, setLoadingProfiles] = useState<boolean>(false);
  const [parsingResume, setParsingResume] = useState<boolean>(false);
  const [aiMatchingJobs, setAiMatchingJobs] = useState<boolean>(false);
  const [exportingExcel, setExportingExcel] = useState<boolean>(false);
  const [minAtsScoreFilter, setMinAtsScoreFilter] = useState<'all' | '70' | '80' | '85'>('all');

  // Search & Filters state
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLocation, setSelectedLocation] = useState<string>('All India (Remote & Nationwide)');
  const [selectedSeniority, setSelectedSeniority] = useState<'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager'>('all');
  const [selectedChannel, setSelectedChannel] = useState<'all' | 'career_page' | 'linkedin'>('all');
  const [selectedWorkMode, setSelectedWorkMode] = useState<'all' | 'remote' | 'hybrid' | 'onsite'>('all');
  const [selectedSkills, setSelectedSkills] = useState<string[]>([]);
  const [availableLocations, setAvailableLocations] = useState<string[]>([]);

  // Jobs state
  const [jobsList, setJobsList] = useState<DiscoveredJobItem[]>([]);
  const [allDiscoveredJobs, setAllDiscoveredJobs] = useState<DiscoveredJobItem[]>(() => {
    return safeStorage.getItem<DiscoveredJobItem[]>('quickjob_discovered_all_jobs_v2', []);
  });

  const [savedJobIds, setSavedJobIds] = useState<string[]>(() => {
    return safeStorage.getItem<string[]>('quickjob_starred_job_ids_v2', []);
  });

  // Offline recovery & Diagnostics state
  const [isUsingOfflineCache, setIsUsingOfflineCache] = useState<boolean>(false);
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState<boolean>(false);
  const [searchError, setSearchError] = useState<{
    title: string;
    query?: string;
    location?: string;
    reason: string;
    isNetwork?: boolean;
    timestamp: string;
  } | null>(null);

  // Filter to show only saved jobs in feed
  const [showOnlySaved, setShowOnlySaved] = useState<boolean>(false);
  const [isFiltering, setIsFiltering] = useState<boolean>(false);

  // Seen ids to prevent duplicate cards during load more
  const [seenJobIds, setSeenJobIds] = useState<Set<string>>(new Set());
  const [batchOffset, setBatchOffset] = useState<number>(0);

  // Set global loader cursor when search or filter is processing
  useEffect(() => {
    if (searching || isAppending || isFiltering) {
      document.body.style.cursor = 'wait';
    } else {
      document.body.style.cursor = '';
    }
    return () => {
      document.body.style.cursor = '';
    };
  }, [searching, isAppending, isFiltering]);

  // Modals & Studio state
  const [selectedJobForDetail, setSelectedJobForDetail] = useState<JobDetailData | null>(null);
  const [selectedJobForApplication, setSelectedJobForApplication] = useState<DiscoveredJobItem | null>(null);
  const [showMobileFilters, setShowMobileFilters] = useState<boolean>(false);
  const [optimizerPrefill, setOptimizerPrefill] = useState<ResumeOptimizerPrefillTarget | null>(null);

  // User candidate identity
  const candidateEmail = user?.email || 'candidate@quickjob.internal';

  // 1. Verify Engine Health & Fetch Locations
  const verifyEngine = useCallback(async () => {
    try {
      const online = await checkJobEngineHealth();
      setEngineOnline(online);
      if (online) {
        try {
          const locs = await fetchPanIndiaLocations();
          if (locs && locs.length > 0) {
            setAvailableLocations(locs);
          }
        } catch {
          // Non-critical: default location options already initialized
        }
      }
      return online;
    } catch {
      setEngineOnline(false);
      return false;
    }
  }, []);

  // Clean stale cache on boot & Sync with Backend SQLite Discovered History
  useEffect(() => {
    // Purge any stale cache entries older than 7 days so user never sees obsolete jobs
    try {
      const stored = safeStorage.getItem<DiscoveredJobItem[]>('quickjob_discovered_all_jobs_v2', []);
      if (Array.isArray(stored) && stored.length > 0) {
        const now = Date.now();
        const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
        const fresh = stored.filter((j) => {
          if (!j || !j.discovered_at) return false;
          const t = new Date(j.discovered_at).getTime();
          return !isNaN(t) && (now - t) < maxAgeMs;
        });
        if (fresh.length !== stored.length) {
          safeStorage.setItem('quickjob_discovered_all_jobs_v2', fresh);
          setAllDiscoveredJobs(fresh);
        }
      }
    } catch {}

    getDiscoveredJobsHistory('all')
      .then((res) => {
        if (res && res.all_jobs && res.all_jobs.length > 0) {
          // Keep only jobs discovered within last 7 days
          const now = Date.now();
          const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
          const recentJobs = res.all_jobs.filter((j) => {
            if (!j || !j.discovered_at) return true;
            const t = new Date(j.discovered_at).getTime();
            return isNaN(t) || (now - t) < maxAgeMs;
          });
          const poolToUse = recentJobs.length > 0 ? recentJobs : res.all_jobs;
          setAllDiscoveredJobs(poolToUse);
          safeStorage.setItem('quickjob_discovered_all_jobs_v2', sanitizeJobsForCache(poolToUse));
          setJobsList((prev) => (prev.length === 0 ? poolToUse.slice(0, 20) : prev));
        }
      })
      .catch((err) => {
        errorLogger.warn('JonHunterJobPortal', `SQLite history fetch notice: ${err?.message || err}`);
      });
  }, []);

  // 2. Fresh Search Requisitions
  const executeFreshSearch = useCallback(
    async (
      query: string = searchQuery,
      location: string = selectedLocation,
      seniority: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager' = selectedSeniority,
      channel: 'all' | 'career_page' | 'linkedin' = selectedChannel,
      isAppend: boolean = false,
      profile: CandidateParsedProfile | null = resumeProfile,
      customSeen?: Set<string>,
      workMode: 'all' | 'remote' | 'hybrid' | 'onsite' = selectedWorkMode,
      skills: string[] = selectedSkills
    ) => {
      if (isAppend) {
        setIsAppending(true);
      } else {
        setSearching(true);
        setSearchError(null);
      }

      try {
        const currentSeenSet = customSeen || seenJobIds;
        const currentSeenArray = Array.from(currentSeenSet);
        const limit = 10;

        // Convert workMode for API
        const apiWorkMode =
          workMode === 'remote' ? 'remote_only' : workMode === 'all' ? 'remote_included' : workMode;

        const result = await searchInstantJobs(
          query,
          location,
          '',
          profile
            ? {
                name: profile.name,
                email: profile.email,
                phone: profile.phone,
                location: profile.location,
                total_experience_years: profile.total_experience_years,
                primary_domain: profile.primary_domain,
                target_roles: profile.target_roles,
                top_skills: profile.top_skills,
                raw_resume_text: profile.raw_resume_text,
                work_mode: apiWorkMode,
                open_to_relocation: true,
                notice_period: 'Immediate',
                skills: skills,
              }
            : null,
          limit,
          channel,
          currentSeenArray,
          isAppend ? batchOffset : 0,
          seniority,
          apiWorkMode,
          true,
          'Immediate',
          skills
        );

        setEngineOnline(true);
        setSearchError(null);
        const retrieved = result.jobs || [];

        const newSeen = new Set(currentSeenSet);
        retrieved.forEach((j) => {
          if (j.id) newSeen.add(j.id);
        });
        setSeenJobIds(newSeen);

        // Automatically save discovered jobs into Saved Opportunities collection & local cache
        const newlyDiscoveredIds = retrieved.map((j) => j.id).filter(Boolean);
        if (newlyDiscoveredIds.length > 0) {
          setSavedJobIds((prev) => {
            const next = Array.from(new Set([...prev, ...newlyDiscoveredIds]));
            safeStorage.setItem('quickjob_starred_job_ids_v2', next);
            return next;
          });
        }

        if (isAppend) {
          setJobsList((prev) => [...prev, ...retrieved]);
          setBatchOffset((prev) => prev + retrieved.length);
        } else {
          setJobsList(retrieved);
          setBatchOffset(retrieved.length);
        }

        setIsUsingOfflineCache(false);

        // Cache all discovered jobs safely
        setAllDiscoveredJobs((prev) => {
          const map = new Map(prev.map((j) => [j.id || j.application_url, j]));
          retrieved.forEach((j) => {
            const key = j.id || j.application_url;
            if (!map.has(key)) map.set(key, j);
          });
          const merged = Array.from(map.values());
          safeStorage.setItem('quickjob_discovered_all_jobs_v2', sanitizeJobsForCache(merged));
          return merged;
        });
      } catch (err: any) {
        errorLogger.error('JonHunterJobPortal.executeFreshSearch', err);

        // Immediate Zero-Failure Fallback: Direct Corporate ATS query
        try {
          const directJobs = await searchDirectCorporateAtsJobs(query, location, limit, currentSeenArray);
          if (directJobs && directJobs.length > 0) {
            setEngineOnline(true);
            setSearchError(null);
            setIsUsingOfflineCache(false);
            if (isAppend) {
              setJobsList((prev) => [...prev, ...directJobs]);
              setBatchOffset((prev) => prev + directJobs.length);
            } else {
              setJobsList(directJobs);
              setBatchOffset(directJobs.length);
            }
            toast.info('⚡ Live Corporate Feed Active: Direct verified employer requisitions loaded.');
            return;
          }
        } catch (directFail) {
          errorLogger.warn('JonHunterJobPortal', `Direct failover attempt: ${directFail}`);
        }

        setEngineOnline(false);
        const isNet = isNetworkError(err);
        const qClean = (query || '').trim();
        const friendlyMsg = getUserFriendlyErrorMessage(
          err,
          'Unable to connect to the Job Discovery Engine. Please check your network or verify port 5055 is active.'
        );

        // Graceful Local Offline Degradation: Query cached requisitions
        if (allDiscoveredJobs && allDiscoveredJobs.length > 0) {
          setIsUsingOfflineCache(true);
          const qWords = qClean.toLowerCase().split(/\s+/).filter(Boolean);

          const filtered = allDiscoveredJobs.filter((job) => {
            if (!job) return false;
            // Match location if user requested a specific city
            if (location && location !== 'All India (Remote & Nationwide)') {
              const jobLoc = (job.location || '').toLowerCase();
              const reqLoc = location.split(',')[0].toLowerCase();
              if (!jobLoc.includes(reqLoc)) return false;
            }
            // Match keywords precisely: all non-filler words must match title or skills
            if (qWords.length > 0) {
              const title = (job.job_title || '').toLowerCase();
              const comp = (job.company || '').toLowerCase();
              const skillsStr = (Array.isArray(job.key_skills) ? job.key_skills.join(' ') : '').toLowerCase();
              const titleAndSkills = `${title} ${comp} ${skillsStr}`;
              const fillers = new Set(['in', 'of', 'for', 'at', 'with', 'and', 'the', 'a', 'an', 'to']);
              const contentWords = qWords.filter((w) => !fillers.has(w));
              const wordsToCheck = contentWords.length > 0 ? contentWords : qWords;
              const matches = wordsToCheck.every((word) => titleAndSkills.includes(word));
              if (!matches) return false;
            }
            return true;
          });

          let fallbackList = filtered.slice(0, 20);
          if (fallbackList.length === 0 && qWords.length > 0) {
            // Relaxed keyword fallback: match core technical words from local verified cache
            const fillers = new Set(['in', 'of', 'for', 'at', 'with', 'and', 'the', 'a', 'an', 'to', 'lead', 'senior', 'junior', 'associate']);
            const techWords = qWords.filter((w) => !fillers.has(w));
            const wordsToSoftCheck = techWords.length > 0 ? techWords : qWords;
            const softFiltered = allDiscoveredJobs.filter((job) => {
              if (!job) return false;
              const text = `${job.job_title || ''} ${job.company || ''} ${Array.isArray(job.key_skills) ? job.key_skills.join(' ') : ''}`.toLowerCase();
              return wordsToSoftCheck.some((w) => text.includes(w));
            });
            fallbackList = softFiltered.slice(0, 20);
          }

          if (fallbackList.length > 0) {
            setJobsList(fallbackList);
            setSearchError(null);
            toast.warning(`Engine offline: Showing ${fallbackList.length} verified matching jobs from local archive.`);
          } else {
            // No offline matching jobs found for this specific query/location
            setJobsList([]);
            setSearchError({
              title: isNet ? 'Job Search Network Connection Error' : 'Job Search Service Unavailable',
              query: qClean || undefined,
              location: location !== 'All India (Remote & Nationwide)' ? location : undefined,
              reason: isNet
                ? 'Unable to reach the Job Discovery engine (Port 5055 / Cloud API). The server may be restarting or offline, and no matching requisitions were found in the local archive.'
                : friendlyMsg,
              isNetwork: isNet,
              timestamp: new Date().toLocaleTimeString(),
            });
            toast.error(friendlyMsg);
          }
        } else {
          setJobsList([]);
          setSearchError({
            title: isNet ? 'Job Search Network Connection Error' : 'Job Search Service Unavailable',
            query: qClean || undefined,
            location: location !== 'All India (Remote & Nationwide)' ? location : undefined,
            reason: isNet
              ? 'Unable to reach the Job Discovery engine (Port 5055 / Cloud API). Please check your internet connection or verify the server status.'
              : friendlyMsg,
            isNetwork: isNet,
            timestamp: new Date().toLocaleTimeString(),
          });
          toast.error(friendlyMsg);
        }
      } finally {
        setSearching(false);
        setIsAppending(false);
      }
    },
    [
      searchQuery,
      selectedLocation,
      selectedSeniority,
      selectedChannel,
      resumeProfile,
      seenJobIds,
      batchOffset,
      selectedWorkMode,
      selectedSkills,
    ]
  );

  // Initial load
  useEffect(() => {
    verifyEngine()
      .then(() => {
        executeFreshSearch('', 'All India (Remote & Nationwide)', 'all', 'all', false).catch((err) => {
          errorLogger.warn('JonHunterJobPortal.initialSearch', err);
        });
      })
      .catch((err) => {
        errorLogger.warn('JonHunterJobPortal.verifyEngine', err);
        executeFreshSearch('', 'All India (Remote & Nationwide)', 'all', 'all', false).catch(() => {});
      });
  }, []);

  // Suggested skills
  const suggestedSkills = useMemo(() => {
    return getSuggestedSkillsForRole(searchQuery);
  }, [searchQuery]);

  // Handlers for Filters - in-memory client-side filtering with smooth middle loader feedback
  const triggerFilterTransition = useCallback(() => {
    setIsFiltering(true);
    const timer = setTimeout(() => {
      setIsFiltering(false);
    }, 280);
    return () => clearTimeout(timer);
  }, []);

  const handleLocationChange = (loc: string) => {
    setSelectedLocation(loc);
    triggerFilterTransition();
  };

  const handleSenioritySelect = (seniority: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager') => {
    setSelectedSeniority(seniority);
    triggerFilterTransition();
  };

  const handleChannelChange = (channel: 'all' | 'career_page' | 'linkedin') => {
    setSelectedChannel(channel);
    triggerFilterTransition();
  };

  const handleWorkModeChange = (wm: 'all' | 'remote' | 'hybrid' | 'onsite') => {
    setSelectedWorkMode(wm);
    triggerFilterTransition();
  };

  const handleToggleSkill = (skill: string) => {
    setSelectedSkills((prev) =>
      prev.includes(skill) ? prev.filter((s) => s !== skill) : [...prev, skill]
    );
    triggerFilterTransition();
  };

  const handleMinAtsScoreChange = (score: 'all' | '70' | '80' | '85') => {
    setMinAtsScoreFilter(score);
    triggerFilterTransition();
  };

  const isSearchProcessing = (searching && !isAppending) || isFiltering;

  // Explicit user input: Clicking "Search Jobs" in Hero executes fresh engine search
  const handleManualSearch = (queryOverride?: string) => {
    const activeQuery = typeof queryOverride === 'string' ? queryOverride : searchQuery;
    setSeenJobIds(new Set());
    setBatchOffset(0);
    setSearchError(null);
    executeFreshSearch(
      activeQuery,
      selectedLocation,
      selectedSeniority,
      selectedChannel,
      false,
      resumeProfile,
      new Set(),
      selectedWorkMode,
      selectedSkills
    );
  };

  // Quick search pill suggestion handler
  const handleQuickSearchSuggestion = (term: string) => {
    setSearchQuery(term);
    setSearchError(null);
    setSeenJobIds(new Set());
    setBatchOffset(0);
    executeFreshSearch(
      term,
      selectedLocation,
      selectedSeniority,
      selectedChannel,
      false,
      resumeProfile,
      new Set(),
      selectedWorkMode,
      selectedSkills
    );
  };

  // Explicit user input: Clicking "Load 5 More" appends fresh jobs
  const handleLoadMore = () => {
    executeFreshSearch(
      searchQuery,
      selectedLocation,
      selectedSeniority,
      selectedChannel,
      true,
      resumeProfile,
      seenJobIds,
      selectedWorkMode,
      selectedSkills
    );
  };

  // Auto-load permanently saved user profiles on mount (Zero-repeat LLM cost)
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoadingProfiles(true);
    fetchSavedProfiles(token)
      .then(({ profiles, activeProfile }) => {
        if (cancelled) return;
        setSavedProfiles(profiles);
        if (activeProfile && !resumeProfile) {
          setResumeProfile(activeProfile as unknown as CandidateParsedProfile);
          setResumeFileName(activeProfile.file_name || `${activeProfile.name}.pdf`);
          if (activeProfile.top_skills?.length) {
            setSelectedSkills(activeProfile.top_skills);
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingProfiles(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  // Resume Upload Handler (Parses ONCE with AI & saves permanently to DB)
  const handleFileUpload = async (file: File) => {
    setParsingResume(true);
    setResumeFileName(file.name);
    try {
      let parsedProf: CandidateParsedProfile;
      if (token) {
        try {
          const { profile: savedProf, parser } = await uploadAndSaveProfile(file, token);
          if (savedProf && savedProf.id) {
            parsedProf = savedProf as unknown as CandidateParsedProfile;
            setSavedProfiles((prev) => [
              savedProf,
              ...prev.filter((p) => p && p.id !== savedProf.id).map((p) => ({ ...p, is_active: false })),
            ]);
            toast.success(`Profile saved (${parser}): ${parsedProf.name}`);
          } else {
            const { profile } = await parseCandidateResume(file);
            parsedProf = profile;
            toast.success(`Resume scanned: ${parsedProf.name} (${parsedProf.total_experience_years || 0} yrs exp)`);
          }
        } catch {
          const { profile } = await parseCandidateResume(file);
          parsedProf = profile;
          toast.success(`Resume scanned: ${parsedProf.name} (${parsedProf.total_experience_years || 0} yrs exp)`);
        }
      } else {
        const { profile } = await parseCandidateResume(file);
        parsedProf = profile;
        toast.success(`Resume scanned: ${parsedProf.name} (${parsedProf.total_experience_years || 0} yrs exp)`);
      }
      setResumeProfile(parsedProf);

      if (parsedProf.target_roles && parsedProf.target_roles.length > 0 && !searchQuery) {
        setSearchQuery(parsedProf.target_roles[0]);
      }

      const extractedSkills = parsedProf.top_skills || [];
      setSelectedSkills(extractedSkills);

      await executeFreshSearch(
        parsedProf.target_roles?.[0] || searchQuery,
        selectedLocation,
        selectedSeniority,
        selectedChannel,
        false,
        parsedProf,
        undefined,
        selectedWorkMode,
        extractedSkills
      );
      if (parsedProf.raw_resume_text) {
        handleRunAiAtsMatching(parsedProf);
      }
    } catch (err: any) {
      toast.error(`Resume parsing failed: ${err.message}`);
    } finally {
      setParsingResume(false);
    }
  };

  const handleActivateAndSearch = async (profile: SavedUserProfile) => {
    try {
      if (token && !profile.is_active) {
        await activateSavedProfile(profile.id, token);
      }
      setSavedProfiles((prev) =>
        prev.map((p) => ({ ...p, is_active: p.id === profile.id }))
      );
      const prof = profile as unknown as CandidateParsedProfile;
      setResumeProfile(prof);
      setResumeFileName(profile.file_name || `${profile.name}.pdf`);
      const skills = profile.top_skills || [];
      setSelectedSkills(skills);
      const roleQuery = profile.target_roles?.[0] || searchQuery;
      if (roleQuery) setSearchQuery(roleQuery);
      setActiveNavTab('discover');
      toast.success(`Active profile: ${profile.name} (0 LLM cost)`);
      await executeFreshSearch(
        roleQuery,
        selectedLocation,
        selectedSeniority,
        selectedChannel,
        false,
        prof,
        undefined,
        selectedWorkMode,
        skills
      );
    } catch (err: any) {
      toast.error(err?.message || 'Could not switch profile.');
    }
  };

  const handleDeleteSavedProfile = async (profileId: number) => {
    if (!token) return;
    try {
      const { activeProfile, profiles } = await deleteSavedProfile(profileId, token);
      setSavedProfiles(profiles);
      if (activeProfile) {
        setResumeProfile(activeProfile as unknown as CandidateParsedProfile);
        setResumeFileName(activeProfile.file_name || `${activeProfile.name}.pdf`);
        setSelectedSkills(activeProfile.top_skills || []);
      } else {
        setResumeProfile(null);
        setResumeFileName('');
        setSelectedSkills([]);
      }
      toast.success('Profile deleted permanently.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not delete profile.');
    }
  };

  const handleRunAiAtsMatching = async (profileOverride?: CandidateParsedProfile | null) => {
    const prof = profileOverride || resumeProfile;
    const rawText = prof?.raw_resume_text || prof?.summary || '';
    if (!rawText || rawText.trim().length < 40) {
      toast.info('Please upload your resume first to run Gemini AI ATS matching.');
      return;
    }

    const pool = (jobsList.length > 0 ? jobsList : allDiscoveredJobs).slice(0, 15);
    if (pool.length === 0) {
      toast.info('No jobs loaded yet to score.');
      return;
    }

    setAiMatchingJobs(true);
    try {
      const { model, matches } = await scoreJobsWithGeminiAts(
        rawText,
        pool.map((j) => ({
          id: j.id,
          title: j.job_title,
          company: (j as any).company || j.company_name || '',
          location: j.location,
          skills: j.required_skills || [],
          description: j.job_description || '',
        }))
      );

      const applyScores = (list: DiscoveredJobItem[]) =>
        list
          .map((job) => {
            const m = matches[job.id];
            if (!m) return job;
            return {
              ...job,
              ats_score: m.ats_score,
              matched_skills: m.matched_skills,
              missing_skills: m.missing_skills,
              match_rationale: m.match_reason,
            };
          })
          .sort((a, b) => (b.ats_score || 0) - (a.ats_score || 0));

      setJobsList((prev) => applyScores(prev));
      setAllDiscoveredJobs((prev) => applyScores(prev));
      toast.success(`Gemini AI scored ${Object.keys(matches).length} jobs (${model})`);
    } catch (err: any) {
      toast.error(err?.message || 'AI ATS matching failed.');
    } finally {
      setAiMatchingJobs(false);
    }
  };

  const handleExportJobsExcel = async () => {
    let exportList = (displayedJobsList.length > 0 ? displayedJobsList : allCombinedJobs).slice(0, 25);
    if (exportList.length === 0) {
      toast.info('No jobs available to export.');
      return;
    }
    setExportingExcel(true);
    try {
      // Auto-run Gemini AI ATS scoring if resume is loaded and jobs lack AI rationale
      const rawText = resumeProfile?.raw_resume_text || resumeProfile?.summary || '';
      const needsAi = rawText.length >= 40 && exportList.some((j) => !(j as any).match_rationale);
      if (needsAi) {
        try {
          const { matches } = await scoreJobsWithGeminiAts(
            rawText,
            exportList.slice(0, 20).map((j) => ({
              id: j.id,
              title: j.job_title,
              company: (j as any).company || j.company_name || '',
              location: j.location,
              skills: j.required_skills || [],
              description: j.job_description || '',
            }))
          );
          exportList = exportList.map((j) => {
            const m = matches[j.id];
            return m
              ? {
                  ...j,
                  ats_score: m.ats_score,
                  matched_skills: m.matched_skills,
                  missing_skills: m.missing_skills,
                  match_rationale: m.match_reason,
                }
              : j;
          });
        } catch (aiErr) {
          console.warn('Auto AI ATS scoring before Excel export failed:', aiErr);
        }
      }

      await exportMatchedJobsExcel(
        exportList.map((j) => ({
          id: j.id,
          title: j.job_title,
          company: (j as any).company || j.company_name || '',
          location: j.location,
          ats_score: j.ats_score ?? 0,
          matched_skills: (j as any).matched_skills || j.required_skills || (j as any).key_skills || [],
          missing_skills: (j as any).missing_skills || [],
          match_reason: (j as any).match_rationale || '',
          description: j.job_description || '',
          apply_url: (j as any).application_url || j.apply_url || (j as any).career_url || (j as any).job_url || (j as any).url || '',
        })),
        resumeProfile?.name || '',
        resumeProfile?.summary || ''
      );
      toast.success(`Exported ${exportList.length} matched jobs to Excel (.xlsx)`);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to export Excel workbook.');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleClearResume = () => {
    setResumeProfile(null);
    setResumeFileName('');
    setMinAtsScoreFilter('all');
    toast.info('Resume cleared. Showing standard verified jobs view.');
    executeFreshSearch(searchQuery, selectedLocation, selectedSeniority, selectedChannel, false, null);
  };

  // Star / Bookmark Job
  const handleToggleStar = (job: DiscoveredJobItem) => {
    const jobId = job.id;
    setSavedJobIds((prev) => {
      const next = prev.includes(jobId) ? prev.filter((id) => id !== jobId) : [...prev, jobId];
      safeStorage.setItem('quickjob_starred_job_ids_v2', next);
      if (prev.includes(jobId)) {
        toast.info('Removed from saved jobs');
      } else {
        toast.success('Job saved to your collection ⭐');
      }
      return next;
    });
  };

  // Toggle Status (Not Applied <-> Applied)
  const handleToggleStatus = async (job: DiscoveredJobItem) => {
    const nextStatus = job.status === 'Applied' ? 'Not Applied' : 'Applied';
    const remark = job.remarks || '';

    try {
      await updateJobStatus(candidateEmail, job.id, nextStatus as any, remark);
      setJobsList((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus, remarks: remark } : j))
      );
      setAllDiscoveredJobs((prev) => {
        const updated = prev.map((j) => (j.id === job.id ? { ...j, status: nextStatus, remarks: remark } : j));
        safeStorage.setItem('quickjob_discovered_all_jobs_v2', sanitizeJobsForCache(updated));
        return updated;
      });
      toast.success(`Job marked as ${nextStatus}`);
    } catch (err: any) {
      toast.error(`Failed to update status: ${err.message}`);
    }
  };

  // Save Remarks
  const handleSaveRemark = async (job: DiscoveredJobItem, remarkText: string) => {
    const currentStatus = job.status || 'Not Applied';
    try {
      await updateJobStatus(candidateEmail, job.id, currentStatus as any, remarkText);
      setJobsList((prev) =>
        prev.map((j) => (j.id === job.id ? { ...j, remarks: remarkText } : j))
      );
      setAllDiscoveredJobs((prev) => {
        const updated = prev.map((j) => (j.id === job.id ? { ...j, remarks: remarkText } : j));
        safeStorage.setItem('quickjob_discovered_all_jobs_v2', sanitizeJobsForCache(updated));
        return updated;
      });
      toast.success('Note saved successfully');
    } catch {
      toast.error('Failed to save note');
    }
  };

  // View Details Modal Trigger
  const handleViewDetail = (job: DiscoveredJobItem) => {
    setSelectedJobForDetail({
      id: job.id || `JOB-${Date.now()}`,
      title: job.job_title || 'Consulting Role',
      company: job.company || 'Enterprise Partner',
      location: job.location || 'All India',
      jobType: job.job_type || 'Full-time',
      salary: job.salary || 'Competitive',
      experience: job.experience_required || '3-6 Years',
      description: job.job_description || '',
      skills: Array.isArray(job.key_skills) ? job.key_skills : [],
      applicationUrl: job.application_url || '',
      matchScore: resumeProfile ? job.ats_score : undefined,
      ats_score: resumeProfile ? job.ats_score : undefined,
      matched_skills: Array.isArray((job as any).matched_skills) ? (job as any).matched_skills : [],
      missing_skills: Array.isArray((job as any).missing_skills) ? (job as any).missing_skills : [],
      experience_fit_text: (job as any).experience_fit_text || '',
      connections: Array.isArray(job.connections) ? job.connections : [],
      discoveredAt: job.discovered_at || '',
    });
  };

  const handleOpenApplicationModal = (job: DiscoveredJobItem | JobDetailData) => {
    if (!job) return;
    setSelectedJobForDetail(null);
    const title = ('job_title' in job ? job.job_title : (job as any).title) || 'Consulting Role';
    const skills = ('key_skills' in job ? job.key_skills : (job as any).skills) || [];
    const description = ('job_description' in job ? job.job_description : (job as any).description) || '';
    const experience = ('experience_required' in job ? job.experience_required : (job as any).experience) || '3-6 Years';
    const applicationUrl = ('application_url' in job ? job.application_url : (job as any).applicationUrl) || '';
    setSelectedJobForApplication({
      id: job.id || `JOB-${Date.now()}`,
      title,
      company: job.company || 'Enterprise Partner',
      location: job.location || 'All India',
      salary: job.salary || 'Competitive / Consulting Band',
      skills: Array.isArray(skills) ? skills : [],
      description,
      experience,
      applicationUrl,
    } as any);
  };

  // Apply Now handler - Supports direct external apply mode or modal flow via JSON config
  const handleApplyNow = (job: DiscoveredJobItem | JobDetailData) => {
    if (!job) return;

    // Check JSON config: default to bypassing application modal (direct apply) unless explicitly set to false
    const shouldBypassModal = discoveryFiltersConfig?.bypassApplicationModal !== false;

    if (shouldBypassModal) {
      const rawUrl =
        (job as any).application_url ||
        (job as any).applicationUrl ||
        (job as any).job_url ||
        (job as any).jobUrl ||
        (job as any).url ||
        (job as any).link ||
        '';

      const companyName = ('company' in job ? job.company : (job as any).company) || 'Enterprise Partner';

      if (rawUrl && typeof rawUrl === 'string' && rawUrl.trim().length > 0) {
        openExternalJobLink(rawUrl, companyName);
        return;
      } else {
        toast.info('Direct application link not available for this role.');
      }
      return;
    }

    handleOpenApplicationModal(job);
  };

  // Send selected role to Gemini AI Resume Optimizer Studio
  const handleOptimizeForJob = (job: DiscoveredJobItem | JobDetailData) => {
    if (!job) return;
    const title = ('job_title' in job ? job.job_title : (job as JobDetailData).title) || 'Target Role';
    const company = job.company || '';
    const rawDesc = ('job_description' in job ? job.job_description : (job as JobDetailData).description) || '';
    const skills = ('key_skills' in job ? job.key_skills : (job as JobDetailData).skills) || [];
    const location = job.location || '';
    const experience = ('experience_required' in job ? job.experience_required : (job as JobDetailData).experience) || '';

    const structuredSections: string[] = [
      `Role: ${title}${company ? ` at ${company}` : ''}`,
      location ? `Location: ${location}` : '',
      experience ? `Experience: ${experience}` : '',
      Array.isArray(skills) && skills.length > 0 ? `Required Skills: ${skills.join(', ')}` : '',
      rawDesc.trim() ? `\nRole Description:\n${rawDesc.trim()}` : '',
    ].filter(Boolean);

    setOptimizerPrefill({
      jobTitle: title,
      company,
      jobDescription: structuredSections.join('\n'),
      jobId: job.id,
    });
    setActiveNavTab('resume_optimizer');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchError(null);
    setSearchQuery('');
    setSelectedLocation('All India (Remote & Nationwide)');
    setSelectedSeniority('all');
    setSelectedChannel('all');
    setSelectedWorkMode('all');
    setSelectedSkills([]);
    setMinAtsScoreFilter('all');
    setShowOnlySaved(false);
    executeFreshSearch('', 'All India (Remote & Nationwide)', 'all', 'all', false, resumeProfile, undefined, 'all', []);
    toast.success('Filters reset to default.');
  };

  // Reset seen history
  const handleResetSeenHistory = () => {
    if (window.confirm('Reset seen requisition history? This will clear duplicate exclusions so you can explore all fresh postings again.')) {
      setSeenJobIds(new Set());
      setBatchOffset(0);
      executeFreshSearch(
        searchQuery,
        selectedLocation,
        selectedSeniority,
        selectedChannel,
        false,
        resumeProfile,
        new Set()
      );
      toast.success('Seen history reset. Reloading fresh requisitions.');
    }
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (searchQuery) count++;
    if (selectedLocation !== 'All India (Remote & Nationwide)') count++;
    if (selectedSeniority !== 'all') count++;
    if (selectedChannel !== 'all') count++;
    if (selectedWorkMode !== 'all') count++;
    if (selectedSkills.length > 0) count += selectedSkills.length;
    if (minAtsScoreFilter !== 'all') count++;
    if (showOnlySaved) count++;
    return count;
  }, [
    searchQuery,
    selectedLocation,
    selectedSeniority,
    selectedChannel,
    selectedWorkMode,
    selectedSkills,
    minAtsScoreFilter,
    showOnlySaved,
  ]);

  const displayedJobsList = useMemo(() => {
    // If a search error is active, suppress displayed jobs to allow Error Card to take prominence
    if (searchError) {
      return [];
    }

    const qClean = (searchQuery || '').trim().toLowerCase();

    // Determine initial candidate list from either active jobsList or archive pool
    let list: DiscoveredJobItem[] = [];
    const pool = jobsList.length > 0 ? jobsList : allDiscoveredJobs;

    if (qClean) {
      const qWords = qClean.split(/\s+/).filter((w) => w.length > 1);
      // Strictly filter candidate jobs by search relevance
      list = pool.filter((j) => {
        if (!j) return false;
        const t = (j.job_title || '').toLowerCase();
        const d = (j.job_description || '').toLowerCase();
        const c = (j.company || '').toLowerCase();
        const s = (Array.isArray(j.key_skills) ? j.key_skills.join(' ') : '').toLowerCase();
        const haystack = `${t} ${c} ${s} ${d}`;

        // Exact match in title, company or skills
        if (t.includes(qClean) || c.includes(qClean) || s.includes(qClean)) return true;
        // Or all words match anywhere
        if (qWords.length > 0 && qWords.every((w) => haystack.includes(w))) return true;
        // Or any keyword matches title or skills
        if (qWords.length > 0 && qWords.some((w) => t.includes(w) || s.includes(w))) return true;

        return false;
      });

      // Sort by relevance (exact title > title word > skills > description)
      list = [...list].sort((a, b) => {
        const aTitle = (a.job_title || '').toLowerCase();
        const bTitle = (b.job_title || '').toLowerCase();
        const aSkills = (Array.isArray(a.key_skills) ? a.key_skills.join(' ') : '').toLowerCase();
        const bSkills = (Array.isArray(b.key_skills) ? b.key_skills.join(' ') : '').toLowerCase();

        const getScore = (title: string, skills: string) => {
          if (title.includes(qClean)) return 100;
          if (skills.includes(qClean)) return 75;
          let score = 0;
          qWords.forEach((w) => {
            if (title.includes(w)) score += 20;
            if (skills.includes(w)) score += 10;
          });
          return score;
        };

        return getScore(bTitle, bSkills) - getScore(aTitle, aSkills);
      });
    } else {
      list = jobsList.length > 0 ? jobsList : allDiscoveredJobs.slice(0, 20);
    }

    // 1. Saved Filter
    if (showOnlySaved) {
      const savedSet = new Set(savedJobIds);
      const combined = [...jobsList, ...allDiscoveredJobs];
      const map = new Map<string, DiscoveredJobItem>();
      combined.forEach((j) => {
        if (j?.id && savedSet.has(j.id) && !map.has(j.id)) {
          map.set(j.id, j);
        }
      });
      list = Array.from(map.values());
    }

    // 2. Channel Filter
    if (selectedChannel === 'career_page') {
      list = list.filter((j) => {
        const src = (j.source_type || j.apply_type || '').toLowerCase();
        return src.includes('career') || src.includes('company');
      });
    } else if (selectedChannel === 'linkedin') {
      list = list.filter((j) => {
        const src = (j.source_type || j.apply_type || '').toLowerCase();
        return src.includes('linkedin');
      });
    }

    // 3. Work Mode Filter
    if (selectedWorkMode === 'remote') {
      list = list.filter((j) => (j.location || '').toLowerCase().includes('remote') || (j.job_type || '').toLowerCase().includes('remote'));
    } else if (selectedWorkMode === 'hybrid') {
      list = list.filter((j) => (j.location || '').toLowerCase().includes('hybrid') || (j.job_type || '').toLowerCase().includes('hybrid'));
    } else if (selectedWorkMode === 'onsite') {
      list = list.filter((j) => !(j.location || '').toLowerCase().includes('remote'));
    }

    // 4. Seniority Filter
    if (selectedSeniority !== 'all') {
      list = list.filter((j) => {
        const sen = (j.seniority || '').toLowerCase();
        const exp = (j.experience || '').toLowerCase();
        if (selectedSeniority === 'intermediate') {
          return sen.includes('intermediate') || sen.includes('mid') || exp.includes('2') || exp.includes('3') || exp.includes('4') || exp.includes('5');
        }
        if (selectedSeniority === 'senior') {
          return sen.includes('senior') || exp.includes('5') || exp.includes('6') || exp.includes('7') || exp.includes('8');
        }
        if (selectedSeniority === 'lead') {
          return sen.includes('lead') || sen.includes('principal') || sen.includes('staff') || exp.includes('8') || exp.includes('10');
        }
        if (selectedSeniority === 'manager') {
          return sen.includes('manager') || sen.includes('director') || exp.includes('12') || exp.includes('15');
        }
        return true;
      });
    }

    // 5. Location Filter
    if (selectedLocation && selectedLocation !== 'All India (Remote & Nationwide)') {
      const targetLoc = selectedLocation.split(',')[0].toLowerCase().trim();
      list = list.filter((j) => {
        const loc = (j.location || '').toLowerCase();
        return loc.includes(targetLoc);
      });
    }

    // 6. Skills Filter
    if (selectedSkills.length > 0) {
      list = list.filter((j) => {
        const jobSkills = Array.isArray(j.key_skills) ? j.key_skills.map((s) => s.toLowerCase()) : [];
        const fullDesc = (j.job_description || j.job_title || '').toLowerCase();
        return selectedSkills.some((s) => jobSkills.includes(s.toLowerCase()) || fullDesc.includes(s.toLowerCase()));
      });
    }

    // 7. Resume-Based Recommendation Sorting & ATS Score Filter
    if (resumeProfile) {
      list = [...list].sort((a, b) => {
        const scoreB = b.ats_score ?? (b as any).match_score ?? 0;
        const scoreA = a.ats_score ?? (a as any).match_score ?? 0;
        return scoreB - scoreA;
      });
      if (minAtsScoreFilter !== 'all') {
        const minThreshold = parseInt(minAtsScoreFilter, 10);
        list = list.filter((j) => ((j.ats_score ?? (j as any).match_score ?? 0) >= minThreshold));
      }
    }
    return list;
  }, [
    jobsList,
    allDiscoveredJobs,
    searchQuery,
    showOnlySaved,
    savedJobIds,
    selectedChannel,
    selectedWorkMode,
    selectedSeniority,
    selectedLocation,
    selectedSkills,
    resumeProfile,
    minAtsScoreFilter,
    searchError,
  ]);

  const allCombinedJobs = useMemo(() => {
    const map = new Map<string, DiscoveredJobItem>();
    allDiscoveredJobs.forEach((j) => {
      if (j?.id) map.set(j.id, j);
    });
    jobsList.forEach((j) => {
      if (j?.id && !map.has(j.id)) map.set(j.id, j);
    });
    const combined = Array.from(map.values());
    // Sort latest to oldest
    combined.sort((a, b) => {
      const dateA = a.discovered_at ? new Date(a.discovered_at).getTime() : 0;
      const dateB = b.discovered_at ? new Date(b.discovered_at).getTime() : 0;
      if (dateB !== dateA) return dateB - dateA;
      return String(b.id || '').localeCompare(String(a.id || ''));
    });
    return combined;
  }, [allDiscoveredJobs, jobsList]);

  const appliedCount = useMemo(() => {
    return allDiscoveredJobs.filter((j) => j.status === 'Applied').length;
  }, [allDiscoveredJobs]);

  const theme = getActiveTheme();

  useEffect(() => {
    onActiveTabChange?.(activeNavTab);
  }, [activeNavTab, onActiveTabChange]);

  useEffect(() => {
    onResumeProfileSync?.(resumeProfile);
  }, [resumeProfile, onResumeProfileSync]);

  useEffect(() => {
    const handleAgentWorkspaceCommand = (event: Event) => {
      const detail = (event as CustomEvent<{
        type?: string;
        target?: string;
        payload?: Record<string, any>;
      }>).detail;
      if (!detail || !detail.type) return;

      if (detail.type === 'switch_workspace_tab' && detail.target) {
        setActiveNavTab(detail.target as JonHunterNavTab);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (detail.type === 'apply_discover_filters') {
        const p = detail.payload || {};
        const nextQuery = typeof p.query === 'string' ? p.query : detail.target || searchQuery;
        const nextLocation = typeof p.location === 'string' && p.location ? p.location : selectedLocation;
        const rawMode = String(p.workMode || selectedWorkMode).toLowerCase();
        const nextWorkMode: 'all' | 'remote' | 'hybrid' | 'onsite' =
          rawMode.includes('remote_only') || rawMode === 'remote'
            ? 'remote'
            : rawMode === 'hybrid'
            ? 'hybrid'
            : rawMode === 'onsite'
            ? 'onsite'
            : 'all';
        const nextSkills = Array.isArray(p.skills) ? p.skills.map(String) : selectedSkills;

        setActiveNavTab('discover');
        setSearchQuery(nextQuery);
        setSelectedLocation(nextLocation);
        setSelectedWorkMode(nextWorkMode);
        if (nextSkills.length > 0) {
          setSelectedSkills(nextSkills);
        }
        void executeFreshSearch(
          nextQuery,
          nextLocation,
          selectedSeniority,
          selectedChannel,
          false,
          resumeProfile,
          undefined,
          nextWorkMode,
          nextSkills,
        );
      } else if (detail.type === 'tailor_job' && detail.payload?.job) {
        handleOptimizeForJob(detail.payload.job);
      }
    };

    window.addEventListener('quickjob:workspace-command', handleAgentWorkspaceCommand as EventListener);
    return () => {
      window.removeEventListener('quickjob:workspace-command', handleAgentWorkspaceCommand as EventListener);
    };
  }, [
    searchQuery,
    selectedLocation,
    selectedWorkMode,
    selectedSkills,
    selectedSeniority,
    selectedChannel,
    resumeProfile,
    executeFreshSearch,
  ]);

  return (
    <div
      className="qj-workspace min-h-screen flex flex-col lg:flex-row antialiased relative bg-[#0D0C14]"
      data-qj-theme={themeId}
    >
      {/* 1. Left Workspace Sidebar */}
      <WorkspaceSidebar
        activeTab={activeNavTab}
        onTabChange={setActiveNavTab}
        matchedCount={allCombinedJobs.length}
        savedCount={savedJobIds.length}
        archiveCount={allDiscoveredJobs.length}
        resumeFileName={resumeFileName}
        resumeSkillCount={resumeProfile?.skills?.length || 0}
        onUploadResumeClick={() => setActiveNavTab('profiles')}
        onNavigateHome={onNavigateHome}
        onSignOut={onNavigateSignIn}
        engineOnline={engineOnline}
        themeId={themeId}
        onChangeTheme={onChangeTheme}
      />

      {/* 2. Main Workspace Content */}
      <div className="flex-1 min-w-0 flex flex-col">
      {activeNavTab === 'discover' && (
        <main>
          {/* Hero Section */}
          <JonHunterHero
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            selectedLocation={selectedLocation}
            onLocationChange={handleLocationChange}
            selectedSeniority={selectedSeniority}
            onSeniorityChange={handleSenioritySelect}
            locationsList={availableLocations}
            onExecuteSearch={handleManualSearch}
            isSearching={searching && !isAppending}
            onOpenResumeOptimizer={() => {
              setActiveNavTab('resume_optimizer');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />

          {/* Recommendations ("Jobs we think you'll love") - Controlled by discoveryFilters.json */}
          {discoveryFiltersConfig?.showRecommendationsSection && (
            <div id="recommended-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <RecommendedJobsSection
                onApplyRoleToSearch={(role, seniority) => {
                  setSearchQuery(role);
                  if (seniority) setSelectedSeniority(seniority);
                  executeFreshSearch(
                    role,
                    selectedLocation,
                    seniority || selectedSeniority,
                    selectedChannel,
                    false
                  );
                  const el = document.getElementById('search-results-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                onSelectJobForDetail={handleViewDetail}
                savedJobIds={savedJobIds}
                onToggleStar={handleToggleStar}
              />
            </div>
          )}

          {/* Main Discovery Results Workspace (2-Column Executive Outlet) */}
          <div id="search-results-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-16">
            {/* Mobile Filter Toggle */}
            <div className="lg:hidden mb-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowMobileFilters((prev) => !prev)}
                className="px-4 py-2.5 rounded-xl bg-[#141418] border border-white/[0.1] text-xs font-bold text-white flex items-center gap-2 cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>{showMobileFilters ? 'Hide Filters' : 'Filters & Skills'}</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#8B5CF6] text-white text-[10px]">
                    {activeFilterCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveNavTab('resume_optimizer');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="px-4 py-2.5 rounded-xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 text-xs font-semibold text-[#C4B5FD] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#A78BFA]" />
                <span>Resume Studio</span>
              </button>
            </div>

            {showMobileFilters && (
              <div className="lg:hidden mb-5">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">Refine Search</span>
                  <button
                    type="button"
                    onClick={() => setShowMobileFilters(false)}
                    className="p-1.5 rounded-lg bg-[#141418] text-zinc-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <FiltersSidebar
                  selectedChannel={selectedChannel}
                  onChannelChange={handleChannelChange}
                  selectedSeniority={selectedSeniority}
                  onSeniorityChange={handleSenioritySelect}
                  selectedWorkMode={selectedWorkMode}
                  onWorkModeChange={handleWorkModeChange}
                  minAtsScoreFilter={minAtsScoreFilter}
                  onMinAtsScoreChange={handleMinAtsScoreChange}
                  selectedSkills={selectedSkills}
                  suggestedSkills={suggestedSkills}
                  onToggleSkill={handleToggleSkill}
                  onResetFilters={handleResetFilters}
                  totalFilteredCount={displayedJobsList.length}
                  totalDiscoveredCount={allDiscoveredJobs.length > 0 ? allDiscoveredJobs.length : 1500}
                  savedCount={savedJobIds.length}
                  appliedCount={appliedCount}
                  showOnlySaved={showOnlySaved}
                  hasResume={!!resumeProfile}
                  resumeProfile={resumeProfile}
                  resumeFileName={resumeFileName}
                  isParsingResume={parsingResume}
                  onResumeUpload={handleFileUpload}
                  onClearResume={handleClearResume}
                  onOpenOptimizer={() => {
                    setActiveNavTab('resume_optimizer');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onToggleShowSaved={() => setShowOnlySaved((prev) => !prev)}
                  onShowAllJobs={() => setActiveNavTab('archive')}
                  onNavigateTracker={onNavigateTracker}
                />
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 items-start">
              {/* Desktop Sticky Filters Rail */}
              <div className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-20">
                <FiltersSidebar
                  selectedChannel={selectedChannel}
                  onChannelChange={handleChannelChange}
                  selectedSeniority={selectedSeniority}
                  onSeniorityChange={handleSenioritySelect}
                  selectedWorkMode={selectedWorkMode}
                  onWorkModeChange={handleWorkModeChange}
                  minAtsScoreFilter={minAtsScoreFilter}
                  onMinAtsScoreChange={handleMinAtsScoreChange}
                  selectedSkills={selectedSkills}
                  suggestedSkills={suggestedSkills}
                  onToggleSkill={handleToggleSkill}
                  onResetFilters={handleResetFilters}
                  totalFilteredCount={displayedJobsList.length}
                  totalDiscoveredCount={allDiscoveredJobs.length > 0 ? allDiscoveredJobs.length : 1500}
                  savedCount={savedJobIds.length}
                  appliedCount={appliedCount}
                  showOnlySaved={showOnlySaved}
                  hasResume={!!resumeProfile}
                  resumeProfile={resumeProfile}
                  resumeFileName={resumeFileName}
                  isParsingResume={parsingResume}
                  onResumeUpload={handleFileUpload}
                  onClearResume={handleClearResume}
                  onOpenOptimizer={() => {
                    setActiveNavTab('resume_optimizer');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  onToggleShowSaved={() => setShowOnlySaved((prev) => !prev)}
                  onShowAllJobs={() => setActiveNavTab('archive')}
                  onNavigateTracker={onNavigateTracker}
                />
              </div>

              {/* Right Main Results Column */}
              <div
                className={`lg:col-span-8 xl:col-span-9 space-y-5 relative transition-all duration-200 ${
                  isSearchProcessing ? 'cursor-wait select-none' : ''
                }`}
                style={isSearchProcessing ? { cursor: 'wait' } : undefined}
              >
                {/* Resume ATS Scanner Banner */}
                <ResumeAtsBanner
                  resumeProfile={resumeProfile}
                  resumeFileName={resumeFileName}
                  isParsing={parsingResume}
                  onFileUpload={handleFileUpload}
                  onClearResume={handleClearResume}
                  onOpenOptimizer={() => {
                    setActiveNavTab('resume_optimizer');
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                />

                {/* Results Header Toolbar (High Contrast, Clean Layout) */}
                <div className={`${theme.cardClass} rounded-2xl ${theme.cardBorderClass} p-4 sm:p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4`}>
                  <div>
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-white">
                        {isSearchProcessing && !isAppending
                          ? 'Searching Opportunities...'
                          : showOnlySaved
                          ? `Saved Opportunities (${displayedJobsList.length})`
                          : displayedJobsList.length > 0
                          ? `Showing 1 - ${displayedJobsList.length} verified opportunities`
                          : 'Job Search Results'}
                      </h2>
                      {isSearchProcessing && !isAppending ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/30 flex items-center gap-1.5 animate-pulse">
                          <Loader2 className="w-3 h-3 animate-spin text-[#A78BFA]" />
                          <span>Scanning Engine</span>
                        </span>
                      ) : activeFilterCount > 0 ? (
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/30">
                          {activeFilterCount} active filters
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-zinc-300 mt-1">
                      {showOnlySaved
                        ? 'Quick access to all opportunities you have saved or bookmarked.'
                        : 'Direct career portals (Greenhouse, Lever, Workday) and verified hiring posts.'}
                    </p>
                  </div>

                  {/* Channel quick buttons, Saved toggle & 1000+ Archive Shortcut */}
                  <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
                    <div className={`flex items-center ${theme.innerBoxClass} p-1 rounded-xl ${theme.innerBoxBorderClass} flex-wrap gap-1`}>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOnlySaved(false);
                          setSelectedChannel('all');
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          !showOnlySaved && selectedChannel === 'all'
                            ? 'bg-[#8B5CF6] text-white font-bold shadow-sm'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOnlySaved(false);
                          setSelectedChannel('career_page');
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          !showOnlySaved && selectedChannel === 'career_page'
                            ? 'bg-[#8B5CF6] text-white font-bold shadow-sm'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        Career Pages
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setShowOnlySaved(false);
                          setSelectedChannel('linkedin');
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          !showOnlySaved && selectedChannel === 'linkedin'
                            ? 'bg-[#8B5CF6] text-white font-bold shadow-sm'
                            : 'text-zinc-300 hover:text-white'
                        }`}
                      >
                        LinkedIn
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowOnlySaved((prev) => !prev)}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap ${
                          showOnlySaved
                            ? 'bg-amber-400 text-[#0A0A0A] font-bold shadow-sm'
                            : 'text-zinc-300 hover:text-amber-300'
                        }`}
                      >
                        <Bookmark className={`w-3.5 h-3.5 shrink-0 ${showOnlySaved ? 'fill-black text-black' : 'text-amber-400'}`} />
                        <span>Saved ({savedJobIds.length})</span>
                      </button>
                    </div>

                    {/* AI ATS Match & Export Excel (.xlsx) */}
                    {resumeProfile && (
                      <button
                        type="button"
                        disabled={aiMatchingJobs}
                        onClick={() => handleRunAiAtsMatching()}
                        title="Re-run Gemini AI ATS matching on visible jobs"
                        className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border bg-[#8B5CF6] hover:bg-[#7C3AED] text-white border-[#8B5CF6] disabled:opacity-60 whitespace-nowrap"
                      >
                        {aiMatchingJobs ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{aiMatchingJobs ? 'AI Scoring...' : 'AI ATS Score'}</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={exportingExcel}
                      onClick={handleExportJobsExcel}
                      title="Export matched jobs with ATS score, skills, description, and apply links to Excel (.xlsx)"
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border bg-[#141418] hover:bg-[#1E1E24] text-white border-white/[0.12] hover:border-[#8B5CF6]/50 disabled:opacity-60 whitespace-nowrap"
                    >
                      {exportingExcel ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-[#A78BFA] shrink-0" />
                      ) : (
                        <FileSpreadsheet className="w-3.5 h-3.5 text-[#A78BFA] shrink-0" />
                      )}
                      <span>{exportingExcel ? 'Exporting...' : 'Export Excel (.xlsx)'}</span>
                    </button>

                    {/* View All 1000+ Archive */}
                    <button
                      type="button"
                      onClick={() => setActiveNavTab('archive')}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5 border bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 text-[#A78BFA] border-[#8B5CF6]/35 shadow-sm whitespace-nowrap"
                      title="Explore complete 1000+ discovered repository ordered latest to oldest"
                    >
                      <Archive className="w-3.5 h-3.5 shrink-0" />
                      <span>1000+ Archive &rarr;</span>
                    </button>

                    {/* Reset Seen History */}
                    <button
                      type="button"
                      onClick={handleResetSeenHistory}
                      title="Reset seen exclusion cache"
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold text-zinc-200 hover:text-white bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] hover:border-[#2A3B52] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-[#A78BFA]" />
                      <span className="hidden sm:inline">Reset</span>
                    </button>

                    {/* System Diagnostics Trigger */}
                    <button
                      type="button"
                      onClick={() => setIsDiagnosticsOpen(true)}
                      title="Inspect engine connection & diagnostics"
                      className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-300 hover:text-white bg-[#18181B] hover:bg-[#27272A] border border-[#27272A] hover:border-[#2A3B52] transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Activity className="w-3.5 h-3.5 text-zinc-400" />
                      <span className="hidden lg:inline text-[11px]">System Status</span>
                    </button>
                  </div>
                </div>

                {/* Offline Cache Recovery Banner */}
                {isUsingOfflineCache && (
                  <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs shadow-md">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                        <AlertTriangle className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="font-bold text-white">Live Search Engine Reconnecting</p>
                        <p className="text-[11px] text-zinc-300">
                          Showing verified offline requisitions from local archive ({displayedJobsList.length} matching).
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                      <button
                        type="button"
                        onClick={handleManualSearch}
                        className="px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Retry Live</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsDiagnosticsOpen(true)}
                        className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Diagnostics
                      </button>
                    </div>
                  </div>
                )}

                {/* Job Cards Feed */}
                {isSearchProcessing && displayedJobsList.length === 0 ? (
                  <div className="space-y-4">
                    {/* Prominent Animated Search In Progress Card in Middle Section */}
                    <div className={`${theme.cardClass} rounded-2xl ${theme.cardBorderClass} p-8 sm:p-10 shadow-xl border relative overflow-hidden text-center cursor-wait`}>
                      {/* Top Animated Gradient Shimmer Bar */}
                      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-[#8B5CF6] to-transparent animate-pulse" />

                      {/* Concentric Pulsing Radar / Spinner */}
                      <div className="relative w-20 h-20 mx-auto mb-5 flex items-center justify-center">
                        <div className="absolute inset-0 rounded-full bg-[#8B5CF6]/15 animate-ping" />
                        <div className="absolute inset-1 rounded-full border-2 border-[#8B5CF6]/30 border-t-[#8B5CF6] animate-spin" />
                        <div className="w-12 h-12 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 flex items-center justify-center text-[#A78BFA] shadow-[0_0_20px_rgba(139,92,246,0.3)]">
                          <Search className="w-6 h-6 animate-pulse" />
                        </div>
                      </div>

                      {/* Dynamic Title */}
                      <h3 className="text-lg sm:text-xl font-extrabold text-white tracking-tight">
                        {searchQuery.trim()
                          ? `Searching Verified Roles for "${searchQuery}"...`
                          : 'Discovering Verified Opportunities...'}
                      </h3>

                      <p className="text-xs sm:text-sm text-zinc-300 max-w-lg mx-auto mt-2 leading-relaxed">
                        Querying real-time corporate career pages (Greenhouse, Lever, Workday) and pan-India requisitions
                        {selectedLocation !== 'All India (Remote & Nationwide)' ? ` across ${selectedLocation}` : ''}.
                      </p>

                      {/* Live scanning pill badges */}
                      <div className="flex items-center justify-center gap-2 mt-5 flex-wrap">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#18181B] text-zinc-200 border border-[#27272A]">
                          <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-pulse" />
                          <span>Direct ATS Feeds</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#18181B] text-zinc-200 border border-[#27272A]">
                          <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-pulse" />
                          <span>Strict Keyword Match</span>
                        </span>
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#18181B] text-zinc-200 border border-[#27272A]">
                          <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-pulse" />
                          <span>Pan-India Executive Band</span>
                        </span>
                      </div>
                    </div>

                    {/* Shimmer Skeleton Cards */}
                    {[1, 2].map((i) => (
                      <div
                        key={i}
                        className={`${theme.cardClass} border ${theme.cardBorderClass} rounded-2xl p-6 animate-pulse space-y-4 shadow-md`}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-xl ${theme.innerBoxClass}`} />
                            <div className="space-y-2">
                              <div className={`h-4 ${theme.innerBoxClass} rounded w-44`} />
                              <div className={`h-3 ${theme.innerBoxClass} rounded w-28`} />
                            </div>
                          </div>
                          <div className={`h-6 ${theme.innerBoxClass} rounded-full w-20`} />
                        </div>
                        <div className={`h-3 ${theme.innerBoxClass} rounded w-3/4`} />
                        <div className="flex gap-2">
                          <div className={`h-6 ${theme.innerBoxClass} rounded-lg w-16`} />
                          <div className={`h-6 ${theme.innerBoxClass} rounded-lg w-20`} />
                          <div className={`h-6 ${theme.innerBoxClass} rounded-lg w-24`} />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : displayedJobsList.length > 0 ? (
                  <div className="space-y-4 relative">
                    {/* Middle Section Center Loading Overlay Animation when search/filter is processing */}
                    {isSearchProcessing && (
                      <div className="absolute inset-0 z-30 bg-[#10131A]/75 backdrop-blur-[2px] rounded-2xl flex flex-col items-center justify-center p-6 min-h-[350px] transition-all duration-200 cursor-wait">
                        <div className="relative w-20 h-20 mb-4 flex items-center justify-center pointer-events-none">
                          <div className="absolute inset-0 rounded-full bg-[#8B5CF6]/20 animate-ping" />
                          <div className="absolute inset-1 rounded-full border-2 border-[#8B5CF6]/30 border-t-[#8B5CF6] animate-spin" />
                          <div className="w-12 h-12 rounded-2xl bg-[#8B5CF6]/15 border border-[#8B5CF6]/40 flex items-center justify-center text-[#A78BFA] shadow-[0_0_25px_rgba(139,92,246,0.35)]">
                            <Loader2 className="w-6 h-6 animate-spin text-[#A78BFA]" />
                          </div>
                        </div>

                        <div className="text-center px-4 pointer-events-none">
                          <h4 className="text-base sm:text-lg font-bold text-white tracking-tight flex items-center justify-center gap-2">
                            <span>
                              {searchQuery.trim()
                                ? `Searching Verified Roles for "${searchQuery}"...`
                                : 'Updating Verified Opportunities...'}
                            </span>
                          </h4>
                          <p className="text-xs text-zinc-300 mt-1 max-w-sm">
                            Querying live corporate career portals & verified hiring posts
                          </p>
                        </div>
                      </div>
                    )}
                    {displayedJobsList.map((job) => (
                      <JobCardErrorBoundary key={job.id} jobId={job.id} jobTitle={job.job_title}>
                        <JobCardNaukri
                          job={job}
                          isSaved={savedJobIds.includes(job.id)}
                          hasResume={!!resumeProfile}
                          onToggleStar={handleToggleStar}
                          onViewDetails={handleViewDetail}
                          onApplyNow={() => handleApplyNow(job)}
                          onOptimizeForJob={handleOptimizeForJob}
                          onToggleStatus={handleToggleStatus}
                          onSaveRemark={(j, r) => handleSaveRemark(j, r)}
                        />
                      </JobCardErrorBoundary>
                    ))}

                    {/* Appending Indicator Banner */}
                    {isAppending && (
                      <div className={`${theme.cardClass} rounded-2xl border border-[#8B5CF6]/30 p-4 flex items-center justify-center gap-3 text-xs text-[#A78BFA] font-semibold shadow-md animate-pulse`}>
                        <Loader2 className="w-4 h-4 animate-spin text-[#A78BFA]" />
                        <span>Querying live engine for next 10 verified requisitions...</span>
                      </div>
                    )}

                    {/* Load 10 More Fresh Jobs Button (Solid, clearly visible) */}
                    {!showOnlySaved && (
                      <div className={`pt-3 flex flex-col sm:flex-row items-center justify-between gap-4 ${theme.cardClass} rounded-2xl ${theme.cardBorderClass} p-4 shadow-md`}>
                        <div className="text-xs text-zinc-300">
                          <span>Showing {displayedJobsList.length} verified roles from active database</span>
                        </div>

                        <button
                          type="button"
                          disabled={isAppending}
                          onClick={handleLoadMore}
                          className="btn-quickjob-primary w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-sm disabled:opacity-75"
                        >
                          {isAppending ? (
                            <>
                              <Loader2 className="w-4 h-4 animate-spin" />
                              <span>Fetching Next 10 Openings...</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-4 h-4" />
                              <span>Load 10 More Opportunities</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                ) : searchError ? (
                  /* Dedicated High-Contrast Error Card */
                  <div className={`${theme.cardClass} rounded-2xl border border-red-500/40 p-6 sm:p-8 shadow-xl bg-gradient-to-b from-red-500/10 via-transparent to-transparent`}>
                    <div className="flex flex-col sm:flex-row items-start gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                        {searchError.isNetwork ? <WifiOff className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <h3 className="text-lg font-bold text-white tracking-tight">{searchError.title}</h3>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-red-500/20 text-red-300 border border-red-500/30">
                            {searchError.isNetwork ? 'Port 5055 / Cloud Offline' : 'Engine Error'}
                          </span>
                          <span className="text-[11px] text-zinc-400">
                            {searchError.timestamp}
                          </span>
                        </div>

                        {searchError.query && (
                          <p className="text-sm font-semibold text-zinc-200 mt-1">
                            Search could not be completed for role: <span className="text-[#A78BFA] underline font-bold">"{searchError.query}"</span>
                            {searchError.location && <span> in {searchError.location}</span>}
                          </p>
                        )}

                        <div className="mt-3 p-3.5 rounded-xl bg-[#0C0E14] border border-[#272A32] text-xs text-zinc-300 font-mono leading-relaxed break-words">
                          {searchError.reason}
                        </div>

                        <p className="text-xs text-zinc-400 mt-3 leading-relaxed">
                          The search query could not be executed because the background engine service was unavailable or the connection was interrupted. You can retry the request, inspect system health diagnostics, or reset filters.
                        </p>

                        <div className="flex items-center gap-3 mt-5 flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleManualSearch(searchError.query)}
                            className="btn-quickjob-primary px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold transition-colors cursor-pointer flex items-center gap-2 shadow-sm"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Retry Search Now</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setIsDiagnosticsOpen(true)}
                            className="px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] text-white border border-[#27272A] text-xs font-semibold transition-colors cursor-pointer flex items-center gap-2"
                          >
                            <Activity className="w-3.5 h-3.5 text-[#A78BFA]" />
                            <span>Check System Status</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="px-4 py-2.5 rounded-xl bg-transparent hover:bg-zinc-800 text-zinc-300 hover:text-white border border-zinc-700 text-xs font-medium transition-colors cursor-pointer flex items-center gap-2"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reset Filters</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : showOnlySaved ? (
                  /* Empty State for Saved Jobs */
                  <div className={`${theme.cardClass} rounded-2xl border border-dashed ${theme.cardBorderClass} p-12 text-center shadow-md`}>
                    <div className="w-14 h-14 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 mx-auto mb-4">
                      <Bookmark className="w-7 h-7 fill-amber-400" />
                    </div>
                    <h3 className="text-lg font-bold text-white">No Saved Jobs Yet</h3>
                    <p className="text-sm text-zinc-300 max-w-md mx-auto mt-1 mb-6 leading-relaxed">
                      Click the "Save" button or bookmark icon on any job card to collect opportunities here for quick follow-up.
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowOnlySaved(false)}
                      className="btn-quickjob-primary px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <Compass className="w-4 h-4" />
                      <span>Explore All Opportunities</span>
                    </button>
                  </div>
                ) : searchQuery.trim() !== '' ? (
                  /* No Verified Jobs Found for Keyword State */
                  <div className={`${theme.cardClass} rounded-2xl border border-dashed ${theme.cardBorderClass} p-8 sm:p-10 text-center shadow-md`}>
                    <div className={`w-14 h-14 rounded-2xl ${theme.innerBoxClass} ${theme.innerBoxBorderClass} flex items-center justify-center text-[#A78BFA] mx-auto mb-4`}>
                      <Search className="w-7 h-7" />
                    </div>
                    <h3 className="text-lg font-bold text-white">
                      No Verified Jobs Found for "{searchQuery}"
                    </h3>
                    <p className="text-sm text-zinc-300 max-w-lg mx-auto mt-2 leading-relaxed">
                      We couldn't find active openings matching your keyword in our current verified database
                      {selectedLocation !== 'All India (Remote & Nationwide)' ? ` for ${selectedLocation}` : ''}.
                    </p>

                    {/* Quick Suggestion Pills */}
                    <div className="mt-5 max-w-md mx-auto">
                      <p className="text-xs font-semibold text-zinc-400 mb-2.5 flex items-center justify-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-[#8B5CF6]" />
                        <span>Try searching for these verified high-demand roles:</span>
                      </p>
                      <div className="flex flex-wrap justify-center gap-2">
                        {[
                          'Full Stack Developer',
                          'Python Engineer',
                          'React Developer',
                          'DevOps Engineer',
                          'Data Analyst',
                          'Cloud Architect',
                        ].map((role) => (
                          <button
                            key={role}
                            type="button"
                            onClick={() => handleQuickSearchSuggestion(role)}
                            className="px-3 py-1.5 rounded-lg bg-[#18181B] hover:bg-[#27272A] text-xs font-semibold text-zinc-200 hover:text-[#A78BFA] border border-[#27272A] hover:border-[#8B5CF6]/40 transition-colors cursor-pointer"
                          >
                            {role}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-center gap-3 mt-7 flex-wrap">
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSearchError(null);
                          executeFreshSearch('', selectedLocation, selectedSeniority, selectedChannel, false);
                        }}
                        className="btn-quickjob-primary px-5 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                      >
                        <RotateCcw className="w-4 h-4" />
                        <span>Clear Search & Show All</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="px-4 py-2.5 rounded-xl bg-[#18181B] hover:bg-[#27272A] text-zinc-300 hover:text-white border border-[#27272A] text-xs font-medium inline-flex items-center gap-2 cursor-pointer"
                      >
                        <span>Reset All Filters</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Standard Empty State */
                  <div className={`${theme.cardClass} rounded-2xl border border-dashed ${theme.cardBorderClass} p-12 text-center shadow-md`}>
                    <div className={`w-14 h-14 rounded-2xl ${theme.innerBoxClass} ${theme.innerBoxBorderClass} flex items-center justify-center text-[#A78BFA] mx-auto mb-4`}>
                      <Compass className="w-7 h-7" />
                    </div>
                    <h3 className="text-lg font-bold text-white">No jobs found matching these filters</h3>
                    <p className="text-sm text-zinc-300 max-w-md mx-auto mt-1 mb-6 leading-relaxed">
                      Try clearing your search query, selecting "All Opportunities", or widening your location/experience selection.
                    </p>
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="btn-quickjob-primary px-6 py-2.5 rounded-xl bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer shadow-sm"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Reset All Filters</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </main>
      )}

      {/* 2.5. Corporate Career Pages (Direct ATS) View */}
      {activeNavTab === 'career_pages' && (
        <main>
          <CareerPagesView
            candidateProfile={resumeProfile}
            savedJobIds={savedJobIds}
            onToggleStar={handleToggleStar}
            onViewDetails={handleViewDetail}
            onApplyNow={handleApplyNow}
            onOptimizeForJob={handleOptimizeForJob}
            onExploreRoles={() => setActiveNavTab('discover')}
          />
        </main>
      )}

      {/* 2.75. Gemini AI Resume Optimizer Studio View */}
      {activeNavTab === 'resume_optimizer' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16">
          <ResumeOptimizerView
            activeResumeProfile={resumeProfile}
            activeResumeFileName={resumeFileName}
            prefillTarget={optimizerPrefill}
            onClearPrefill={() => setOptimizerPrefill(null)}
            onBackToDiscover={() => setActiveNavTab('discover')}
          />
        </main>
      )}

      {activeNavTab === 'profiles' && (
        <main className="w-full pb-16">
          <ProfilesManagerView
            profiles={savedProfiles}
            loading={loadingProfiles}
            uploading={parsingResume}
            onUploadProfile={handleFileUpload}
            onActivateAndSearch={handleActivateAndSearch}
            onDeleteProfile={handleDeleteSavedProfile}
            onOptimizeWithProfile={(profile) => {
              setResumeProfile(profile as unknown as CandidateParsedProfile);
              setResumeFileName(profile.file_name || `${profile.name}.pdf`);
              setActiveNavTab('resume_optimizer');
            }}
          />
        </main>
      )}

      {activeNavTab === 'admin_approvals' && (
        <main className="w-full pb-16">
          <AdminApprovalsView />
        </main>
      )}

      {/* 3. Recommended Jobs Direct View (Controlled by config) */}
      {discoveryFiltersConfig?.showRecommendationsSection && activeNavTab === 'recommended' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <RecommendedJobsSection
            onApplyRoleToSearch={(role, seniority) => {
              setActiveNavTab('discover');
              setSearchQuery(role);
              if (seniority) setSelectedSeniority(seniority);
              executeFreshSearch(
                role,
                selectedLocation,
                seniority || selectedSeniority,
                selectedChannel,
                false
              );
            }}
            onSelectJobForDetail={handleViewDetail}
            savedJobIds={savedJobIds}
            onToggleStar={handleToggleStar}
          />
        </main>
      )}

      {/* 4. Discovered Jobs Repository View (All 1000+ Jobs Latest to Old) */}
      {activeNavTab === 'archive' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <DiscoveredArchiveView
            allJobs={allCombinedJobs}
            savedJobIds={savedJobIds}
            candidateProfile={resumeProfile}
            onToggleStar={handleToggleStar}
            onViewDetails={handleViewDetail}
            onApplyNow={handleApplyNow}
            onToggleStatus={handleToggleStatus}
            onSaveRemark={(j, r) => handleSaveRemark(j, r)}
            onExploreJobs={() => setActiveNavTab('discover')}
          />
        </main>
      )}

      {/* 5. Dedicated Saved Jobs View */}
      {activeNavTab === 'saved' && (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <SavedJobsView
            allJobs={allCombinedJobs}
            savedJobIds={savedJobIds}
            onToggleStar={handleToggleStar}
            onViewDetails={handleViewDetail}
            onApplyNow={handleApplyNow}
            onToggleStatus={handleToggleStatus}
            onSaveRemark={(j, r) => handleSaveRemark(j, r)}
            onExploreJobs={() => setActiveNavTab('discover')}
          />
        </main>
      )}

      {/* Institutional Executive Footer */}
      <footer className="border-t border-white/[0.06] bg-[#0B0B0D]/90 relative z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 text-xs text-zinc-400 text-center md:text-left">
            <QuickJobLogo size="sm" tone="theme" />
            <span className="text-zinc-600 hidden sm:inline">&bull;</span>
            <span>Direct Corporate ATS &amp; Truthful Gemini Resume Tailoring</span>
          </div>
          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-5 gap-y-2 text-xs text-zinc-400">
            <button
              type="button"
              onClick={() => {
                setActiveNavTab('discover');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Discover Roles
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveNavTab('career_pages');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              Career Pages
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveNavTab('resume_optimizer');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="text-[#C4B5FD] hover:text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume Studio
            </button>
            <button
              type="button"
              onClick={() => setIsDiagnosticsOpen(true)}
              className="hover:text-white transition-colors cursor-pointer whitespace-nowrap"
            >
              System Status
            </button>
            <a
              href="mailto:quickjob.ai.finder@gmail.com"
              className="hover:text-white transition-colors whitespace-nowrap"
            >
              quickjob.ai.finder@gmail.com
            </a>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ErrorBoundary fallbackTitle="Could not display job details">
        <JobDetailModal
          isOpen={!!selectedJobForDetail}
          onClose={() => setSelectedJobForDetail(null)}
          job={selectedJobForDetail}
          candidateProfile={resumeProfile}
          onApply={(jobData) => handleApplyNow(jobData as any)}
          onOptimizeResume={(jobData) => handleOptimizeForJob(jobData)}
        />
      </ErrorBoundary>

      {selectedJobForApplication && (
        <ErrorBoundary fallbackTitle="Application flow encountered an issue">
          <ApplicationFlowModal
            isOpen={!!selectedJobForApplication}
            onClose={() => setSelectedJobForApplication(null)}
            job={selectedJobForApplication}
          />
        </ErrorBoundary>
      )}

      {/* Diagnostics Telemetry Modal */}
      <DiagnosticsModal
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />
      </div>
    </div>
  );
};

export default JonHunterJobPortal;
