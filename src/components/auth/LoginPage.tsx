import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { useUser } from '../../contexts/UserContext';
import QuickJobLogo from '../common/QuickJobLogo';
import {
  QUICKJOB_THEMES,
  QuickJobHallmarkThemeId,
} from '../../styles/quickjobThemes';

interface LoginPageProps {
  onLoginSuccess?: () => void;
  onBackToLanding?: () => void;
  themeId?: QuickJobHallmarkThemeId;
  onChangeTheme?: (theme: QuickJobHallmarkThemeId) => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  onBackToLanding,
  themeId = 'ultraviolet-night',
  onChangeTheme,
}) => {
  const { login, register } = useUser();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [fullName, setFullName] = useState('');
  const [targetRole, setTargetRole] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  const switchMode = (nextMode: 'login' | 'signup') => {
    setMode(nextMode);
    setErrorMessage(null);
    setSuccessMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSuccessMessage(null);

    if (!email.trim() || !password.trim()) {
      setErrorMessage('Please enter both your email and password.');
      return;
    }

    if (mode === 'signup') {
      if (fullName.trim().length < 2) {
        setErrorMessage('Please enter your full name.');
        return;
      }
      if (password.trim().length < 6) {
        setErrorMessage('Password must be at least 6 characters.');
        return;
      }

      setIsLoading(true);
      try {
        const res = await register({
          full_name: fullName.trim(),
          email: email.trim(),
          password: password.trim(),
          target_role: targetRole.trim(),
        });
        if (res.success) {
          setSuccessMessage(
            res.message ||
              'Account created. Your access is pending admin approval before sign-in.'
          );
          setPassword('');
          setMode('login');
          return;
        }
        setErrorMessage(res.message || 'Could not create account.');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    setIsLoading(true);
    try {
      const res = await login(email.trim(), password);
      if (res.success) {
        onLoginSuccess?.();
        return;
      }
      setErrorMessage(res.message || 'Invalid email or password.');
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Failed to connect. Please try again.';
      setErrorMessage(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="qj-auth" data-qj-theme={themeId}>
      <header className="qj-auth__header">
        <div className="qj-container qj-auth__header-inner">
          <div className="flex items-center gap-4">
            <QuickJobLogo size="sm" tone="theme" />
            {onBackToLanding && (
              <button
                type="button"
                className="qj-btn qj-btn--quiet qj-btn--sm"
                onClick={onBackToLanding}
              >
                <ArrowLeft size={15} aria-hidden="true" />
                Back to overview
              </button>
            )}
          </div>

          {onChangeTheme && (
            <div className="qj-themes" role="group" aria-label="Three-color theme">
              {QUICKJOB_THEMES.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className="qj-themes__btn"
                  aria-pressed={themeId === option.id}
                  onClick={() => onChangeTheme(option.id)}
                  title={`${option.triadLabel}: ${option.description}`}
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
          )}
        </div>
      </header>

      <main className="qj-auth__main">
        <div className="qj-auth__wrap">
          <div className="qj-auth__card">
            <div className="qj-auth__tabs" role="tablist" aria-label="Account access mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                className="qj-auth__tab"
                onClick={() => switchMode('login')}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className="qj-auth__tab"
                onClick={() => switchMode('signup')}
              >
                Create account
              </button>
            </div>

            <h1 className="qj-auth__title">
              {mode === 'login' ? 'Sign in to QuickJob' : 'Create QuickJob account'}
            </h1>
            <p className="qj-auth__sub">
              {mode === 'login'
                ? 'Enter your approved credentials to open your job search and resume studio workspace.'
                : 'Request workspace access. New accounts require admin approval before sign-in.'}
            </p>

            {successMessage && (
              <div className="qj-auth__success" role="status">
                <CheckCircle2 size={16} aria-hidden="true" />
                <span>{successMessage}</span>
              </div>
            )}

            {errorMessage && (
              <div className="qj-auth__error qj-auth__error--spaced" role="alert">
                <AlertCircle size={16} aria-hidden="true" />
                <span>{errorMessage}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="qj-auth__form">
              {mode === 'signup' && (
                <>
                  <div className="qj-auth__field">
                    <label htmlFor="signup-name" className="qj-auth__label">
                      Full name
                    </label>
                    <div className="qj-auth__input-wrap">
                      <input
                        id="signup-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Pranav Mehta"
                        autoComplete="name"
                        required
                        className="qj-auth__input"
                      />
                    </div>
                  </div>

                  <div className="qj-auth__field">
                    <label htmlFor="signup-role" className="qj-auth__label">
                      Target role <span className="qj-auth__optional">(optional)</span>
                    </label>
                    <div className="qj-auth__input-wrap">
                      <input
                        id="signup-role"
                        type="text"
                        value={targetRole}
                        onChange={(e) => setTargetRole(e.target.value)}
                        placeholder="Backend Engineer, Product Manager"
                        className="qj-auth__input"
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="qj-auth__field">
                <label htmlFor="login-email" className="qj-auth__label">
                  Email address
                </label>
                <div className="qj-auth__input-wrap">
                  <input
                    id="login-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@quickjob.io"
                    autoComplete="email"
                    required
                    className="qj-auth__input"
                  />
                </div>
              </div>

              <div className="qj-auth__field">
                <label htmlFor="login-password" className="qj-auth__label">
                  Password
                </label>
                <div className="qj-auth__input-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup'
                        ? 'Create a password (min 6 chars)'
                        : 'Enter password'
                    }
                    autoComplete={
                      mode === 'signup' ? 'new-password' : 'current-password'
                    }
                    required
                    className="qj-auth__input"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="qj-auth__toggle"
                  >
                    {showPassword ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                className="qj-btn qj-btn--primary qj-auth__submit"
              >
                {isLoading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" aria-hidden="true" />
                    <span>
                      {mode === 'login' ? 'Signing in' : 'Creating account'}
                    </span>
                  </>
                ) : (
                  <>
                    <span>
                      {mode === 'login' ? 'Sign in' : 'Request access'}
                    </span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            <p className="qj-auth__footer">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={14} aria-hidden="true" />
                <span>Admin-approved QuickJob workspace access</span>
              </span>
              <span className="block mt-1.5">
                Need access help? Email{' '}
                <a
                  href="mailto:quickjob.ai.finder@gmail.com"
                  className="underline hover:opacity-80"
                >
                  quickjob.ai.finder@gmail.com
                </a>
              </span>
            </p>
          </div>
        </div>
      </main>
    </div>
  );
};
