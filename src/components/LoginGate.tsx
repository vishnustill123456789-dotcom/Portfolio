import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { ExternalLink, Moon, Play, ShieldCheck, Sparkles, Sun } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { OWNER } from '../data/portfolioData';

interface LoginGateProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onReplayIntro: () => void;
}

export function LoginGate({ theme, onToggleTheme, onReplayIntro }: LoginGateProps) {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showExternalLink, setShowExternalLink] = useState(
    () => typeof window !== 'undefined' && window.self !== window.top,
  );

  const standaloneUrl = (() => {
    if (typeof window === 'undefined') return 'http://localhost:8080';
    const url = new URL(window.location.href);
    if (url.hostname === '127.0.0.1') {
      url.hostname = 'localhost';
    }
    return url.toString();
  })();

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);

    if (typeof window !== 'undefined' && window.location.hostname === '127.0.0.1') {
      const target = new URL(window.location.href);
      target.hostname = 'localhost';
      window.location.replace(target.toString());
      return;
    }

    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/popup-closed-by-user' ||
        code === 'auth/cancelled-popup-request' ||
        code === 'auth/unauthorized-domain'
      ) {
        setShowExternalLink(true);
        setErrorMsg(
          code === 'auth/unauthorized-domain'
            ? 'This domain is still propagating for Google Sign-In. Wait a moment and reload, or open in a standalone browser tab.'
            : 'Google Sign-In popup was blocked or closed. Please allow popups or open in a new browser tab.',
        );
      } else {
        setErrorMsg('Unable to sign in with Google right now. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden px-5 py-12">
      {/* Ambient portal background image with soft glass tint */}
      <img
        src={`${import.meta.env.BASE_URL}images/sparkle-3d.jpg`}
        alt=""
        className={`pointer-events-none absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
          theme === 'dark' ? 'opacity-35' : 'opacity-15'
        }`}
      />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            theme === 'dark'
              ? 'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.16), rgba(5,6,15,0.88) 70%)'
              : 'radial-gradient(circle at 50% 45%, rgba(37,99,235,0.14), rgba(244,247,255,0.92) 70%)',
        }}
      />

      {/* Top utility controls */}
      <div className="fixed left-0 right-0 top-5 z-20 mx-auto flex w-[min(1160px,calc(100%-32px))] items-center justify-between">
        <button
          type="button"
          onClick={onReplayIntro}
          className="cursor-interactive glass-panel inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition hover:scale-105"
        >
          <Play className="h-3.5 w-3.5" />
          <span>Replay Intro</span>
        </button>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle light or dark mode"
          className="cursor-interactive glass-panel inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition hover:scale-105"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="h-3.5 w-3.5 text-amber-300" />
              <span>Light Mode</span>
            </>
          ) : (
            <>
              <Moon className="h-3.5 w-3.5 text-indigo-600" />
              <span>Dark Mode</span>
            </>
          )}
        </button>
      </div>

      {/* Main frosted glass sign-in card */}
      <div className="glass-panel relative z-10 w-full max-w-md rounded-3xl p-8 text-center sm:p-10">
        <div className="mx-auto mb-5 inline-flex items-center gap-2 rounded-full border border-[var(--border-glow)] bg-[var(--bg-elevated-strong)] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--accent-1)]">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Exclusive 3D Access</span>
        </div>

        <h1 className="theme-gradient-text text-4xl font-extrabold tracking-tight sm:text-5xl">
          {OWNER.brand}
        </h1>
        <p className="mt-2 text-sm font-semibold text-[var(--text-main)]">
          {OWNER.fullName}
        </p>
        <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
          Sign in with your Google account to unlock the interactive 3D sparkle portfolio,
          live Weather Checking App, My Highlights shuffle deck, and direct message portal.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="cursor-interactive group relative flex h-13 w-full items-center justify-center gap-3 overflow-hidden rounded-2xl border border-white/25 bg-white px-5 text-sm font-bold text-slate-900 shadow-[0_14px_34px_rgba(37,99,235,0.22)] transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_rgba(56,189,248,0.34)] disabled:opacity-65"
          >
            {/* Official multi-color Google G mark */}
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            <span>{loading ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          {showExternalLink && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="cursor-interactive glass-panel inline-flex h-11 items-center justify-center gap-2 rounded-2xl text-xs font-semibold text-[var(--accent-1)] transition hover:brightness-110"
            >
              <span>Open in Browser to Sign In</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-rose-500/35 bg-rose-500/10 p-3 text-left text-xs leading-relaxed text-rose-500 dark:text-rose-300"
          >
            {errorMsg}
          </div>
        )}

        <div className="mt-6 flex items-center justify-center gap-2 text-[11px] text-[var(--text-muted)]">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
          <span>Protected by Google Account Sign-In • {OWNER.shortLocation}</span>
        </div>
      </div>
    </div>
  );
}
