import React, { useState } from 'react';
import {
  Mail,
  Lock,
  User,
  Briefcase,
  ArrowRight,
  ArrowLeft,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ShieldCheck,
} from 'lucide-react';
import { QuickJobLogo } from '../common/QuickJobLogo';
import { useUser } from '../../contexts/UserContext';

interface LoginPageProps {
  onLoginSuccess?: () => void;
  onBackToLanding?: () => void;
}

export const LoginPage: React.FC<LoginPageProps> = ({
  onLoginSuccess,
  onBackToLanding,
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
              'Account created! Your access is pending admin approval before you can sign in.'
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
    } catch (err: any) {
      setErrorMessage(err?.message || 'Failed to connect. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#09090B] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden font-sans antialiased selection:bg-[#8B5CF6]/30 selection:text-white">
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[480px] h-[260px] bg-[#8B5CF6]/10 blur-[140px] rounded-full pointer-events-none" />

      <div className="w-full max-w-[420px] relative z-10 space-y-6">
        {onBackToLanding && (
          <button
            type="button"
            onClick={onBackToLanding}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 hover:text-white transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to QuickJob</span>
          </button>
        )}

        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center">
            <QuickJobLogo size="xl" />
          </div>
          <p className="text-[13px] text-zinc-400 font-medium tracking-tight">
            Find it fast. Land it faster.
          </p>
        </div>

        {/* Auth Card */}
        <div className="bg-[#111114] border border-white/[0.08] rounded-2xl p-6 sm:p-7 shadow-[0_24px_60px_rgba(0,0,0,0.65)]">
          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#09090B] border border-white/[0.06] mb-6">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'signup'
                  ? 'bg-[#8B5CF6] text-white'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="mb-5">
            <h1 className="text-xl font-bold text-white tracking-tight">
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </h1>
            <p className="text-xs text-zinc-400 mt-1">
              {mode === 'login'
                ? 'Enter your approved credentials to open QuickJob.'
                : 'Request access — new accounts require admin approval before sign-in.'}
            </p>
          </div>

          {successMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-[#8B5CF6]/10 border border-[#8B5CF6]/35 flex items-start gap-2.5 text-xs text-purple-200">
              <CheckCircle2 className="w-4 h-4 text-[#A78BFA] shrink-0 mt-0.5" />
              <span>{successMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-5 p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div>
                  <label htmlFor="signup-name" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <input
                      id="signup-name"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g. Pranav Mehta"
                      required
                      className="w-full pl-10 pr-4 py-2.5 bg-[#09090B] border border-white/[0.1] rounded-xl text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6] transition-all"
                    />
                    <User className="w-4 h-4 text-[#A78BFA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>

                <div>
                  <label htmlFor="signup-role" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Target Role <span className="text-zinc-500 font-normal">(Optional)</span>
                  </label>
                  <div className="relative">
                    <input
                      id="signup-role"
                      type="text"
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      placeholder="e.g. Backend Engineer, Product Manager"
                      className="w-full pl-10 pr-4 py-2.5 bg-[#09090B] border border-white/[0.1] rounded-xl text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6] transition-all"
                    />
                    <Briefcase className="w-4 h-4 text-[#A78BFA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  </div>
                </div>
              </>
            )}

            <div>
              <label htmlFor="login-email" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <input
                  id="login-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  autoComplete="email"
                  required
                  className="w-full pl-10 pr-4 py-2.5 bg-[#09090B] border border-white/[0.1] rounded-xl text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6] transition-all"
                />
                <Mail className="w-4 h-4 text-[#A78BFA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>

            <div>
              <label htmlFor="login-password" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'signup' ? 'Create a password (min 6 chars)' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full pl-10 pr-10 py-2.5 bg-[#09090B] border border-white/[0.1] rounded-xl text-white text-sm placeholder-zinc-500 focus:outline-none focus:border-[#8B5CF6] transition-all"
                />
                <Lock className="w-4 h-4 text-[#A78BFA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-4 rounded-xl bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>{mode === 'login' ? 'Signing In...' : 'Creating Account...'}</span>
                </>
              ) : (
                <>
                  <span>{mode === 'login' ? 'Sign In' : 'Request Access'}</span>
                  <ArrowRight className="w-4 h-4 text-white" />
                </>
              )}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-white/[0.08] flex items-center justify-center gap-2 text-[11px] text-zinc-400">
            <ShieldCheck className="w-3.5 h-3.5 text-[#8B5CF6]" />
            <span>Admin-Approved QuickJob Workspace</span>
          </div>
        </div>
      </div>
    </div>
  );
};
