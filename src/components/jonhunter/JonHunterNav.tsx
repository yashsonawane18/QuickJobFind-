import React, { useState } from 'react';
import {
  Compass,
  Archive,
  Building2,
  Bookmark,
  Sparkles,
  Menu,
  X,
  Shield,
  LogOut,
} from 'lucide-react';
import { QuickJobLogo } from '../common/QuickJobLogo';
import { useUser } from '../../contexts/UserContext';

export type JonHunterNavTab =
  | 'discover'
  | 'career_pages'
  | 'resume_optimizer'
  | 'recommended'
  | 'archive'
  | 'saved'
  | 'tracker';

export interface JonHunterNavProps {
  activeTab: JonHunterNavTab;
  onTabChange: (tab: JonHunterNavTab) => void;
  savedCount?: number;
  appliedCount?: number;
  totalDiscoveredCount?: number;
  onNavigateHome?: () => void;
  onNavigateSignIn?: () => void;
  onNavigateAdmin?: () => void;
  engineOnline?: boolean | null;
}

export const JonHunterNav: React.FC<JonHunterNavProps> = ({
  activeTab,
  onTabChange,
  savedCount = 0,
  onNavigateAdmin,
  onNavigateSignIn,
  engineOnline = null,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { user, isAdmin, isAuthenticated, logout } = useUser();

  const navItems: {
    id: JonHunterNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
    count?: number;
  }[] = [
    {
      id: 'discover',
      label: 'Discover',
      icon: Compass,
    },
    {
      id: 'career_pages',
      label: 'Career Pages',
      icon: Building2,
    },
    {
      id: 'resume_optimizer',
      label: 'Resume Optimizer',
      icon: Sparkles,
      badge: 'AI',
    },
    {
      id: 'archive',
      label: 'Archive',
      icon: Archive,
    },
    {
      id: 'saved',
      label: 'Saved',
      icon: Bookmark,
      count: savedCount,
    },
  ];

  const statusLabel =
    engineOnline === true ? 'Engine Live' : engineOnline === false ? 'Cached Mode' : 'Connecting';

  return (
    <header className="sticky top-0 z-30 bg-[#0A0A0A]/90 backdrop-blur-xl border-b border-white/[0.08] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between gap-4 h-16">
          {/* Left: Brand & Suite Context */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onTabChange('discover')}
              className="flex items-center group cursor-pointer focus:outline-none"
            >
              <QuickJobLogo size="md" />
            </button>

            <span className="hidden xl:inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
              Talent Suite
            </span>
          </div>

          {/* Center: Executive Segmented Navigation */}
          <nav
            aria-label="Primary Workspace Navigation"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full bg-[#121216] border border-white/[0.08] shadow-inner"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              const isSavedTab = item.id === 'saved';

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onTabChange(item.id)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold tracking-tight transition-all duration-150 flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] text-white shadow-[0_0_16px_rgba(139,92,246,0.4)]'
                      : isSavedTab
                      ? 'text-zinc-300 hover:text-amber-300 hover:bg-white/[0.05]'
                      : 'text-zinc-300 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <Icon
                    className={`w-3.5 h-3.5 ${
                      isActive
                        ? 'text-white'
                        : isSavedTab && typeof item.count === 'number' && item.count > 0
                        ? 'text-amber-400 fill-amber-400'
                        : item.id === 'resume_optimizer'
                        ? 'text-[#A78BFA]'
                        : 'text-zinc-400'
                    }`}
                  />
                  <span>{item.label}</span>

                  {item.badge && (
                    <span
                      className={`text-[9px] font-extrabold uppercase tracking-wider px-1.5 py-0.2 rounded-full ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[#8B5CF6]/20 text-[#A78BFA] border border-[#8B5CF6]/35'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}

                  {typeof item.count === 'number' && item.count > 0 && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.2 rounded-full tabular-nums ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Live Engine Telemetry, Admin Console, User Menu */}
          <div className="hidden sm:flex items-center gap-2.5 shrink-0">
            <div
              className={`hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#121216] border text-[11px] font-medium ${
                engineOnline === false
                  ? 'border-amber-500/30 text-amber-300'
                  : 'border-white/[0.08] text-zinc-300'
              }`}
            >
              <span className="relative flex h-2 w-2">
                {engineOnline !== false && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#8B5CF6] opacity-75" />
                )}
                <span
                  className={`relative inline-flex rounded-full h-2 w-2 ${
                    engineOnline === false ? 'bg-amber-400' : 'bg-[#8B5CF6]'
                  }`}
                />
              </span>
              <span className="font-mono">{statusLabel}</span>
            </div>

            {isAdmin && onNavigateAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="px-3 py-1.5 rounded-full bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 border border-[#8B5CF6]/40 text-[#A78BFA] text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                title="Open Admin User Approval Console"
              >
                <Shield className="w-3.5 h-3.5 text-[#8B5CF6]" />
                <span>Admin</span>
              </button>
            )}

            {isAuthenticated && user ? (
              <div className="flex items-center gap-2 pl-2.5 border-l border-white/[0.08]">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-[#121216] border border-white/[0.08] text-xs text-zinc-200">
                  <div className="w-5 h-5 rounded-full bg-[#8B5CF6]/25 border border-[#8B5CF6]/45 flex items-center justify-center text-[10px] font-bold text-[#A78BFA]">
                    {user.full_name ? user.full_name.charAt(0).toUpperCase() : 'U'}
                  </div>
                  <span className="hidden md:inline max-w-[110px] truncate font-medium">
                    {user.full_name}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={logout}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                  title="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onNavigateSignIn}
                className="px-4 py-1.5 rounded-full bg-[#8B5CF6] hover:bg-[#A78BFA] text-white text-xs font-bold transition-all cursor-pointer shadow-[0_0_14px_rgba(139,92,246,0.4)]"
              >
                Sign In
              </button>
            )}
          </div>

          {/* Mobile Menu Controls */}
          <div className="flex lg:hidden items-center gap-2">
            {isAdmin && onNavigateAdmin && (
              <button
                type="button"
                onClick={onNavigateAdmin}
                className="sm:hidden px-2.5 py-1 rounded-full bg-[#8B5CF6]/20 text-[#A78BFA] border border-[#8B5CF6]/40 text-xs font-bold"
              >
                Admin
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-full text-zinc-300 hover:text-white bg-[#141414] border border-white/[0.1] cursor-pointer"
              aria-label="Toggle navigation tabs"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-[#101014] border-b border-white/[0.08] px-4 pt-2 pb-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isSavedTab = item.id === 'saved';

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onTabChange(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer border ${
                  isActive
                    ? 'bg-[#8B5CF6] text-white border-[#8B5CF6] font-bold shadow-[0_0_12px_rgba(139,92,246,0.4)]'
                    : 'bg-[#0A0A0A] text-zinc-200 border-[#262626] hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon
                    className={`w-4 h-4 ${
                      isActive
                        ? 'text-white'
                        : isSavedTab
                        ? 'text-amber-400'
                        : 'text-[#8B5CF6]'
                    }`}
                  />
                  <span>{item.label}</span>
                  {item.badge && (
                    <span className="text-[9px] font-extrabold uppercase px-1.5 py-0.2 rounded-full bg-white/15">
                      {item.badge}
                    </span>
                  )}
                </div>
                {typeof item.count === 'number' && item.count > 0 && (
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
                      isActive
                        ? 'bg-black/25 text-white'
                        : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          {isAuthenticated && user && (
            <div className="pt-2.5 border-t border-[#262626] flex items-center justify-between px-2 text-xs">
              <span className="text-zinc-400 truncate">{user.email}</span>
              <button
                type="button"
                onClick={logout}
                className="text-rose-400 font-semibold cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}
        </div>
      )}
    </header>
  );
};

export default JonHunterNav;
