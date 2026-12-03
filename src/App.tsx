import React, { useState, useEffect } from 'react';
import { UserProvider, useUser } from './contexts/UserContext';
import JonHunterJobPortal from './components/jonhunter/JonHunterJobPortal';
import { LoginPage } from './components/auth/LoginPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NetworkStatusIndicator } from './components/common/NetworkStatusIndicator';
import { ExecutiveCursor } from './components/common/ExecutiveCursor';
import { Toaster } from './components/ui/sonner';
import { Loader2 } from 'lucide-react';

type AppScreen = 'login' | 'dashboard';

function MainApp() {
  const { user, isAuthenticated, isLoading } = useUser();
  const [screen, setScreen] = useState<AppScreen>('login');

  useEffect(() => {
    if (isLoading) return;

    if (isAuthenticated && user) {
      setScreen('dashboard');
      if (window.location.pathname !== '/') {
        window.history.replaceState({}, '', '/');
      }
    } else {
      setScreen('login');
    }
  }, [isAuthenticated, user, isLoading]);

  // Loading Splash Screen
  if (isLoading) {
    return (
      <div className="min-h-screen w-full bg-[#0A0A0A] flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-[#8B5CF6]" />
        <span className="text-xs text-zinc-400 font-medium tracking-wide">
          Initializing QuickJob Portal...
        </span>
      </div>
    );
  }

  // Login Screen Only (when not authenticated)
  if (!isAuthenticated || screen === 'login') {
    return <LoginPage onLoginSuccess={() => setScreen('dashboard')} />;
  }

  // Main Job Portal Dashboard
  return (
    <div className="size-full min-h-screen bg-[#0A0A0A] text-white selection:bg-[#8B5CF6]/30 selection:text-white">
      <ExecutiveCursor />
      <ErrorBoundary fallbackTitle="QuickJob Portal Recovered">
        <JonHunterJobPortal onNavigateSignIn={() => setScreen('login')} />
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
