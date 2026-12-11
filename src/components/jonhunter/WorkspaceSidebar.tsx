import React, { useState } from 'react';
import {
  Briefcase,
  Sparkles,
  Building2,
  Archive,
  Bookmark,
  LogOut,
  Upload,
  ShieldCheck,
  UserCircle2,
  CheckCircle2,
  Menu,
  X,
} from 'lucide-react';
import { JonHunterNavTab } from './JonHunterNav';
import { useUser } from '../../contexts/UserContext';
import QuickJobLogo from '../common/QuickJobLogo';
import {
  QUICKJOB_THEMES,
  QuickJobHallmarkThemeId,
} from '../../styles/quickjobThemes';

export interface WorkspaceSidebarProps {
  activeTab: JonHunterNavTab;
  onTabChange: (tab: JonHunterNavTab) => void;
  matchedCount: number;
  savedCount: number;
  archiveCount: number;
  resumeFileName?: string | null;
  resumeSkillCount?: number;
  onUploadResumeClick?: () => void;
  onNavigateHome?: () => void;
  onSignOut?: () => void;
  engineOnline?: boolean | null;
  themeId?: QuickJobHallmarkThemeId;
  onChangeTheme?: (theme: QuickJobHallmarkThemeId) => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  activeTab,
  onTabChange,
  matchedCount,
  savedCount,
  archiveCount,
  resumeFileName,
  resumeSkillCount = 0,
  onUploadResumeClick,
  onNavigateHome,
  onSignOut,
  themeId = 'ultraviolet-night',
  onChangeTheme,
}) => {
  const { user, isAdmin, logout } = useUser();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: {
    id: JonHunterNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number | string;
    badge?: string;
  }[] = [
    { id: 'discover', label: 'Matched jobs', icon: Briefcase, count: matchedCount },
    { id: 'profiles', label: 'Profiles', icon: UserCircle2 },
    { id: 'resume_optimizer', label: 'Resume Studio', icon: Sparkles },
    { id: 'career_pages', label: 'Career pages', icon: Building2 },
    {
      id: 'archive',
      label: 'Archive',
      icon: Archive,
      count: archiveCount >= 1000 ? `${(archiveCount / 1000).toFixed(1)}k` : archiveCount,
    },
    { id: 'saved', label: 'Saved roles', icon: Bookmark, count: savedCount },
    ...(isAdmin
      ? [{ id: 'admin_approvals' as JonHunterNavTab, label: 'Approvals', icon: ShieldCheck, badge: 'Admin' }]
      : []),
  ];

  const activeItem = navItems.find((item) => item.id === activeTab) || navItems[0];
  const displayName = user?.full_name || (user?.email ? user.email.split('@')[0] : 'Candidate');

  const handleSelectTab = (tab: JonHunterNavTab) => {
    onTabChange(tab);
    setMobileMenuOpen(false);
  };

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-[#0B0B0E] border-b lg:border-b-0 lg:border-r border-white/[0.07] px-3.5 py-3.5 lg:py-5 flex flex-col justify-between gap-4 lg:gap-6 lg:min-h-screen sticky top-0 z-40 lg:static">
      <div className="flex flex-col gap-4 lg:gap-6">
        {/* Brand Mark & Overview + Mobile Trigger */}
        <div className="flex items-center justify-between gap-2 px-1">
          <button
            type="button"
            onClick={() => handleSelectTab('discover')}
            className="flex items-center text-left cursor-pointer shrink-0"
            aria-label="QuickJob discover"
          >
            <QuickJobLogo size="sm" tone="theme" />
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="lg:hidden px-2 py-0.5 rounded-md bg-[#8B5CF6]/15 border border-[#8B5CF6]/30 text-[11px] font-medium text-[#A78BFA] truncate max-w-[100px]">
              {activeItem.label}
            </span>
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="px-2 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11px] font-medium text-zinc-300 cursor-pointer whitespace-nowrap"
                title="Open QuickJob overview page"
              >
                Overview
              </button>
            )}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-expanded={mobileMenuOpen}
              aria-controls="workspace-nav-drawer"
              aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.1] text-zinc-200 cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav
          id="workspace-nav-drawer"
          aria-label="Workspace navigation"
          className={`${mobileMenuOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-0.5`}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-white/[0.08] text-white'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-zinc-400 tabular-nums">
                    {item.count}
                  </span>
                )}
                {item.badge && (
                  <span className="px-1.5 py-0.5 rounded bg-[#8B5CF6]/20 text-[#A78BFA] font-mono text-[10px] font-semibold">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom Theme Switcher, Resume Card & Sign Out */}
      <div className={`${mobileMenuOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-3`}>
        {onChangeTheme && (
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium text-zinc-400 px-1">
              Workspace theme
            </span>
            <div className="qj-ws-themes" role="group" aria-label="Workspace theme">
              {QUICKJOB_THEMES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="qj-ws-themes__btn"
                  aria-pressed={themeId === option.id}
                  onClick={() => onChangeTheme(option.id)}
                  title={`${option.label}: ${option.triadLabel}`}
                >
                  <span className="qj-themes__pair" aria-hidden="true">
                    <span className="qj-themes__swatch" data-swatch={option.id} />
                    <span
                      className="qj-themes__swatch-signal"
                      data-swatch-signal={option.id}
                    />
                  </span>
                  <span>{option.label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="rounded-xl bg-[#111114] border border-white/[0.08] p-3.5 flex flex-col gap-2.5">
          {resumeFileName ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-white">Active resume</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#A78BFA] font-medium">
                  <CheckCircle2 className="w-3 h-3" />
                  Saved
                </span>
              </div>
              <p className="text-xs text-zinc-400 truncate">{resumeFileName}</p>
              <p className="text-[11px] text-zinc-500">{resumeSkillCount} skills matched</p>
              <button
                type="button"
                onClick={onUploadResumeClick}
                className="w-full py-1.5 px-3 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Manage Profiles</span>
              </button>
            </>
          ) : (
            <>
              <div className="text-xs font-semibold text-white">Add your resume</div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Rank every opening by how well it fits you.
              </p>
              <button
                type="button"
                onClick={onUploadResumeClick}
                className="w-full py-2 px-3 rounded-lg bg-white text-zinc-950 hover:bg-zinc-200 text-xs font-semibold transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload PDF or DOCX</span>
              </button>
            </>
          )}
        </div>

        <div className="flex items-center justify-between px-2 py-1 text-xs text-zinc-400">
          <span className="truncate font-medium text-zinc-300">{displayName}</span>
          <button
            type="button"
            onClick={() => {
              logout();
              onSignOut?.();
            }}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </div>
    </aside>
  );
};
