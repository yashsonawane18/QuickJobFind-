import React from 'react';
import {
  Zap,
  Briefcase,
  Sparkles,
  Building2,
  Archive,
  Bookmark,
  LogOut,
  FileCheck2,
  ShieldCheck,
  UserCircle2,
} from 'lucide-react';
import { JonHunterNavTab } from './JonHunterNav';
import { useUser } from '../../contexts/UserContext';
import QuickJobLogo from '../common/QuickJobLogo';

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
  engineOnline = null,
}) => {
  const { user, isAdmin, logout } = useUser();

  const navItems: {
    id: JonHunterNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
    badge?: string;
  }[] = [
    { id: 'discover', label: 'Matched jobs', icon: Briefcase, count: matchedCount },
    { id: 'profiles', label: 'Profiles', icon: UserCircle2 },
    { id: 'resume_optimizer', label: 'AI Resume Optimizer', icon: Sparkles, badge: 'AI' },
    { id: 'career_pages', label: 'Career pages', icon: Building2 },
    { id: 'archive', label: 'Archive', icon: Archive, count: archiveCount },
    { id: 'saved', label: 'Saved roles', icon: Bookmark, count: savedCount },
    ...(isAdmin
      ? [{ id: 'admin_approvals' as JonHunterNavTab, label: 'Approvals', icon: ShieldCheck, badge: 'Admin' }]
      : []),
  ];

  const displayName = user?.full_name || (user?.email ? user.email.split('@')[0] : 'Candidate');
  const initials = displayName.slice(0, 2).toUpperCase();

  return (
    <aside className="w-full lg:w-64 shrink-0 bg-[#111114] border-b lg:border-b-0 lg:border-r border-white/[0.08] p-5 flex flex-col justify-between gap-6 lg:min-h-screen">
      <div className="flex flex-col gap-6">
        {/* Brand Mark & Overview Return */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => onTabChange('discover')}
            className="text-left cursor-pointer"
            aria-label="QuickJob discover"
          >
            <QuickJobLogo size="sm" tone="workspace" />
          </button>

          <div className="flex items-center gap-1.5">
            {onNavigateHome && (
              <button
                type="button"
                onClick={onNavigateHome}
                className="px-2 py-0.5 rounded-md bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.08] text-[11px] font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer"
                title="Open QuickJob overview page"
              >
                Overview
              </button>
            )}
            <span
              className={`w-2 h-2 rounded-full ${
                engineOnline === false ? 'bg-amber-400' : 'bg-[#C6F432]'
              }`}
              title={engineOnline === false ? 'Cached offline mode' : 'Engine live'}
            />
          </div>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Workspace navigation" className="flex flex-col gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onTabChange(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#8B5CF6]/15 text-[#A78BFA] border border-[#8B5CF6]/30'
                    : 'text-zinc-400 hover:bg-white/[0.04] hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`inline-flex items-center justify-center min-w-[22px] h-5 px-1.5 rounded-full font-mono text-[11px] tabular-nums ${
                      isActive
                        ? 'bg-[#8B5CF6] text-white'
                        : 'text-zinc-400 bg-white/[0.04]'
                    }`}
                  >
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

      {/* Active Resume & User Identity */}
      <div className="flex flex-col gap-4 pt-4 border-t border-white/[0.08]">
        <button
          type="button"
          onClick={onUploadResumeClick}
          className="text-left rounded-xl bg-white/[0.03] border border-white/[0.08] p-3 flex flex-col gap-1 hover:border-[#8B5CF6]/50 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-zinc-400">
              Active resume
            </span>
            <span className="font-mono text-[11px] text-[#C6F432] flex items-center gap-1">
              <FileCheck2 className="w-3 h-3" />
              {resumeFileName ? 'Verified' : 'Upload'}
            </span>
          </div>
          <p className="text-[13px] font-semibold text-white truncate">
            {resumeFileName || 'No resume uploaded'}
          </p>
          <p className="text-[11px] text-zinc-400">
            {resumeFileName
              ? `${resumeSkillCount} skills parsed • Ready`
              : 'Click to upload PDF / DOCX'}
          </p>
        </button>

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-[#A78BFA] flex items-center justify-center text-xs font-bold shrink-0">
              {initials}
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-[13px] font-medium text-white truncate">
                {displayName}
              </span>
              <span className="text-[11px] text-zinc-400">Authorized</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              onSignOut?.();
            }}
            aria-label="Sign out"
            title="Sign out"
            className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/[0.03] border border-white/[0.08] text-zinc-400 hover:bg-white/[0.08] hover:text-white transition-colors cursor-pointer shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>
    </aside>
  );
};
