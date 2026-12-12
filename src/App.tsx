import React, { useState, useEffect, useRef, useCallback } from 'react';
import { UserProvider, useUser } from './contexts/UserContext';
import JonHunterJobPortal, { CandidateParsedProfile } from './components/jonhunter/JonHunterJobPortal';
import { JonHunterNavTab } from './components/jonhunter/JonHunterNav';
import { LoginPage } from './components/auth/LoginPage';
import { LandingPage } from './components/landing/LandingPage';
import { QuickJobHermesWidget } from './components/agent/QuickJobHermesWidget';
import { AgentAction } from './lib/hermesAgentApi';
import { DiscoveredJobItem } from './lib/quickjobDiscoveryApi';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NetworkStatusIndicator } from './components/common/NetworkStatusIndicator';
import { Toaster } from './components/ui/sonner';
import QuickJobLogo from './components/common/QuickJobLogo';
import { Loader2 } from 'lucide-react';
import {
  QuickJobHallmarkThemeId,
  loadSavedHallmarkTheme,
  saveHallmarkTheme,
} from './styles/quickjobThemes';
import './styles/hallmark-landing.css';
import './styles/hallmark-workspace.css';
import './styles/hallmark-agent.css';

type AppScreen = 'landing' | 'login' | 'dashboard';

function MainApp() {
  const { user, isAuthenticated, isLoading } = useUser();
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [themeId, setThemeId] = useState<QuickJobHallmarkThemeId>(() =>
    loadSavedHallmarkTheme()
  );
  const autoRedirectedRef = useRef(false);
  const [activeWorkspaceTab, setActiveWorkspaceTab] = useState<JonHunterNavTab>('discover');
  const [workspaceResumeProfile, setWorkspaceResumeProfile] = useState<CandidateParsedProfile | null>(null);
  const pendingLandingCmdRef = useRef<AgentAction | null>(null);
  const pendingWorkspaceCmdRef = useRef<AgentAction | null>(null);

  const handleChangeTheme = (nextTheme: QuickJobHallmarkThemeId) => {
    setThemeId(nextTheme);
    saveHallmarkTheme(nextTheme);
  };

  useEffect(() => {
    if (screen === 'landing' && pendingLandingCmdRef.current) {
      const cmd = pendingLandingCmdRef.current;
      pendingLandingCmdRef.current = null;
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('quickjob:landing-command', { detail: cmd }));
      }, 90);
    }
    if (screen === 'dashboard' && pendingWorkspaceCmdRef.current) {
      const cmd = pendingWorkspaceCmdRef.current;
      pendingWorkspaceCmdRef.current = null;
      window.setTimeout(() => {
        window.dispatchEvent(new CustomEvent('quickjob:workspace-command', { detail: cmd }));
      }, 90);
    }
  }, [screen]);

  const handleExecuteAgentActions = useCallback(
    (actions: AgentAction[], _jobs?: DiscoveredJobItem[]) => {
      for (const act of actions) {
        if (!act || !act.type) continue;

        if (act.type === 'switch_theme') {
          const t = act.target as QuickJobHallmarkThemeId;
          if (t === 'ultraviolet-night' || t === 'ultraviolet-lavender' || t === 'rim' || t === 'cobalt') {
            setThemeId(t);
            saveHallmarkTheme(t);
          }
        } else if (act.type === 'navigate_screen') {
          const targetScreen = act.target as AppScreen;
          if (targetScreen === 'landing' || targetScreen === 'login') {
            setScreen(targetScreen);
          } else if (targetScreen === 'dashboard') {
            setScreen(isAuthenticated ? 'dashboard' : 'login');
          }
        } else if (act.type === 'scroll_section' || act.type === 'prefill_contact') {
          if (screen !== 'landing') {
            pendingLandingCmdRef.current = act;
            setScreen('landing');
          } else {
            window.dispatchEvent(new CustomEvent('quickjob:landing-command', { detail: act }));
          }
        } else if (
          act.type === 'switch_workspace_tab' ||
          act.type === 'apply_discover_filters' ||
          act.type === 'tailor_job'
        ) {
          if (!isAuthenticated) {
            setScreen('login');
          } else if (screen !== 'dashboard') {
            pendingWorkspaceCmdRef.current = act;
            setScreen('dashboard');
          } else {
            window.dispatchEvent(new CustomEvent('quickjob:workspace-command', { detail: act }));
          }
        }
      }
    },
    [isAuthenticated, screen],
  );

  useEffect(() => {
    document.documentElement.setAttribute('data-qj-theme', themeId);
  }, [themeId]);

  useEffect(() => {
    if (isLoading) return;

    if (isAuthenticated && user) {
      if (!autoRedirectedRef.current) {
        autoRedirectedRef.current = true;
        setScreen('dashboard');
      }
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
    } else {
      autoRedirectedRef.current = false;
      setScreen((prev) => (prev === 'dashboard' ? 'landing' : prev));
    }
  }, [isAuthenticated, user, isLoading]);

  // Loading Splash Screen
  if (isLoading) {
    return (
      <div
        className="qj-auth flex items-center justify-center"
        data-qj-theme={themeId}
      >
        <div className="flex flex-col items-center justify-center gap-4">
          <QuickJobLogo size="lg" tone="theme" />
          <div className="flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" style={{ color: 'var(--color-accent)' }} />
            <span className="text-xs font-medium" style={{ color: 'var(--color-muted)' }}>
              Initializing QuickJob Portal...
            </span>
          </div>
        </div>
      </div>
    );
  }

  const renderActiveScreen = () => {
    // Hallmark 3-Color Landing Overview (default entry or explicit Overview navigation)
    if (screen === 'landing') {
      return (
        <LandingPage
          themeId={themeId}
          onChangeTheme={handleChangeTheme}
          isAuthenticated={Boolean(isAuthenticated && user)}
          onOpenSignIn={() => setScreen('login')}
          onOpenWorkspace={() => setScreen('dashboard')}
        />
      );
    }

    // Login / Signup Screen (when requested or unauthenticated)
    if (!isAuthenticated || screen === 'login') {
      return (
        <LoginPage
          themeId={themeId}
          onChangeTheme={handleChangeTheme}
          onBackToLanding={() => setScreen('landing')}
          onLoginSuccess={() => setScreen('dashboard')}
        />
      );
    }

    // Main Job Portal Dashboard
    return (
      <div
        className="qj-workspace size-full min-h-screen antialiased"
        data-qj-theme={themeId}
      >
        <ErrorBoundary fallbackTitle="QuickJob Portal Recovered">
          <JonHunterJobPortal
            themeId={themeId}
            onChangeTheme={handleChangeTheme}
            onNavigateHome={() => setScreen('landing')}
            onNavigateSignIn={() => setScreen('login')}
            onActiveTabChange={setActiveWorkspaceTab}
            onResumeProfileSync={setWorkspaceResumeProfile}
          />
        </ErrorBoundary>
        <NetworkStatusIndicator />
      </div>
    );
  };

  return (
    <div data-qj-theme={themeId}>
      {renderActiveScreen()}
      <QuickJobHermesWidget
        screen={screen}
        themeId={themeId}
        activeTab={screen === 'dashboard' ? activeWorkspaceTab : undefined}
        resumeProfile={workspaceResumeProfile as unknown as Record<string, any> | null}
        onExecuteActions={handleExecuteAgentActions}
      />
    </div>
  );
}

export default function App() {
  return (
    <UserProvider>
      <MainApp />
      <Toaster richColors position="top-right" />
    </UserProvider>
  );
}
