import { useCallback, useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { OWNER } from '../data/portfolioData';

interface IntroVideoProps {
  onComplete: () => void;
}

const DURATION_MS = 6800;

export function IntroVideo({ onComplete }: IntroVideoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const lastScenePlayedRef = useRef<number>(0);
  const mutedRef = useRef<boolean>(false);
  const fadingRef = useRef<boolean>(false);

  const [elapsed, setElapsed] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const getAudioContext = useCallback(() => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;
    if (!audioCtxRef.current || audioCtxRef.current.state === 'closed') {
      audioCtxRef.current = new AudioCtx();
    }
    return audioCtxRef.current;
  }, []);

  const ensureUnlocked = useCallback(async () => {
    const ctx = getAudioContext();
    if (!ctx) return null;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        // Autoplay blocked until user gesture
      }
    }
    const unlocked = ctx.state === 'running';
    setAudioBlocked(!unlocked);
    return unlocked ? ctx : null;
  }, [getAudioContext]);

  // Helper: filtered noise whoosh sweep
  const playWhoosh = useCallback(
    (ctx: AudioContext, startFreq: number, endFreq: number, duration: number, volume: number) => {
      const sampleRate = ctx.sampleRate;
      const frameCount = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(1, frameCount, sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < frameCount; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 2.6;
      const now = ctx.currentTime;
      filter.frequency.setValueAtTime(startFreq, now);
      filter.frequency.exponentialRampToValueAtTime(endFreq, now + duration);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume, now + duration * 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start(now);
      noise.stop(now + duration + 0.05);
    },
    [],
  );

  // Scene-synced cinematic SFX engine
  const playSceneSfx = useCallback(
    async (sceneNum: number) => {
      if (mutedRef.current) return;
      const ctx = await ensureUnlocked();
      if (!ctx) return;
      const now = ctx.currentTime;

      if (sceneNum === 1) {
        // Scene 1: Deep cosmic riser + stardust whoosh sweep
        playWhoosh(ctx, 180, 1450, 1.9, 0.14);

        const sub = ctx.createOscillator();
        const subGain = ctx.createGain();
        sub.type = 'sine';
        sub.frequency.setValueAtTime(52, now);
        sub.frequency.exponentialRampToValueAtTime(104, now + 1.8);
        subGain.gain.setValueAtTime(0.0001, now);
        subGain.gain.exponentialRampToValueAtTime(0.18, now + 0.45);
        subGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.1);
        sub.connect(subGain);
        subGain.connect(ctx.destination);
        sub.start(now);
        sub.stop(now + 2.15);

        // Soft ambient shimmer notes
        [392, 587.33].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.25);
          g.gain.setValueAtTime(0.0001, now + i * 0.25);
          g.gain.exponentialRampToValueAtTime(0.04, now + i * 0.25 + 0.35);
          g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.25 + 1.6);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(now + i * 0.25);
          osc.stop(now + i * 0.25 + 1.7);
        });
      } else if (sceneNum === 2) {
        // Scene 2: Title drop impact boom + crystalline ascending chime chord
        const boom = ctx.createOscillator();
        const boomGain = ctx.createGain();
        boom.type = 'sine';
        boom.frequency.setValueAtTime(140, now);
        boom.frequency.exponentialRampToValueAtTime(36, now + 0.75);
        boomGain.gain.setValueAtTime(0.0001, now);
        boomGain.gain.exponentialRampToValueAtTime(0.28, now + 0.03);
        boomGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
        boom.connect(boomGain);
        boomGain.connect(ctx.destination);
        boom.start(now);
        boom.stop(now + 1.15);

        playWhoosh(ctx, 2200, 320, 0.85, 0.09);

        // Sparkling arpeggio chord reveal
        const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          const t = now + idx * 0.09;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.052, t + 0.04);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.85);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 1.9);
        });
      } else if (sceneNum === 3) {
        // Scene 3: Portal warp whoosh + high crystalline exit chime
        playWhoosh(ctx, 320, 2400, 1.4, 0.14);

        const warp = ctx.createOscillator();
        const warpGain = ctx.createGain();
        warp.type = 'sawtooth';
        const lp = ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(300, now);
        lp.frequency.exponentialRampToValueAtTime(1600, now + 1.2);
        warp.frequency.setValueAtTime(110, now);
        warp.frequency.exponentialRampToValueAtTime(440, now + 1.45);
        warpGain.gain.setValueAtTime(0.0001, now);
        warpGain.gain.exponentialRampToValueAtTime(0.04, now + 0.4);
        warpGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.6);
        warp.connect(lp);
        lp.connect(warpGain);
        warpGain.connect(ctx.destination);
        warp.start(now);
        warp.stop(now + 1.65);

        [880, 1174.66, 1567.98].forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = 'sine';
          const t = now + 0.25 + i * 0.14;
          osc.frequency.setValueAtTime(freq, t);
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.048, t + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
          osc.connect(g);
          g.connect(ctx.destination);
          osc.start(t);
          osc.stop(t + 1.25);
        });
      }
    },
    [ensureUnlocked, playWhoosh],
  );

  // Subtle sci-fi UI button click blip
  const playUiBlip = useCallback(
    async (freq = 760) => {
      if (mutedRef.current) return;
      const ctx = await ensureUnlocked();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + 0.08);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.06, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
    },
    [ensureUnlocked],
  );

  const finishIntro = useCallback(() => {
    if (fadingRef.current) return;
    fadingRef.current = true;
    setFadingOut(true);
    void playUiBlip(920);
    setTimeout(onComplete, 550);
  }, [onComplete, playUiBlip]);

  // Attempt automatic audio start on mount + unlock cleanly on first user gesture
  useEffect(() => {
    void playSceneSfx(1);
    lastScenePlayedRef.current = 1;

    const unlock = () => {
      if (!mutedRef.current) {
        void ensureUnlocked().then((ctx) => {
          if (ctx) {
            void playSceneSfx(lastScenePlayedRef.current || 1);
          }
        });
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('touchstart', unlock, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
      if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, [ensureUnlocked, playSceneSfx]);

  // Timeline clock
  useEffect(() => {
    if (!playing) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = now - last;
      last = now;
      setElapsed((prev) => {
        const next = prev + dt;
        if (next >= DURATION_MS) {
          finishIntro();
          return DURATION_MS;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, finishIntro]);

  const scene = elapsed < 2200 ? 1 : elapsed < 4700 ? 2 : 3;

  // Trigger scene SFX on scene transition
  useEffect(() => {
    if (!playing) return;
    if (scene !== lastScenePlayedRef.current) {
      lastScenePlayedRef.current = scene;
      void playSceneSfx(scene);
    }
  }, [scene, playing, playSceneSfx]);

  // 60fps warp-speed sparkle particle film canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener('resize', resize);

    const count = 260;
    const stars = Array.from({ length: count }, () => ({
      x: (Math.random() - 0.5) * 2000,
      y: (Math.random() - 0.5) * 1400,
      z: Math.random() * 1400 + 80,
      hue: [195, 215, 270, 325, 45][Math.floor(Math.random() * 5)],
      size: Math.random() * 2 + 0.7,
    }));

    let raf = 0;
    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      const cx = w / 2;
      const cy = h / 2;

      ctx.fillStyle = 'rgba(4, 5, 14, 0.24)';
      ctx.fillRect(0, 0, w, h);

      const speed = playing ? 16 : 2;
      for (const s of stars) {
        const prevZ = s.z;
        s.z -= speed;
        if (s.z <= 20) {
          s.z = 1400;
          s.x = (Math.random() - 0.5) * 2000;
          s.y = (Math.random() - 0.5) * 1400;
          continue;
        }
        const px = cx + (s.x / prevZ) * 460;
        const py = cy + (s.y / prevZ) * 460;
        const x = cx + (s.x / s.z) * 460;
        const y = cy + (s.y / s.z) * 460;
        const alpha = Math.min(1, (1400 - s.z) / 900);

        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(x, y);
        ctx.strokeStyle = `hsla(${s.hue}, 95%, 78%, ${alpha * 0.8})`;
        ctx.lineWidth = s.size * alpha * 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, s.size * alpha * 1.1, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${s.hue}, 100%, 92%, ${alpha})`;
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
    };
  }, [playing]);

  const progress = Math.min(100, (elapsed / DURATION_MS) * 100);

  const handleRestart = () => {
    setElapsed(0);
    setPlaying(true);
    lastScenePlayedRef.current = 1;
    if (!mutedRef.current) {
      void playSceneSfx(1);
    }
  };

  const toggleSound = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    mutedRef.current = nextMuted;
    if (!nextMuted) {
      void playSceneSfx(scene);
    }
  };

  const enableSoundFromBanner = () => {
    setMuted(false);
    mutedRef.current = false;
    void playSceneSfx(scene);
  };

  return (
    <div
      className={`fixed inset-0 z-[100] flex flex-col justify-between overflow-hidden bg-[#04050e] text-white transition-all duration-700 ${
        fadingOut ? 'pointer-events-none scale-105 opacity-0' : 'opacity-100'
      }`}
    >
      {/* Generated widescreen futuristic portal backdrop with Ken Burns motion */}
      <img
        src={`${import.meta.env.BASE_URL}images/intro-portal.jpg`}
        alt=""
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
        style={{ animation: 'kenBurnsPortal 7.5s ease-in-out infinite alternate' }}
      />

      {/* Real-time 60fps warp-speed particle tunnel */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none absolute inset-0 h-full w-full mix-blend-screen"
        aria-hidden="true"
      />

      {/* Cinematic letterbox vignette */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at center, rgba(4,5,14,0.12) 0%, rgba(4,5,14,0.72) 72%, rgba(4,5,14,0.96) 100%)',
        }}
      />

      {/* Top cinema header */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 py-5 md:px-10">
        <div className="flex items-center gap-2.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 backdrop-blur-md">
          <span className="h-2 w-2 animate-pulse rounded-full bg-sky-400 shadow-[0_0_12px_#38bdf8]" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.2em] text-sky-200">
            Cinematic Intro • 3D SFX
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {audioBlocked && !muted && (
            <button
              type="button"
              onClick={enableSoundFromBanner}
              className="cursor-interactive inline-flex animate-pulse items-center gap-2 rounded-full border border-sky-300/60 bg-sky-500/25 px-3.5 py-2 text-xs font-bold text-sky-100 shadow-[0_0_24px_rgba(56,189,248,0.45)] backdrop-blur-md"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Tap for Sound Effects</span>
            </button>
          )}

          <button
            type="button"
            onClick={finishIntro}
            className="cursor-interactive inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white backdrop-blur-md transition hover:scale-105 hover:border-sky-300/60 hover:bg-sky-400/20"
          >
            <span>Skip Intro</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Center animated film typography scenes */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 text-center">
        {scene === 1 && (
          <div key="s1" style={{ animation: 'introTitleIn 1.1s cubic-bezier(0.22,1,0.36,1) both' }}>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.42em] text-sky-300/90 md:text-sm">
              Entering Digital Universe
            </p>
            <h1 className="bg-gradient-to-r from-white via-sky-200 to-violet-300 bg-clip-text text-4xl font-extrabold tracking-tight text-transparent sm:text-6xl md:text-7xl">
              Millions of Sparkles.
              <br />
              One Vision.
            </h1>
          </div>
        )}

        {scene === 2 && (
          <div key="s2" style={{ animation: 'introTitleIn 1.0s cubic-bezier(0.22,1,0.36,1) both' }}>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.38em] text-fuchsia-300/90 md:text-sm">
              Crafted By {OWNER.fullName}
            </p>
            <h1 className="bg-gradient-to-r from-sky-300 via-white to-fuchsia-300 bg-clip-text text-5xl font-extrabold tracking-tight text-transparent sm:text-7xl md:text-8xl">
              {OWNER.brand}
            </h1>
            <p className="mt-4 text-sm text-slate-200/80 md:text-base">
              Weather Apps • Realtime Webdesigns • Problem Solving • 3D Frontend
            </p>
          </div>
        )}

        {scene === 3 && (
          <div key="s3" style={{ animation: 'introTitleIn 0.85s cubic-bezier(0.22,1,0.36,1) both' }}>
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-sky-300/40 bg-sky-400/10 shadow-[0_0_50px_rgba(56,189,248,0.45)] backdrop-blur-xl">
              <div className="h-6 w-6 rotate-45 rounded-sm bg-gradient-to-tr from-sky-300 to-violet-400 shadow-[0_0_24px_#38bdf8]" />
            </div>
            <p className="font-mono text-xs uppercase tracking-[0.38em] text-sky-200 md:text-sm">
              Opening Secure Google Sign-In Gate
            </p>
            <p className="mt-2 text-xs text-slate-300/75">Ghattu, Telangana 509129</p>
          </div>
        )}
      </div>

      {/* Bottom video player control bar */}
      <div className="relative z-10 mx-auto w-full max-w-3xl px-6 pb-7">
        <div className="rounded-2xl border border-white/15 bg-black/45 p-3.5 backdrop-blur-xl">
          <div className="mb-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/15">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 via-violet-400 to-pink-400 transition-[width] duration-75"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-slate-200">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  void playUiBlip(660);
                  setPlaying((p) => !p);
                }}
                aria-label={playing ? 'Pause intro' : 'Play intro'}
                className="cursor-interactive flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
              >
                {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                aria-label="Replay intro"
                className="cursor-interactive flex h-8 w-8 items-center justify-center rounded-full bg-white/10 transition hover:bg-white/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={toggleSound}
                aria-label={muted ? 'Enable sound' : 'Mute sound'}
                className={`cursor-interactive flex h-8 w-8 items-center justify-center rounded-full transition ${
                  !muted ? 'bg-sky-500/35 text-sky-200 ring-1 ring-sky-400/60' : 'bg-white/10 hover:bg-white/20'
                }`}
              >
                {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <span className="ml-2 font-mono text-[11px] tabular-nums text-slate-300">
                0:0{Math.min(6, Math.floor(elapsed / 1000))} / 0:06
              </span>
            </div>

            <button
              type="button"
              onClick={finishIntro}
              className="cursor-interactive rounded-full bg-gradient-to-r from-sky-500 to-violet-500 px-3.5 py-1.5 text-[11px] font-bold text-white shadow-[0_0_20px_rgba(56,189,248,0.4)] transition hover:brightness-110"
            >
              Enter Login →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
