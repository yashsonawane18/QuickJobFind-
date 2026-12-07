import React from 'react';
import {
  Zap,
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
} from 'lucide-react';
import { JonHunterNavTab } from './JonHunterNav';
import { useUser } from '../../contexts/UserContext';

export interface WorkspaceSidebarProps {
  activeTab: JonHunterNavTab;
  onTabChange: (tab: JonHunterNavTab) => void;
  matchedCount: number;
  savedCount: number;
  archiveCount: number;
  resumeFileName?: string | null;
  resumeSkillCount?: number;
  onUploadResumeClick?: () => void;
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
  onSignOut,
}) => {
  const { user, isAdmin, logout } = useUser();

  const navItems: {
    id: JonHunterNavTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number | string;
    badge?: string;
  }[] = [
    { id: 'discover', label: 'Matched jobs', icon: Briefcase, count: matchedCount },
    { id: 'profiles', label: 'Profiles', icon: UserCircle2 },
    { id: 'resume_optimizer', label: 'Resume optimizer', icon: Sparkles },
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

  const displayName = user?.full_name || (user?.email ? user.email.split('@')[0] : 'Candidate');

  return (
    <aside className="w-full lg:w-60 shrink-0 bg-[#0B0B0E] border-b lg:border-b-0 lg:border-r border-white/[0.07] px-3.5 py-5 flex flex-col justify-between gap-6 lg:min-h-screen">
      <div className="flex flex-col gap-6">
        {/* Brand Mark */}
        <button
          type="button"
          onClick={() => onTabChange('discover')}
          className="flex items-center gap-2.5 px-2 text-left cursor-pointer"
        >
          <div className="w-7 h-7 rounded-lg bg-[#8B5CF6] flex items-center justify-center text-white shrink-0">
            <Zap className="w-3.5 h-3.5 fill-current" />
          </div>
          <span className="font-semibold text-[15px] text-white tracking-[-0.02em]">
            QuickJob
          </span>
        </button>

        {/* Primary Navigation */}
        <nav aria-label="Workspace navigation" className="flex flex-col gap-0.5">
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

      {/* Bottom Resume Card & Sign Out */}
      <div className="flex flex-col gap-3">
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
