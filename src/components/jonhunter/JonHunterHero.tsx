import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  MapPin,
  Briefcase,
  ChevronDown,
  Sparkles,
  ArrowRight,
  Building2,
  ShieldCheck,
  X,
} from 'lucide-react';
import { IndiaLocationOption } from '../../lib/quickjobDiscoveryApi';
import { getActiveTheme } from '../../config/themeConfig';

export interface JonHunterHeroProps {
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  selectedLocation: string;
  onLocationChange: (loc: string) => void;
  selectedSeniority: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager';
  onSeniorityChange: (sen: 'all' | 'entry' | 'intermediate' | 'senior' | 'lead' | 'manager') => void;
  onExecuteSearch: (queryOverride?: string) => void;
  locationsList: (string | IndiaLocationOption)[];
  isSearching?: boolean;
  onOpenResumeOptimizer?: () => void;
}

const EXPERIENCED_SENIORITY_OPTIONS = [
  { id: 'all', label: 'All Experienced Roles (2-15+ Yrs)', badge: '2+ Yrs' },
  { id: 'intermediate', label: 'Mid Level Engineer (2-5 Yrs)', badge: '2-5 Yrs' },
  { id: 'senior', label: 'Senior Specialist (5-8 Yrs)', badge: '5-8 Yrs' },
  { id: 'lead', label: 'Staff / Principal Architect (8-12 Yrs)', badge: '8-12 Yrs' },
  { id: 'manager', label: 'Engineering Manager / Director (12+ Yrs)', badge: '12+ Yrs' },
] as const;

const TRENDING_SEARCHES = [
  'Full Stack Developer',
  'Python Cloud Architect',
  'GenAI & LLM Engineer',
  'DevOps & Kubernetes Lead',
  'Data Engineer (PySpark / SQL)',
  'Java Spring Boot Lead',
  'React / Next.js Architect',
];

export const JonHunterHero: React.FC<JonHunterHeroProps> = ({
  searchQuery,
  onSearchQueryChange,
  selectedLocation,
  onLocationChange,
  selectedSeniority,
  onSeniorityChange,
  onExecuteSearch,
  locationsList,
  isSearching = false,
  onOpenResumeOptimizer,
}) => {
  const [showLocationDropdown, setShowLocationDropdown] = useState(false);
  const [locationSearchFilter, setLocationSearchFilter] = useState('');
  const [showSeniorityDropdown, setShowSeniorityDropdown] = useState(false);

  const locDropdownRef = useRef<HTMLDivElement>(null);
  const seniorityDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (locDropdownRef.current && !locDropdownRef.current.contains(e.target as Node)) {
        setShowLocationDropdown(false);
      }
      if (seniorityDropdownRef.current && !seniorityDropdownRef.current.contains(e.target as Node)) {
        setShowSeniorityDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredLocations = (locationsList || []).filter((loc) => {
    const locName = typeof loc === 'string' ? loc : (loc as any)?.name || '';
    return locName.toLowerCase().includes((locationSearchFilter || '').toLowerCase());
  });

  const selectedSeniorityObj =
    EXPERIENCED_SENIORITY_OPTIONS.find((o) => o.id === selectedSeniority) ||
    EXPERIENCED_SENIORITY_OPTIONS[0];

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onExecuteSearch(searchQuery);
  };

  const theme = getActiveTheme();

  return (
    <section className={`bg-transparent border-b ${theme.cardBorderClass} pt-7 pb-8 sm:pt-10 sm:pb-10 text-white`}>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Compact Capability Strip */}
        <div className="flex items-center justify-center gap-2 flex-wrap mb-4">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#8B5CF6]/15 border border-[#8B5CF6]/35 text-[#A78BFA] text-[11px] font-bold uppercase tracking-wider">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>859+ Direct Corporate ATS Feeds</span>
          </span>
          {onOpenResumeOptimizer && (
            <button
              type="button"
              onClick={onOpenResumeOptimizer}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#141418] hover:bg-[#1C1929] border border-white/[0.1] hover:border-[#8B5CF6]/50 text-zinc-200 hover:text-white text-[11px] font-semibold transition-colors cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#A78BFA]" />
              <span>AI Resume Optimizer Ready</span>
              <ArrowRight className="w-3 h-3 text-[#A78BFA]" />
            </button>
          )}
        </div>

        {/* Executive Typography */}
        <div className="text-center max-w-3xl mx-auto mb-6 sm:mb-7">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-[1.08]">
            Find it fast.{' '}
            <span className="bg-gradient-to-r from-purple-300 via-[#8B5CF6] to-[#A78BFA] bg-clip-text text-transparent">
              Land it faster.
            </span>
          </h1>

          <p className="mt-2.5 text-sm sm:text-[15px] text-[#A1A1AA] max-w-2xl mx-auto leading-relaxed">
            Direct verified requisitions across Greenhouse, Lever, Ashby &amp; LinkedIn — paired with real-time ATS matching, AutoScript autofill, and Gemini resume optimization.
          </p>
        </div>

        {/* Unified Command Search Deck */}
        <div className="max-w-5xl mx-auto">
          <form
            onSubmit={handleFormSubmit}
            className="bg-[#121216] border border-white/[0.1] focus-within:border-[#8B5CF6]/60 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.5)] p-2 transition-colors"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center">
              {/* Field 1: Keywords */}
              <div className="md:col-span-5 relative flex items-center bg-[#0A0A0C] border border-white/[0.06] focus-within:border-[#8B5CF6]/50 rounded-xl px-3.5 py-2.5">
                <Search className="w-4 h-4 text-[#8B5CF6] shrink-0 mr-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="Role, skills or company (e.g. Python, GenAI)"
                  className="w-full bg-transparent text-sm font-medium text-white placeholder-zinc-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      onSearchQueryChange('');
                      onExecuteSearch('');
                    }}
                    className="p-1 rounded-full hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Field 2: Location Dropdown */}
              <div ref={locDropdownRef} className="md:col-span-3 relative">
                <button
                  type="button"
                  onClick={() => setShowLocationDropdown(!showLocationDropdown)}
                  className="w-full flex items-center justify-between bg-[#0A0A0C] border border-white/[0.06] hover:border-[#8B5CF6]/45 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                    <span className="truncate text-zinc-100 font-medium text-xs sm:text-sm">
                      {(selectedLocation || 'All India').replace(' (Remote & Nationwide)', '')}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 ml-1" />
                </button>

                {showLocationDropdown && (
                  <div className="absolute top-full left-0 right-0 mt-2 bg-[#121216] border border-white/[0.12] rounded-xl shadow-2xl z-50 p-2 max-h-72 overflow-y-auto">
                    <input
                      type="text"
                      value={locationSearchFilter}
                      onChange={(e) => setLocationSearchFilter(e.target.value)}
                      placeholder="Search metro / location..."
                      className="w-full bg-[#0A0A0C] border border-white/[0.08] rounded-lg px-2.5 py-1.5 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6] mb-1.5"
                    />
                    <div className="space-y-0.5">
                      {filteredLocations.map((loc, idx) => {
                        const locName = typeof loc === 'string' ? loc : (loc as any)?.name || '';
                        const isRemote = locName.toLowerCase().includes('remote');
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => {
                              onLocationChange(locName);
                              setShowLocationDropdown(false);
                              setLocationSearchFilter('');
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                              selectedLocation === locName
                                ? 'bg-[#8B5CF6]/20 text-[#A78BFA] font-bold border border-[#8B5CF6]/35'
                                : 'text-zinc-200 hover:bg-white/[0.06] hover:text-white'
                            }`}
                          >
                            <span className="truncate">{locName}</span>
                            {isRemote && (
                              <span className="text-[10px] font-semibold text-[#A78BFA] px-1.5 py-0.5 bg-[#8B5CF6]/15 rounded">
                                Remote
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Field 3: Experience Dropdown */}
              <div ref={seniorityDropdownRef} className="md:col-span-2 relative">
                <button
                  type="button"
                  onClick={() => setShowSeniorityDropdown(!showSeniorityDropdown)}
                  className="w-full flex items-center justify-between bg-[#0A0A0C] border border-white/[0.06] hover:border-[#8B5CF6]/45 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase className="w-4 h-4 text-[#8B5CF6] shrink-0" />
                    <span className="truncate text-zinc-100 font-medium text-xs tabular-nums">
                      {selectedSeniorityObj.badge}
                    </span>
                  </div>
                  <ChevronDown className="w-4 h-4 text-zinc-400 shrink-0 ml-1" />
                </button>

                {showSeniorityDropdown && (
                  <div className="absolute top-full left-0 right-0 md:w-60 mt-2 bg-[#121216] border border-white/[0.12] rounded-xl shadow-2xl z-50 p-1.5 space-y-1">
                    {EXPERIENCED_SENIORITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSeniorityChange(opt.id as any);
                          setShowSeniorityDropdown(false);
                        }}
                        className={`w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer flex items-center justify-between ${
                          selectedSeniority === opt.id
                            ? 'bg-[#8B5CF6]/20 text-[#A78BFA] font-bold border border-[#8B5CF6]/35'
                            : 'text-zinc-200 hover:bg-white/[0.06] hover:text-white'
                        }`}
                      >
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Primary CTA */}
              <div className="md:col-span-2">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="btn-quickjob-primary w-full py-2.5 px-4 rounded-xl text-white font-extrabold text-sm transition-all duration-200 cursor-pointer flex items-center justify-center gap-2 disabled:opacity-75 active:scale-[0.98]"
                >
                  {isSearching ? (
                    <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <>
                      <span>Find Roles</span>
                      <ArrowRight className="w-4 h-4 text-white stroke-[2.5]" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Trending Role Pills */}
          <div className="flex items-center gap-1.5 mt-3.5 flex-wrap justify-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mr-1 flex items-center gap-1">
              <Building2 className="w-3 h-3 text-[#8B5CF6]" />
              <span>Trending:</span>
            </span>
            {TRENDING_SEARCHES.map((term, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  onSearchQueryChange(term);
                  onExecuteSearch(term);
                }}
                className="text-[11px] px-3 py-1 rounded-full bg-[#121216] hover:bg-[#1B1926] text-zinc-300 hover:text-white border border-white/[0.08] hover:border-[#8B5CF6]/40 transition-colors font-medium cursor-pointer"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default JonHunterHero;
