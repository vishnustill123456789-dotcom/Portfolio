import { useEffect, useRef, useState } from 'react';

interface GlassCursorProps {
  theme: 'dark' | 'light';
}

interface TrailPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  size: number;
  shade: number;
}

export function GlassCursor({ theme }: GlassCursorProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const pointerRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const themeRef = useRef(theme);
  const [enabled, setEnabled] = useState(false);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  useEffect(() => {
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!canHover) return;
    setEnabled(true);
    document.body.classList.add('custom-cursor-active');

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let mouseX = window.innerWidth / 2;
    let mouseY = window.innerHeight / 2;
    let ringX = mouseX;
    let ringY = mouseY;
    let visible = true;
    let hovering = false;
    let clicking = false;
    const ribbon: { x: number; y: number }[] = [];
    const sparks: TrailPoint[] = [];

    const handleCoords = (clientX: number, clientY: number, target: EventTarget | null) => {
      mouseX = clientX;
      mouseY = clientY;
      visible = true;

      ribbon.unshift({ x: mouseX, y: mouseY });
      if (ribbon.length > 28) ribbon.pop();

      if (Math.random() < 0.82) {
        sparks.push({
          x: mouseX + (Math.random() - 0.5) * 10,
          y: mouseY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.2,
          vy: (Math.random() - 0.5) * 1.2 - 0.25,
          life: 1,
          size: Math.random() * 2.8 + 1.5,
          shade: Math.random(),
        });
      }

      const el = target as HTMLElement | null;
      hovering = Boolean(
        el?.closest?.('a, button, input, textarea, [role="button"], .cursor-interactive'),
      );
    };

    const onPointerMove = (e: PointerEvent) => handleCoords(e.clientX, e.clientY, e.target);
    const onMouseMove = (e: MouseEvent) => handleCoords(e.clientX, e.clientY, e.target);

    const onDown = () => {
      clicking = true;
      for (let i = 0; i < 14; i++) {
        const angle = (Math.PI * 2 * i) / 14 + Math.random() * 0.35;
        const speed = 2.0 + Math.random() * 2.8;
        sparks.push({
          x: mouseX,
          y: mouseY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: Math.random() * 3.2 + 1.8,
          shade: Math.random(),
        });
      }
    };

    const onUp = () => {
      clicking = false;
    };

    const onLeave = () => {
      visible = false;
    };

    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });
    window.addEventListener('pointerdown', onDown, { passive: true });
    window.addEventListener('pointerup', onUp, { passive: true });
    document.addEventListener('mouseleave', onLeave);

    let raf = 0;
    const render = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      ringX += (mouseX - ringX) * 0.22;
      ringY += (mouseY - ringY) * 0.22;

      const isDark = themeRef.current === 'dark';

      // Bold, unmistakable sky-blue gradient ribbon tail
      if (visible && ribbon.length > 2) {
        for (let i = 0; i < ribbon.length - 1; i++) {
          const p0 = ribbon[i];
          const p1 = ribbon[i + 1];
          const t = 1 - i / ribbon.length;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineCap = 'round';
          ctx.lineWidth = t * (hovering ? 16 : 11);
          const r = Math.round(186 - 184 * (1 - t));
          const g = Math.round(230 - 98 * (1 - t));
          const b = Math.round(253 - 54 * (1 - t));
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${t * (isDark ? 0.85 : 0.78)})`;
          ctx.stroke();
        }
      }

      // Bright sky-blue gradient sparkle particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.03;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        ctx.fillStyle =
          s.shade > 0.5
            ? `rgba(186, 230, 253, ${s.life})`
            : `rgba(14, 165, 233, ${s.life})`;
        ctx.fill();
      }

      if (ringRef.current) {
        const scale = clicking ? 0.82 : hovering ? 1.42 : 1;
        ringRef.current.style.opacity = visible ? '1' : '0';
        ringRef.current.style.transform = `translate3d(${ringX - 19}px, ${ringY - 19}px, 0) scale(${scale})`;
      }

      if (pointerRef.current) {
        const scale = clicking ? 0.86 : hovering ? 1.15 : 1;
        pointerRef.current.style.opacity = visible ? '1' : '0';
        pointerRef.current.style.transform = `translate3d(${mouseX - 3}px, ${mouseY - 2}px, 0) scale(${scale})`;
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
      document.body.classList.remove('custom-cursor-active');
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointerup', onUp);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, []);

  if (!enabled) return null;

  return (
    <>
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 z-[99990]"
        aria-hidden="true"
      />

      {/* Vibrant sky-blue trailing ring halo */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[99991] h-[38px] w-[38px] rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.28) 0%, rgba(14,165,233,0.12) 65%, transparent 100%)',
          border: '2.5px solid #38bdf8',
          boxShadow:
            theme === 'dark'
              ? '0 0 22px rgba(56,189,248,0.9), 0 0 42px rgba(14,165,233,0.55)'
              : '0 0 18px rgba(2,132,199,0.75), 0 2px 10px rgba(14,165,233,0.45)',
          opacity: 1,
        }}
      />

      {/* Bold, crisp, fully visible sky-blue gradient arrow pointer with white outline */}
      <div
        ref={pointerRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[99992] origin-top-left"
        style={{
          filter:
            theme === 'dark'
              ? 'drop-shadow(0 0 10px rgba(56,189,248,0.95)) drop-shadow(0 2px 6px rgba(0,0,0,0.8))'
              : 'drop-shadow(0 0 8px rgba(14,165,233,0.85)) drop-shadow(0 2px 6px rgba(15,23,42,0.45))',
          opacity: 1,
        }}
      >
        <svg width="28" height="32" viewBox="0 0 28 32" fill="none">
          <defs>
            <linearGradient id="skyCursorGrad" x1="0" y1="0" x2="26" y2="30" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#e0f2fe" />
              <stop offset="35%" stopColor="#38bdf8" />
              <stop offset="75%" stopColor="#0ea5e9" />
              <stop offset="100%" stopColor="#0369a1" />
            </linearGradient>
          </defs>
          <path
            d="M3 2L24.5 14.2L14.3 17.1L11.2 28L3 2Z"
            fill="url(#skyCursorGrad)"
            stroke="#ffffff"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
        </svg>
      </div>
    </>
  );
}
