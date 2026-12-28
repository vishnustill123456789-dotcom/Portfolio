import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  ArrowRight,
  Award,
  CloudSun,
  Code2,
  Cpu,
  ExternalLink,
  LogOut,
  MapPin,
  Menu,
  Moon,
  Shield,
  Sparkles,
  Sun,
  UserCircle,
  X,
  Youtube,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { getClientDeviceDetails, sendToGoogleSheet } from './lib/sheetsSync';
import { OWNER, PROJECTS, ProjectItem, SKILLS } from './data/portfolioData';
import { GlassCursor } from './components/GlassCursor';
import { IntroVideo } from './components/IntroVideo';
import { LoginGate, LoginPreFill } from './components/LoginGate';
import { Hero3D } from './components/Hero3D';
import { LocationMap } from './components/LocationMap';
import { WeatherWidget } from './components/WeatherWidget';
import { HighlightsShuffle } from './components/HighlightsShuffle';
import { ContactSection } from './components/ContactSection';
import { AdminDashboardPage } from './components/AdminDashboardPage';
import { ProfileModal } from './components/ProfileModal';
import { Footer } from './components/Footer';

const DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/folders/1c7vuLLgrADNNoTX1Isfw3yCqxU7eFrHJ';

const SKILL_ICONS = {
  cloud: CloudSun,
  sparkles: Sparkles,
  cpu: Cpu,
  code: Code2,
};

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [showIntro, setShowIntro] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [view, setView] = useState<'portfolio' | 'admin'>('portfolio');
  const [profileOpen, setProfileOpen] = useState(false);
  const [profileData, setProfileData] = useState({
    displayName: '',
    phone: '',
    location: '',
  });
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [selectedProject, setSelectedProject] = useState<ProjectItem | null>(null);

  const prefillRef = useRef<LoginPreFill>({
    phone: '',
    location: '',
    mode: 'user',
  });

  const isPortfolioAdmin =
    Boolean(user?.emailVerified) &&
    user?.email?.toLowerCase() === OWNER.email.toLowerCase();

  // Sync HTML class & meta theme color
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#05060f');
    } else {
      root.classList.remove('dark');
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute('content', '#f4f7ff');
    }
  }, [theme]);

  // Helper: send real-time login report email to tejvg24@gmail.com
  const sendLoginReportEmail = async (payload: {
    name: string;
    email: string;
    phone: string;
    location: string;
    device: string;
  }) => {
    try {
      const res = await fetch('/api/login-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        // Static host fallback (GitHub Pages)
        await fetch('https://formsubmit.co/ajax/tejvg24%40gmail.com', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Accept: 'application/json',
          },
          body: JSON.stringify({
            _subject: `[tej's portfolio Login Report] ${payload.name}`,
            Name: payload.name,
            Email: payload.email,
            Phone: payload.phone || '-',
            Location: payload.location || '-',
            Device: payload.device || '-',
            'Login Time (IST)': new Date().toLocaleString('en-IN', {
              timeZone: 'Asia/Kolkata',
              dateStyle: 'medium',
              timeStyle: 'medium',
            }),
            _captcha: 'false',
            _template: 'table',
          }),
        });
      }
    } catch {
      // Never block user login on email notification
    }
  };

  // Firebase Auth listener + record profile, phone/location, loginLogs & email report
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser || !nextUser.email) {
        setView('portfolio');
        return;
      }

      const isAdminUser =
        Boolean(nextUser.emailVerified) &&
        nextUser.email.toLowerCase() === OWNER.email.toLowerCase();

      if (prefillRef.current.mode === 'admin' && isAdminUser) {
        setView('admin');
      }

      const sessionKey = `tejs_logged_${nextUser.uid}`;
      const isNewSession =
        typeof sessionStorage !== 'undefined' && !sessionStorage.getItem(sessionKey);
      const displayName = (nextUser.displayName || 'Guest Visitor').slice(0, 100);
      const email = nextUser.email.slice(0, 120);
      const prePhone = prefillRef.current.phone.slice(0, 20);
      const preLoc = prefillRef.current.location.slice(0, 160);

      let finalPhone = prePhone;
      let finalLocation = preLoc;
      let finalName = displayName;

      const ref = doc(db, 'userProfiles', nextUser.uid);
      try {
        const snap = await getDoc(ref);
        if (snap.exists()) {
          const data = snap.data();
          const savedTheme = data.theme;
          const nextTheme: 'dark' | 'light' =
            savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark';
          setTheme(nextTheme);

          finalPhone = prePhone || String(data.phone ?? '').slice(0, 20);
          finalLocation = preLoc || String(data.location ?? '').slice(0, 160);
          finalName = String(data.displayName || displayName).slice(0, 100);

          const isValidExisting =
            Number.isInteger(data.loginCount) &&
            data.loginCount >= 1 &&
            data.loginCount <= 1000000 &&
            typeof data.firstLoginAt?.toMillis === 'function' &&
            typeof data.phone === 'string' &&
            typeof data.location === 'string';

          let updatedLoginCount = 1;
          if (isValidExisting) {
            updatedLoginCount = isNewSession
              ? Math.min(1000000, data.loginCount + 1)
              : data.loginCount;
            await updateDoc(ref, {
              displayName: finalName,
              phone: finalPhone,
              location: finalLocation,
              theme: nextTheme,
              loginCount: updatedLoginCount,
              lastSeenAt: serverTimestamp(),
            });
          } else {
            // Migrate legacy profile missing phone/location/loginCount/firstLoginAt
            await deleteDoc(ref);
            await setDoc(ref, {
              uid: nextUser.uid,
              displayName: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              theme: nextTheme,
              loginCount: 1,
              firstLoginAt: serverTimestamp(),
              lastSeenAt: serverTimestamp(),
            });
          }

          setProfileData({
            displayName: finalName,
            phone: finalPhone,
            location: finalLocation,
          });

          if (isNewSession) {
            sessionStorage.setItem(sessionKey, '1');
            const info = getClientDeviceDetails();
            await addDoc(collection(db, 'loginLogs'), {
              ownerId: nextUser.uid,
              displayName: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              userAgent: info.ua,
              loggedInAt: serverTimestamp(),
            });

            void sendToGoogleSheet({
              event: 'login',
              uid: nextUser.uid,
              name: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              loginCount: updatedLoginCount,
              device: info.deviceSummary,
              os: info.os,
              browser: info.browser,
              screen: info.screen,
              language: info.language,
              timezone: info.timezone,
              userAgent: info.ua,
              source: info.source,
              timestampIst: info.timestampIst,
            });

            void sendLoginReportEmail({
              name: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              device: info.deviceSummary,
            });
          }
        } else {
          await setDoc(ref, {
            uid: nextUser.uid,
            displayName: finalName,
            email,
            phone: finalPhone,
            location: finalLocation,
            theme: 'dark',
            loginCount: 1,
            firstLoginAt: serverTimestamp(),
            lastSeenAt: serverTimestamp(),
          });

          setProfileData({
            displayName: finalName,
            phone: finalPhone,
            location: finalLocation,
          });

          if (isNewSession) {
            sessionStorage.setItem(sessionKey, '1');
            const info = getClientDeviceDetails();
            await addDoc(collection(db, 'loginLogs'), {
              ownerId: nextUser.uid,
              displayName: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              userAgent: info.ua,
              loggedInAt: serverTimestamp(),
            });

            void sendToGoogleSheet({
              event: 'login',
              uid: nextUser.uid,
              name: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              loginCount: 1,
              device: info.deviceSummary,
              os: info.os,
              browser: info.browser,
              screen: info.screen,
              language: info.language,
              timezone: info.timezone,
              userAgent: info.ua,
              source: info.source,
              timestampIst: info.timestampIst,
            });

            void sendLoginReportEmail({
              name: finalName,
              email,
              phone: finalPhone,
              location: finalLocation,
              device: info.deviceSummary,
            });
          }
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, `userProfiles/${nextUser.uid}`);
        } catch {
          // Keep UI running smoothly
        }
      }
    });
    return () => unsub();
  }, []);

  const toggleTheme = async () => {
    const next: 'dark' | 'light' = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    if (user) {
      try {
        await updateDoc(doc(db, 'userProfiles', user.uid), {
          theme: next,
          lastSeenAt: serverTimestamp(),
        });
      } catch {
        // Silent fallback
      }
    }
  };

  const handleSaveProfile = async (vals: {
    displayName: string;
    phone: string;
    location: string;
  }) => {
    if (!user) return;
    await updateDoc(doc(db, 'userProfiles', user.uid), {
      displayName: vals.displayName,
      phone: vals.phone,
      location: vals.location,
      lastSeenAt: serverTimestamp(),
    });
    setProfileData(vals);

    if (user.email) {
      const info = getClientDeviceDetails();
      void sendToGoogleSheet({
        event: 'profile_update',
        uid: user.uid,
        name: vals.displayName,
        email: user.email,
        phone: vals.phone,
        location: vals.location,
        device: info.deviceSummary,
        os: info.os,
        browser: info.browser,
        screen: info.screen,
        language: info.language,
        timezone: info.timezone,
        userAgent: info.ua,
        source: info.source,
        timestampIst: info.timestampIst,
      });
    }
  };

  const handleSignOut = async () => {
    if (user && typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(`tejs_logged_${user.uid}`);
    }
    prefillRef.current = { phone: '', location: '', mode: 'user' };
    setView('portfolio');
    await signOut(auth);
  };

  const filteredProjects =
    activeFilter === 'all'
      ? PROJECTS
      : PROJECTS.filter((p) => p.category === activeFilter);

  return (
    <div className="relative min-h-screen overflow-x-clip">
      <GlassCursor theme={theme} />

      {/* Stage 1: Cinematic Animated Intro Video with SFX */}
      {showIntro && <IntroVideo onComplete={() => setShowIntro(false)} />}

      {/* Stage 2: Loading */}
      {!showIntro && !authReady && (
        <div className="flex min-h-screen items-center justify-center">
          <div className="glass-panel rounded-full px-6 py-3 text-xs font-bold tracking-wider">
            Loading {OWNER.brand}...
          </div>
        </div>
      )}

      {/* Stage 2: Separate User Login / Admin Login Portal */}
      {!showIntro && authReady && !user && (
        <LoginGate
          theme={theme}
          onToggleTheme={() => void toggleTheme()}
          onReplayIntro={() => setShowIntro(true)}
          onBeforeSignIn={(p) => {
            prefillRef.current = p;
          }}
        />
      )}

      {/* Stage 3A: Separate Full-Page Admin Dashboard (Owner Only) */}
      {!showIntro && authReady && user && isPortfolioAdmin && view === 'admin' && (
        <AdminDashboardPage
          theme={theme}
          driveFolderUrl={DRIVE_FOLDER_URL}
          onToggleTheme={() => void toggleTheme()}
          onBackToPortfolio={() => setView('portfolio')}
          onSignOut={() => void handleSignOut()}
        />
      )}

      {/* Stage 3B: Full 3D Portfolio */}
      {!showIntro && authReady && user && !(isPortfolioAdmin && view === 'admin') && (
        <>
          <header className="fixed left-0 right-0 top-4 z-40 px-4">
            <nav className="glass-panel mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between gap-4 rounded-2xl px-4 sm:px-6">
              <a
                href="#home"
                className="cursor-interactive flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-xl"
              >
                <span className="theme-gradient-text">{OWNER.brand}</span>
                <span className="h-2 w-2 rounded-full bg-[var(--accent-1)] shadow-[0_0_12px_var(--accent-1)]" />
              </a>

              <div className="hidden items-center gap-5 text-xs font-bold text-[var(--text-muted)] lg:flex">
                <a href="#home" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  Home
                </a>
                <a href="#about" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  About &amp; Map
                </a>
                <a href="#skills" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  Skills
                </a>
                <a href="#projects" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  Projects
                </a>
                <a href="#highlights" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  My Highlights
                </a>
                <a href="#contact" className="cursor-interactive transition hover:text-[var(--text-main)]">
                  Contact
                </a>
              </div>

              <div className="flex items-center gap-2">
                {isPortfolioAdmin && (
                  <button
                    type="button"
                    onClick={() => setView('admin')}
                    className="cursor-interactive inline-flex h-9 items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-600 px-3 text-[11px] font-extrabold text-white shadow-md transition hover:brightness-110"
                  >
                    <Shield className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Admin Page</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setProfileOpen(true)}
                  aria-label="Edit Profile"
                  title="Update Phone / Location"
                  className="cursor-interactive flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] transition hover:border-sky-400"
                >
                  <UserCircle className="h-4 w-4 text-sky-400" />
                </button>

                <button
                  type="button"
                  onClick={() => void toggleTheme()}
                  aria-label="Toggle Light/Dark theme"
                  className="cursor-interactive flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] transition hover:scale-105"
                >
                  {theme === 'dark' ? (
                    <Sun className="h-4 w-4 text-amber-300" />
                  ) : (
                    <Moon className="h-4 w-4 text-indigo-600" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={`Sign out (${user.email || 'user'})`}
                  className="cursor-interactive hidden h-9 items-center gap-1.5 rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3 text-[11px] font-bold transition hover:border-rose-400/50 hover:text-rose-500 sm:inline-flex"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>

                <button
                  type="button"
                  onClick={() => setMenuOpen((o) => !o)}
                  aria-label="Toggle menu"
                  className="cursor-interactive flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] lg:hidden"
                >
                  {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
                </button>
              </div>
            </nav>

            {menuOpen && (
              <div className="glass-panel mx-auto mt-2 flex max-w-[1180px] flex-col gap-1 rounded-2xl p-3 lg:hidden">
                {[
                  ['#home', 'Home'],
                  ['#about', 'About & Map'],
                  ['#skills', 'Skills'],
                  ['#projects', 'Projects'],
                  ['#highlights', 'My Highlights'],
                  ['#contact', 'Contact'],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMenuOpen(false)}
                    className="cursor-interactive rounded-xl px-3 py-2.5 text-sm font-semibold transition hover:bg-white/10"
                  >
                    {label}
                  </a>
                ))}
                {isPortfolioAdmin && (
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setView('admin');
                    }}
                    className="cursor-interactive flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-bold text-emerald-400"
                  >
                    <Shield className="h-4 w-4" />
                    <span>Open Admin Dashboard</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="cursor-interactive mt-1 flex items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold text-rose-500"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Logout ({user.email})</span>
                </button>
              </div>
            )}
          </header>

          <main>
            <Hero3D
              theme={theme}
              userName={profileData.displayName || user.displayName}
              onReplayIntro={() => setShowIntro(true)}
            />

            <section id="about" className="relative py-24">
              <div className="mx-auto w-[min(1180px,calc(100%-36px))]">
                <div className="mx-auto mb-14 max-w-2xl text-center">
                  <span className="glass-panel mb-3 inline-flex rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-1)]">
                    Profile &amp; Location
                  </span>
                  <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                    About <span className="theme-gradient-text">{OWNER.fullName}</span>
                  </h2>
                </div>

                <div className="grid items-start gap-8 lg:grid-cols-[0.95fr_1.05fr]">
                  <div className="flex flex-col gap-5">
                    <div className="glass-panel rounded-3xl p-7 sm:p-8">
                      <h3 className="text-2xl font-extrabold tracking-tight">
                        {OWNER.formalName}
                      </h3>
                      <p className="mt-1 text-xs font-bold uppercase tracking-wider text-[var(--accent-1)]">
                        {OWNER.role}
                      </p>
                      <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
                        I&apos;m a passionate frontend web developer and digital creator
                        based in <strong>{OWNER.address}</strong>. I build fast,
                        responsive, and visually memorable websites featuring glassmorphism,
                        interactive 3D sparkle graphics, live weather apps, and scalable
                        real-time architectures.
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)]">
                        Beyond code, I share creative tech videos on{' '}
                        <strong>YouTube</strong> and actively contribute as a{' '}
                        <strong>Google Local Guide Level 3</strong>, helping local
                        businesses shine online.
                      </p>

                      <div className="mt-6 grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3.5">
                          <div className="flex items-center gap-2 font-bold text-[var(--accent-1)]">
                            <MapPin className="h-4 w-4" />
                            <span>Address</span>
                          </div>
                          <p className="mt-1 font-semibold">Ghattu, 509129</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Telangana, India
                          </p>
                        </div>

                        <div className="rounded-2xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] p-3.5">
                          <div className="flex items-center gap-2 font-bold text-[var(--accent-2)]">
                            <Award className="h-4 w-4" />
                            <span>Recognition</span>
                          </div>
                          <p className="mt-1 font-semibold">Local Guide Lvl 3</p>
                          <p className="text-[11px] text-[var(--text-muted)]">
                            Google Contributor
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        {[
                          'Weather Checking App',
                          'Realtime Webdesigns',
                          'Problem Solving',
                          'Frontend Development',
                          'YouTube Creator',
                        ].map((chip) => (
                          <span
                            key={chip}
                            className="inline-flex items-center gap-1 rounded-full border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-3 py-1.5 text-[11px] font-bold"
                          >
                            {chip === 'YouTube Creator' && (
                              <Youtube className="h-3.5 w-3.5 text-red-500" />
                            )}
                            {chip}
                          </span>
                        ))}
                      </div>
                    </div>

                    <WeatherWidget />
                  </div>

                  <LocationMap />
                </div>
              </div>
            </section>

            <section id="skills" className="relative py-20">
              <div className="mx-auto w-[min(1180px,calc(100%-36px))]">
                <div className="mx-auto mb-12 max-w-2xl text-center">
                  <span className="glass-panel mb-3 inline-flex rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-1)]">
                    Core Capabilities
                  </span>
                  <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                    Skills &amp; <span className="theme-gradient-text">Expertise</span>
                  </h2>
                </div>

                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                  {SKILLS.map((group) => {
                    const Icon = SKILL_ICONS[group.icon];
                    return (
                      <article
                        key={group.title}
                        className="glass-panel glass-panel-hover rounded-3xl p-6"
                      >
                        <div
                          className={`mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${group.accent} text-white shadow-lg`}
                        >
                          <Icon className="h-6 w-6" />
                        </div>
                        <h3 className="text-lg font-extrabold tracking-tight">
                          {group.title}
                        </h3>
                        <ul className="mt-4 space-y-2.5 text-xs text-[var(--text-muted)]">
                          {group.items.map((item) => (
                            <li key={item} className="flex items-start gap-2">
                              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-1)]" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            <section id="projects" className="relative py-24">
              <div className="mx-auto w-[min(1180px,calc(100%-36px))]">
                <div className="mx-auto mb-10 max-w-2xl text-center">
                  <span className="glass-panel mb-3 inline-flex rounded-full px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--accent-1)]">
                    Selected Work
                  </span>
                  <h2 className="text-4xl font-extrabold tracking-tight sm:text-5xl">
                    Featured <span className="theme-gradient-text">Projects</span>
                  </h2>
                </div>

                <div className="mb-10 flex flex-wrap justify-center gap-2">
                  {[
                    ['all', 'All Projects'],
                    ['weather', 'Weather App'],
                    ['webdesign', 'Realtime Webdesigns'],
                    ['problem', 'Problem Solving'],
                    ['frontend', 'Frontend Dev'],
                    ['business', 'Client Work'],
                  ].map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setActiveFilter(id)}
                      className={`cursor-interactive rounded-full px-4 py-2 text-xs font-bold transition ${
                        activeFilter === id
                          ? 'bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] text-white shadow-lg'
                          : 'glass-panel text-[var(--text-muted)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {filteredProjects.map((project) => (
                    <article
                      key={project.id}
                      className="cursor-interactive glass-panel glass-panel-hover group flex flex-col overflow-hidden rounded-3xl"
                      onClick={() => setSelectedProject(project)}
                    >
                      <div className="relative h-48 w-full overflow-hidden">
                        <img
                          src={project.image}
                          alt={project.title}
                          className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
                        <span className="absolute left-4 top-4 rounded-full border border-white/25 bg-black/40 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-white backdrop-blur-md">
                          {project.categoryLabel}
                        </span>
                      </div>

                      <div className="flex flex-1 flex-col p-6">
                        <h3 className="text-xl font-extrabold tracking-tight">
                          {project.title}
                        </h3>
                        <p className="mt-2 flex-1 text-xs leading-relaxed text-[var(--text-muted)]">
                          {project.summary}
                        </p>

                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {project.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-lg border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)] px-2.5 py-1 text-[10px] font-bold"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            className="cursor-interactive inline-flex items-center gap-2 text-xs font-extrabold text-[var(--accent-1)] transition group-hover:translate-x-1"
                          >
                            <span>
                              {project.interactiveWeather
                                ? 'Live Preview & Details'
                                : 'View Project Details'}
                            </span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          {project.liveUrl && (
                            <a
                              href={project.liveUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="cursor-interactive inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-cyan-500 to-blue-600 px-3 py-1.5 text-[11px] font-bold text-white shadow-md transition hover:brightness-110"
                            >
                              <span>Open Live App</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>

            <HighlightsShuffle userId={user.uid} />

            <ContactSection
              userId={user.uid}
              userName={profileData.displayName || user.displayName}
              userEmail={user.email}
              emailVerified={user.emailVerified}
            />
          </main>

          <Footer />

          {profileOpen && (
            <ProfileModal
              displayName={profileData.displayName || user.displayName || 'Visitor'}
              email={user.email || ''}
              phone={profileData.phone}
              location={profileData.location}
              onSave={handleSaveProfile}
              onClose={() => setProfileOpen(false)}
            />
          )}

          {selectedProject && (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-md"
              onClick={() => setSelectedProject(null)}
            >
              <div
                className="glass-panel max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl p-6 sm:p-8"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--accent-1)]">
                      {selectedProject.categoryLabel}
                    </span>
                    <h3 className="mt-1 text-2xl font-extrabold tracking-tight">
                      {selectedProject.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedProject(null)}
                    aria-label="Close details"
                    className="cursor-interactive flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--border-glass)] bg-[var(--bg-elevated-strong)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <img
                  src={selectedProject.image}
                  alt={selectedProject.title}
                  className="mt-4 h-48 w-full rounded-2xl object-cover"
                />

                <p className="mt-4 text-sm leading-relaxed text-[var(--text-muted)]">
                  {selectedProject.details}
                </p>

                <ul className="mt-4 space-y-2 text-xs text-[var(--text-main)]">
                  {selectedProject.highlights.map((h) => (
                    <li key={h} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--accent-1)]" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                {selectedProject.interactiveWeather && (
                  <div className="mt-5">
                    <WeatherWidget />
                  </div>
                )}

                <div className="mt-6 flex flex-wrap gap-3">
                  {selectedProject.liveUrl && (
                    <a
                      href={selectedProject.liveUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="cursor-interactive inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 text-xs font-bold text-white shadow-lg transition hover:brightness-110"
                    >
                      <span>Launch Live App</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                  <a
                    href="#contact"
                    onClick={() => setSelectedProject(null)}
                    className={`cursor-interactive inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl px-4 text-xs font-bold ${
                      selectedProject.liveUrl
                        ? 'glass-panel text-[var(--text-main)]'
                        : 'bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] text-white'
                    }`}
                  >
                    <span>Discuss This Project</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setSelectedProject(null)}
                    className="cursor-interactive glass-panel h-11 rounded-2xl px-5 text-xs font-bold"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
