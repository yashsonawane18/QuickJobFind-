import React, { useState, useEffect, useRef } from 'react';
import { UserProvider, useUser } from './contexts/UserContext';
import JonHunterJobPortal from './components/jonhunter/JonHunterJobPortal';
import { LoginPage } from './components/auth/LoginPage';
import { LandingPage } from './components/landing/LandingPage';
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

type AppScreen = 'landing' | 'login' | 'dashboard';

function MainApp() {
  const { user, isAuthenticated, isLoading } = useUser();
  const [screen, setScreen] = useState<AppScreen>('landing');
  const [themeId, setThemeId] = useState<QuickJobHallmarkThemeId>(() =>
    loadSavedHallmarkTheme()
  );
  const autoRedirectedRef = useRef(false);

  const handleChangeTheme = (nextTheme: QuickJobHallmarkThemeId) => {
    setThemeId(nextTheme);
    saveHallmarkTheme(nextTheme);
  };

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
        />
      </ErrorBoundary>
      <NetworkStatusIndicator />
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
