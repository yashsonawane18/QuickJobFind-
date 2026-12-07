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
    <section className="pt-8 pb-6 sm:pt-10 sm:pb-7 text-white">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Minimal Left-Aligned Typography */}
        <div className="max-w-2xl mb-6">
          <h1 className="text-3xl sm:text-[40px] font-bold tracking-[-0.03em] leading-[1.1] text-white">
            Find it fast.{' '}
            <span className="text-zinc-500">Land it faster.</span>
          </h1>
          <p className="mt-2.5 text-sm text-zinc-400 leading-relaxed">
            Verified openings straight from Greenhouse, Lever, Ashby and LinkedIn — matched to your resume in real time.
          </p>
        </div>

        {/* Unified Command Search Bar */}
        <div>
          <form
            onSubmit={handleFormSubmit}
            className="bg-[#111114] border border-white/[0.08] focus-within:border-[#8B5CF6]/60 rounded-2xl p-1.5 transition-colors"
          >
            <div className="grid grid-cols-1 md:grid-cols-12 gap-1.5 items-center">
              {/* Field 1: Keywords */}
              <div className="md:col-span-5 relative flex items-center px-3.5 py-2">
                <Search className="w-4 h-4 text-zinc-500 shrink-0 mr-2.5" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchQueryChange(e.target.value)}
                  placeholder="Role, skill or company"
                  className="w-full bg-transparent text-sm text-white placeholder-zinc-500 focus:outline-none"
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
              <div ref={locDropdownRef} className="md:col-span-3 relative md:border-l md:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowLocationDropdown(!showLocationDropdown)}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-left text-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate text-zinc-200 font-medium text-xs sm:text-sm">
                      {(selectedLocation || 'All India').replace(' (Remote & Nationwide)', '')}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0 ml-1" />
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
              <div ref={seniorityDropdownRef} className="md:col-span-2 relative md:border-l md:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setShowSeniorityDropdown(!showSeniorityDropdown)}
                  className="w-full flex items-center justify-between px-3.5 py-2 text-left text-sm transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Briefcase className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="truncate text-zinc-200 font-medium text-xs tabular-nums">
                      {selectedSeniorityObj.badge}
                    </span>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0 ml-1" />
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
              <div className="md:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="w-full py-2 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-75"
                >
                  {isSearching ? (
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <span>Search</span>
                  )}
                </button>
              </div>
            </div>
          </form>

          {/* Clean Inline Trending Links */}
          <div className="flex items-center gap-4 mt-3.5 flex-wrap text-xs">
            <span className="text-zinc-500 font-medium">Trending</span>
            {TRENDING_SEARCHES.slice(0, 6).map((term, i) => (
              <button
                key={i}
                type="button"
                onClick={() => {
                  onSearchQueryChange(term);
                  onExecuteSearch(term);
                }}
                className="text-zinc-400 hover:text-white transition-colors cursor-pointer"
              >
                {term.replace(' Developer', '').replace(' Architect', '').replace(' Lead', '').replace(' (PySpark / SQL)', '')}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default JonHunterHero;
