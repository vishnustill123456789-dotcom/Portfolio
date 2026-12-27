import { useState } from 'react';
import { Mail, Phone } from 'lucide-react';
import { OWNER } from '../data/portfolioData';

type SocialKey = 'github' | 'youtube' | 'instagram' | 'linkedin';

export function Footer() {
  const [bursting, setBursting] = useState<SocialKey | null>(null);

  const handleSocialClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    key: SocialKey,
    url: string,
  ) => {
    e.preventDefault();
    setBursting(key);
    setTimeout(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
    }, 320);
    setTimeout(() => {
      setBursting(null);
    }, 700);
  };

  return (
    <footer className="relative w-full border-t border-white/15 bg-black text-white">
      <div className="mx-auto w-[min(1180px,calc(100%-36px))] py-12">
        <div className="flex flex-col items-center justify-between gap-8 md:flex-row md:items-start">
          {/* Brand & contact details */}
          <div className="text-center md:text-left">
            <a
              href="#home"
              className="cursor-interactive inline-flex items-center gap-2 text-2xl font-extrabold tracking-tight text-white"
            >
              <span>{OWNER.brand}</span>
              <span className="h-2.5 w-2.5 rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8]" />
            </a>
            <p className="mt-2 text-xs text-white/80">
              {OWNER.fullName} • {OWNER.address}
            </p>
            <div className="mt-3 flex flex-col items-center gap-1.5 text-xs text-white/90 md:items-start">
              <a
                href={`mailto:${OWNER.email}`}
                className="cursor-interactive inline-flex items-center gap-2 transition hover:text-sky-300"
              >
                <Mail className="h-3.5 w-3.5 text-sky-400" />
                <span>{OWNER.email}</span>
              </a>
              <a
                href={`tel:${OWNER.phone}`}
                className="cursor-interactive inline-flex items-center gap-2 transition hover:text-sky-300"
              >
                <Phone className="h-3.5 w-3.5 text-sky-400" />
                <span>{OWNER.phone}</span>
              </a>
            </div>
          </div>

          {/* Navigation shortcuts */}
          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap items-center justify-center gap-5 text-xs font-semibold text-white/80"
          >
            <a href="#home" className="cursor-interactive transition hover:text-sky-300">
              Home
            </a>
            <a href="#about" className="cursor-interactive transition hover:text-sky-300">
              About &amp; Map
            </a>
            <a href="#projects" className="cursor-interactive transition hover:text-sky-300">
              Projects
            </a>
            <a href="#highlights" className="cursor-interactive transition hover:text-sky-300">
              My Highlights
            </a>
            <a href="#contact" className="cursor-interactive transition hover:text-sky-300">
              Contact
            </a>
          </nav>

          {/* Animated clickable social logos (GitHub, YouTube, Instagram, LinkedIn) */}
          <div className="flex flex-col items-center gap-3 md:items-end">
            <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">
              Connect With Me
            </span>
            <div className="flex items-center gap-3.5">
              {/* GitHub */}
              <a
                href={OWNER.socials.github}
                onClick={(e) => handleSocialClick(e, 'github', OWNER.socials.github)}
                aria-label="GitHub Profile"
                title="GitHub"
                className={`cursor-interactive relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-white transition duration-300 hover:scale-110 hover:border-white hover:bg-white hover:text-black ${
                  bursting === 'github' ? 'social-spin-pop' : ''
                }`}
              >
                {bursting === 'github' && (
                  <span className="social-shockwave pointer-events-none absolute inset-0 rounded-2xl border-2 border-sky-300" />
                )}
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55 0-.27-.01-1.17-.02-2.12-3.2.69-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.04 0 0 .97-.31 3.18 1.18a11.03 11.03 0 0 1 5.79 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.58.23 2.75.11 3.04.74.8 1.19 1.83 1.19 3.09 0 4.41-2.69 5.39-5.25 5.67.41.36.78 1.06.78 2.13 0 1.54-.01 2.78-.01 3.16 0 .31.21.67.8.55A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z" />
                </svg>
              </a>

              {/* YouTube */}
              <a
                href={OWNER.socials.youtube}
                onClick={(e) => handleSocialClick(e, 'youtube', OWNER.socials.youtube)}
                aria-label="YouTube Channel"
                title="YouTube"
                className={`cursor-interactive relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-white transition duration-300 hover:scale-110 hover:border-red-500 hover:bg-red-600 hover:text-white ${
                  bursting === 'youtube' ? 'social-spin-pop' : ''
                }`}
              >
                {bursting === 'youtube' && (
                  <span className="social-shockwave pointer-events-none absolute inset-0 rounded-2xl border-2 border-red-400" />
                )}
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.51 3.5 12 3.5 12 3.5s-7.51 0-9.38.56A3.02 3.02 0 0 0 .5 6.2 31.6 31.6 0 0 0 0 12a31.6 31.6 0 0 0 .5 5.8 3.02 3.02 0 0 0 2.12 2.14c1.87.56 9.38.56 9.38.56s7.51 0 9.38-.56a3.02 3.02 0 0 0 2.12-2.14A31.6 31.6 0 0 0 24 12a31.6 31.6 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
                </svg>
              </a>

              {/* Instagram */}
              <a
                href={OWNER.socials.instagram}
                onClick={(e) => handleSocialClick(e, 'instagram', OWNER.socials.instagram)}
                aria-label="Instagram Profile"
                title="Instagram"
                className={`cursor-interactive relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-white transition duration-300 hover:scale-110 hover:border-pink-400 hover:bg-gradient-to-tr hover:from-amber-400 hover:via-pink-500 hover:to-purple-600 hover:text-white ${
                  bursting === 'instagram' ? 'social-spin-pop' : ''
                }`}
              >
                {bursting === 'instagram' && (
                  <span className="social-shockwave pointer-events-none absolute inset-0 rounded-2xl border-2 border-pink-400" />
                )}
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z" />
                </svg>
              </a>

              {/* LinkedIn */}
              <a
                href={OWNER.socials.linkedin}
                onClick={(e) => handleSocialClick(e, 'linkedin', OWNER.socials.linkedin)}
                aria-label="LinkedIn Profile"
                title="LinkedIn"
                className={`cursor-interactive relative flex h-12 w-12 items-center justify-center rounded-2xl border border-white/25 bg-white/10 text-white transition duration-300 hover:scale-110 hover:border-sky-400 hover:bg-[#0A66C2] hover:text-white ${
                  bursting === 'linkedin' ? 'social-spin-pop' : ''
                }`}
              >
                {bursting === 'linkedin' && (
                  <span className="social-shockwave pointer-events-none absolute inset-0 rounded-2xl border-2 border-sky-400" />
                )}
                <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.36V9h3.41v1.56h.05c.47-.9 1.63-1.85 3.36-1.85 3.6 0 4.26 2.37 4.26 5.45v6.29zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.72v20.56C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.72V1.72C24 .77 23.2 0 22.22 0z" />
                </svg>
              </a>
            </div>
          </div>
        </div>

        <div className="mt-8 border-t border-white/10 pt-6 text-center text-xs text-white/65">
          © 2026 {OWNER.brand} — All Rights Reserved.
        </div>
      </div>
    </footer>
  );
}
