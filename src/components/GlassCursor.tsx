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
    let visible = false;
    let hovering = false;
    let clicking = false;
    const ribbon: { x: number; y: number }[] = [];
    const sparks: TrailPoint[] = [];

    const handleCoords = (clientX: number, clientY: number, target: EventTarget | null) => {
      mouseX = clientX;
      mouseY = clientY;
      visible = true;

      ribbon.unshift({ x: mouseX, y: mouseY });
      if (ribbon.length > 26) ribbon.pop();

      if (Math.random() < 0.78) {
        sparks.push({
          x: mouseX + (Math.random() - 0.5) * 10,
          y: mouseY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 1.15,
          vy: (Math.random() - 0.5) * 1.15 - 0.25,
          life: 1,
          size: Math.random() * 2.6 + 1.4,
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
      for (let i = 0; i < 12; i++) {
        const angle = (Math.PI * 2 * i) / 12 + Math.random() * 0.35;
        const speed = 1.8 + Math.random() * 2.6;
        sparks.push({
          x: mouseX,
          y: mouseY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          size: Math.random() * 3.0 + 1.5,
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

      // Sky-blue gradient ribbon tail following the visible native cursor pointer
      if (visible && ribbon.length > 2) {
        for (let i = 0; i < ribbon.length - 1; i++) {
          const p0 = ribbon[i];
          const p1 = ribbon[i + 1];
          const t = 1 - i / ribbon.length;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineCap = 'round';
          ctx.lineWidth = t * (hovering ? 13 : 9);
          const r = Math.round(186 - 184 * (1 - t));
          const g = Math.round(230 - 98 * (1 - t));
          const b = Math.round(253 - 54 * (1 - t));
          ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${t * (isDark ? 0.72 : 0.62)})`;
          ctx.stroke();
        }
      }

      // Sky-blue gradient sparkle particles
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.life -= 0.032;
        if (s.life <= 0) {
          sparks.splice(i, 1);
          continue;
        }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * s.life, 0, Math.PI * 2);
        ctx.fillStyle =
          s.shade > 0.5
            ? `rgba(186, 230, 253, ${s.life * 0.92})`
            : `rgba(14, 165, 233, ${s.life * 0.9})`;
        ctx.fill();
      }

      if (ringRef.current) {
        const scale = clicking ? 0.78 : hovering ? 1.45 : 1;
        ringRef.current.style.opacity = visible ? '1' : '0';
        ringRef.current.style.transform = `translate3d(${ringX - 18}px, ${ringY - 18}px, 0) scale(${scale})`;
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(raf);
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
      {/* Vibrant sky-blue gradient trailing ring around the real visible mouse pointer */}
      <div
        ref={ringRef}
        aria-hidden="true"
        className="pointer-events-none fixed left-0 top-0 z-[99991] h-9 w-9 rounded-full"
        style={{
          background:
            'radial-gradient(circle, rgba(56,189,248,0.22) 0%, rgba(14,165,233,0.1) 65%, transparent 100%)',
          border: '2px solid #38bdf8',
          boxShadow:
            theme === 'dark'
              ? '0 0 20px rgba(56,189,248,0.85), 0 0 38px rgba(14,165,233,0.45)'
              : '0 0 16px rgba(2,132,199,0.65), 0 2px 10px rgba(14,165,233,0.35)',
          opacity: 0,
        }}
      />
    </>
  );
}
