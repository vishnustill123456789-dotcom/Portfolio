import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowDownRight, Play, Sparkles, MapPin } from 'lucide-react';
import { OWNER } from '../data/portfolioData';

interface Hero3DProps {
  theme: 'dark' | 'light';
  userName?: string | null;
  onReplayIntro: () => void;
}

const VERTEX_SHADER = `
  uniform float uTime;
  uniform vec2 uMouse;
  uniform float uPixelRatio;
  uniform float uIsDark;

  attribute float aSize;
  attribute float aPhase;
  attribute float aColorMix;
  attribute float aLayer;

  varying float vAlpha;
  varying float vColorMix;
  varying float vGlow;

  void main() {
    vec3 pos = position;

    // Gentle orbital breathing
    float wave = sin(uTime * 0.55 + aPhase) * 0.14;
    pos += normalize(pos + vec3(0.0001)) * wave * (aLayer < 0.5 ? 0.45 : 1.0);

    // Subtle differential drift for outer stardust
    if (aLayer > 0.5) {
      float ang = uTime * 0.045 + aPhase * 0.15;
      float ca = cos(ang * 0.18);
      float sa = sin(ang * 0.18);
      pos.xz = mat2(ca, -sa, sa, ca) * pos.xz;
    }

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    vec4 projected = projectionMatrix * mvPosition;
    vec2 ndc = projected.xy / max(0.0001, projected.w);

    // Mouse cursor magnetic swirl & ripple displacement in screen-space
    vec2 diff = ndc - uMouse;
    float dist = length(diff);
    float influence = smoothstep(0.68, 0.0, dist);
    float swirlAngle = influence * (aLayer < 0.5 ? 0.95 : 0.6);
    vec2 dir = normalize(diff + vec2(0.0001));
    vec2 tangent = vec2(-dir.y, dir.x);

    mvPosition.xy += (dir * influence * 0.58 + tangent * swirlAngle * 0.34);
    mvPosition.z += influence * 0.48 * sin(uTime * 2.4 + aPhase);

    // Sparkle twinkle effect
    float twinkle = 0.45 + 0.55 * sin(uTime * (2.2 + aPhase * 0.3) + aPhase * 6.2831);
    float sizePx = aSize * uPixelRatio * (1.0 + influence * 1.15) * (0.72 + twinkle * 0.58);
    gl_PointSize = clamp(sizePx * (14.0 / max(1.5, -mvPosition.z)), 1.0, 26.0);

    vAlpha = (0.28 + twinkle * 0.62) * (aLayer < 0.5 ? 0.9 : 0.55) + influence * 0.32;
    vColorMix = aColorMix;
    vGlow = influence;

    gl_Position = projectionMatrix * mvPosition;
  }
`;

const FRAGMENT_SHADER = `
  uniform float uIsDark;
  varying float vAlpha;
  varying float vColorMix;
  varying float vGlow;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;

    // Soft transparent glowing sparkle dot core + halo
    float core = smoothstep(0.18, 0.0, d);
    float halo = smoothstep(0.5, 0.05, d);
    float shape = core * 0.95 + halo * 0.48;

    // Dark mode palette: pearl white, cyan, electric violet, rose gold
    vec3 darkA = vec3(0.22, 0.74, 0.97); // cyan
    vec3 darkB = vec3(0.66, 0.33, 0.97); // violet
    vec3 darkC = vec3(0.96, 0.98, 1.00); // sparkle white
    vec3 darkColor = vColorMix < 0.5
      ? mix(darkA, darkB, vColorMix * 2.0)
      : mix(darkB, darkC, (vColorMix - 0.5) * 2.0);
    darkColor = mix(darkColor, vec3(1.0, 1.0, 1.0), vGlow * 0.55 + core * 0.25);

    // Light mode palette: deep cobalt, vibrant rose, teal-slate
    vec3 lightA = vec3(0.11, 0.36, 0.92); // cobalt
    vec3 lightB = vec3(0.88, 0.11, 0.28); // crimson-rose
    vec3 lightC = vec3(0.05, 0.58, 0.53); // teal
    vec3 lightColor = vColorMix < 0.5
      ? mix(lightA, lightB, vColorMix * 2.0)
      : mix(lightB, lightC, (vColorMix - 0.5) * 2.0);
    lightColor = mix(lightColor, vec3(0.15, 0.28, 0.75), vGlow * 0.35);

    vec3 color = mix(lightColor, darkColor, uIsDark);
    float alpha = shape * vAlpha * mix(0.62, 0.85, uIsDark);
    gl_FragColor = vec4(color, alpha);
  }
`;

export function Hero3D({ theme, userName, onReplayIntro }: Hero3DProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const materialRef = useRef<THREE.ShaderMaterial | null>(null);
  const [webglFallback, setWebglFallback] = useState(false);

  useEffect(() => {
    if (materialRef.current) {
      materialRef.current.uniforms.uIsDark.value = theme === 'dark' ? 1.0 : 0.0;
      materialRef.current.blending =
        theme === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending;
      materialRef.current.needsUpdate = true;
    }
  }, [theme]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const scene = new THREE.Scene();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(54, width / height, 0.1, 100);
    camera.position.z = 8.4;

    const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    renderer.setClearColor(0x000000, 0);
    container.appendChild(renderer.domElement);

    // 65,000 shimmering GPU sparkle particles across 3D torus knot + celestial shell + deep ambient cloud
    const isMobile = window.innerWidth < 768;
    const totalCount = isMobile ? 28000 : 65000;
    const positions = new Float32Array(totalCount * 3);
    const sizes = new Float32Array(totalCount);
    const phases = new Float32Array(totalCount);
    const colorMix = new Float32Array(totalCount);
    const layers = new Float32Array(totalCount);

    const coreCount = Math.floor(totalCount * 0.48);
    const shellCount = Math.floor(totalCount * 0.26);

    for (let i = 0; i < totalCount; i++) {
      const i3 = i * 3;
      if (i < coreCount) {
        // Sculptural 3D torus-knot ribbon constellation (p=3, q=5) shifted right on desktop
        const u = Math.random() * Math.PI * 2;
        const p = 3;
        const q = 5;
        const r = (2.15 + Math.cos(q * u) * 0.72);
        const tubeRadius = Math.pow(Math.random(), 0.7) * 0.58;
        const tubeAngle = Math.random() * Math.PI * 2;

        const baseX = r * Math.cos(p * u);
        const baseY = r * Math.sin(p * u);
        const baseZ = Math.sin(q * u) * 1.15;

        positions[i3] = baseX + Math.cos(tubeAngle) * tubeRadius;
        positions[i3 + 1] = baseY + Math.sin(tubeAngle) * tubeRadius;
        positions[i3 + 2] = baseZ + (Math.random() - 0.5) * 0.6;
        sizes[i] = Math.random() * 1.9 + 0.65;
        layers[i] = 0.0;
      } else if (i < coreCount + shellCount) {
        // Transparent glowing outer spherical halo shell
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const radius = 3.2 + Math.random() * 1.15;
        positions[i3] = radius * Math.sin(phi) * Math.cos(theta);
        positions[i3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
        positions[i3 + 2] = radius * Math.cos(phi);
        sizes[i] = Math.random() * 1.4 + 0.5;
        layers[i] = 0.25;
      } else {
        // Vast cosmic sparkle dust cloud filling viewport depth
        positions[i3] = (Math.random() - 0.5) * 24;
        positions[i3 + 1] = (Math.random() - 0.5) * 14;
        positions[i3 + 2] = (Math.random() - 0.5) * 12 - 2.0;
        sizes[i] = Math.random() * 1.55 + 0.45;
        layers[i] = 1.0;
      }
      phases[i] = Math.random() * Math.PI * 2;
      colorMix[i] = Math.random();
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
    geometry.setAttribute('aColorMix', new THREE.BufferAttribute(colorMix, 1));
    geometry.setAttribute('aLayer', new THREE.BufferAttribute(layers, 1));

    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending: theme === 'dark' ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: {
        uTime: { value: 0 },
        uMouse: { value: new THREE.Vector2(0, 0) },
        uPixelRatio: { value: pixelRatio },
        uIsDark: { value: theme === 'dark' ? 1.0 : 0.0 },
      },
    });
    materialRef.current = material;

    const points = new THREE.Points(geometry, material);
    if (!isMobile) {
      points.position.x = 1.9;
    } else {
      points.position.y = -0.35;
      points.scale.setScalar(0.76);
    }
    scene.add(points);

    const targetMouse = new THREE.Vector2(0, 0);
    const currentMouse = new THREE.Vector2(0, 0);

    const onPointerMove = (e: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ny = -(((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      targetMouse.set(nx, ny);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      points.position.x = w < 900 ? 0 : 1.9;
      points.scale.setScalar(w < 768 ? 0.72 : 1.0);
    };
    window.addEventListener('resize', onResize);

    let raf = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      raf = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      currentMouse.lerp(targetMouse, 0.065);
      material.uniforms.uTime.value = t;
      material.uniforms.uMouse.value.copy(currentMouse);

      points.rotation.y = t * 0.12 + currentMouse.x * 0.42;
      points.rotation.x = Math.sin(t * 0.18) * 0.16 - currentMouse.y * 0.28;

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      materialRef.current = null;
    };
  }, []);

  return (
    <section
      id="home"
      className="relative flex min-h-screen w-full items-center overflow-hidden pb-16 pt-28"
    >
      {/* Full-bleed WebGL 3D sparkle particle universe */}
      <div
        ref={containerRef}
        className="absolute inset-0 z-0 h-full w-full"
        aria-label="Interactive 3D sparkle dotted particle object"
      />

      {webglFallback && (
        <img
          src={`${import.meta.env.BASE_URL}images/sparkle-3d.jpg`}
          alt="3D Sparkle Particle Constellation"
          className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-50"
        />
      )}

      {/* Subtle readability gradient on left side */}
      <div
        className="pointer-events-none absolute inset-0 z-[1]"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(95deg, rgba(5,6,15,0.82) 0%, rgba(5,6,15,0.42) 48%, rgba(5,6,15,0.08) 100%)'
              : 'linear-gradient(95deg, rgba(244,247,255,0.88) 0%, rgba(244,247,255,0.46) 48%, rgba(244,247,255,0.05) 100%)',
        }}
      />

      <div className="relative z-10 mx-auto w-[min(1180px,calc(100%-36px))]">
        <div className="max-w-2xl">
          <div className="glass-panel mb-6 inline-flex items-center gap-2.5 rounded-full px-4 py-2 text-xs font-semibold">
            <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-emerald-400 shadow-[0_0_12px_#34d399]" />
            <span>
              {userName ? `Welcome, ${userName.split(' ')[0]} • ` : ''}
              Live Interactive 3D Portfolio
            </span>
          </div>

          <p className="mb-2 font-mono text-xs font-semibold uppercase tracking-[0.26em] text-[var(--accent-1)] sm:text-sm">
            {OWNER.brand}
          </p>

          <h1 className="text-5xl font-extrabold leading-[1.02] tracking-tight sm:text-6xl lg:text-7xl">
            <span className="block">{OWNER.fullName.split(' ').slice(0, 2).join(' ')}</span>
            <span className="theme-gradient-text mt-1 block">
              {OWNER.fullName.split(' ').slice(2).join(' ')}
            </span>
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            Frontend Web Developer crafting 3D sparkle interfaces,{' '}
            <strong className="font-semibold text-[var(--text-main)]">
              Weather Checking Apps
            </strong>
            ,{' '}
            <strong className="font-semibold text-[var(--text-main)]">
              Realtime Webdesigns
            </strong>
            , and scalable problem-solving web experiences. Move your cursor to bend the
            sparkling particle sculpture.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3.5">
            <a
              href="#projects"
              className="cursor-interactive inline-flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--accent-1)] to-[var(--accent-2)] px-6 text-sm font-bold text-white shadow-[0_14px_34px_rgba(56,189,248,0.28)] transition duration-300 hover:-translate-y-0.5 hover:brightness-110"
            >
              <span>Explore Projects</span>
              <ArrowDownRight className="h-4 w-4" />
            </a>

            <a
              href="#contact"
              className="cursor-interactive glass-panel inline-flex h-12 items-center gap-2 rounded-2xl px-6 text-sm font-bold transition hover:-translate-y-0.5 hover:border-[var(--border-glow)]"
            >
              <span>Send Message</span>
            </a>

            <button
              type="button"
              onClick={onReplayIntro}
              className="cursor-interactive glass-panel inline-flex h-12 items-center gap-2 rounded-2xl px-4 text-xs font-semibold text-[var(--text-muted)] transition hover:text-[var(--text-main)]"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Intro Film</span>
            </button>
          </div>

          <div className="mt-9 flex flex-wrap items-center gap-5 text-xs font-semibold text-[var(--text-muted)]">
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-[var(--accent-1)]" />
              65,000 GPU Sparkle Dots
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-[var(--accent-2)]" />
              {OWNER.address}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
