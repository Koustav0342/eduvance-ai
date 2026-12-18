import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../contexts/ThemeContext';

export type BackgroundVariant = 'landing' | 'dashboard' | 'ai' | 'research' | 'focus' | 'auth';

const VARIANT_CONFIG: Record<
  BackgroundVariant,
  { particleCountDesktop: number; particleCountMobile: number; connectDist: number; opacity: number; auroraOpacity: number }
> = {
  landing: { particleCountDesktop: 44, particleCountMobile: 18, connectDist: 130, opacity: 0.75, auroraOpacity: 0.45 },
  auth: { particleCountDesktop: 34, particleCountMobile: 14, connectDist: 120, opacity: 0.65, auroraOpacity: 0.4 },
  ai: { particleCountDesktop: 36, particleCountMobile: 14, connectDist: 125, opacity: 0.55, auroraOpacity: 0.25 },
  research: { particleCountDesktop: 30, particleCountMobile: 12, connectDist: 115, opacity: 0.5, auroraOpacity: 0.24 },
  dashboard: { particleCountDesktop: 18, particleCountMobile: 0, connectDist: 100, opacity: 0.35, auroraOpacity: 0.16 },
  focus: { particleCountDesktop: 0, particleCountMobile: 0, connectDist: 0, opacity: 0, auroraOpacity: 0.12 },
};

export const LivingBackground: React.FC<{ variant?: BackgroundVariant }> = ({ variant = 'dashboard' }) => {
  const { resolved } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [parallax, setParallax] = useState({ x: 0, y: 0 });
  const cfg = VARIANT_CONFIG[variant];

  // Subtle pointer parallax only on fine-pointer desktop & non-focus pages
  useEffect(() => {
    if (variant === 'focus') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const finePointer = window.matchMedia?.('(pointer: fine)').matches;
    if (reduced || !finePointer) return;

    let raf = 0;
    const onMove = (e: MouseEvent) => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const nx = (e.clientX / window.innerWidth - 0.5) * 18;
        const ny = (e.clientY / window.innerHeight - 0.5) * 18;
        setParallax({ x: nx, y: ny });
      });
    };
    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
    };
  }, [variant]);

  // Performance-guarded Particle Intelligence Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const count = reduced ? 0 : isMobile ? cfg.particleCountMobile : cfg.particleCountDesktop;
    if (count === 0) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = container.clientWidth);
    let height = (canvas.height = container.clientHeight);
    let isVisible = true;
    let rafId = 0;
    const pointer = { x: -9999, y: -9999 };

    const particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: (Math.random() - 0.5) * 0.28,
      r: 1.1 + Math.random() * 1.7,
      alpha: 0.25 + Math.random() * 0.55,
      hue: Math.random() > 0.5 ? '139, 92, 246' : '34, 211, 238',
    }));

    const onResize = () => {
      if (!canvas || !container) return;
      width = canvas.width = container.clientWidth;
      height = canvas.height = container.clientHeight;
    };

    const onMouseMove = (e: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;
    };

    const obs = new IntersectionObserver(
      (entries) => {
        isVisible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    obs.observe(container);

    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('mousemove', onMouseMove, { passive: true });

    const draw = () => {
      if (!document.hidden && isVisible) {
        ctx.clearRect(0, 0, width, height);
        const lineOpacityScale = resolved === 'light' ? 0.22 : 0.32;

        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0 || p.x > width) p.vx *= -1;
          if (p.y < 0 || p.y > height) p.vy *= -1;

          // Subtle cursor repulsion/attraction
          const dxp = pointer.x - p.x;
          const dyp = pointer.y - p.y;
          const distP = Math.hypot(dxp, dyp);
          if (distP < 140 && distP > 1) {
            p.x += (dxp / distP) * 0.14;
            p.y += (dyp / distP) * 0.14;
          }

          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(${p.hue}, ${p.alpha * cfg.opacity})`;
          ctx.fill();

          for (let j = i + 1; j < particles.length; j++) {
            const q = particles[j];
            const dist = Math.hypot(p.x - q.x, p.y - q.y);
            if (dist < cfg.connectDist) {
              const strength = 1 - dist / cfg.connectDist;
              ctx.beginPath();
              ctx.moveTo(p.x, p.y);
              ctx.lineTo(q.x, q.y);
              ctx.strokeStyle = `rgba(139, 92, 246, ${strength * lineOpacityScale * cfg.opacity})`;
              ctx.lineWidth = 0.8;
              ctx.stroke();
            }
          }
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('mousemove', onMouseMove);
    };
  }, [cfg, resolved]);

  return (
    <div ref={containerRef} className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Layered Aurora Gradients */}
      <div
        className="absolute -top-40 -left-32 h-[520px] w-[520px] rounded-full blur-[120px] transition-transform duration-700 ease-out"
        style={{
          opacity: resolved === 'light' ? cfg.auroraOpacity * 0.45 : cfg.auroraOpacity,
          background: 'radial-gradient(circle, rgba(139,92,246,0.55) 0%, rgba(59,130,246,0.18) 55%, transparent 75%)',
          transform: `translate3d(${parallax.x}px, ${parallax.y}px, 0)`,
        }}
      />
      <div
        className="absolute top-1/3 -right-32 h-[480px] w-[480px] rounded-full blur-[130px] transition-transform duration-700 ease-out"
        style={{
          opacity: resolved === 'light' ? cfg.auroraOpacity * 0.35 : cfg.auroraOpacity * 0.85,
          background: 'radial-gradient(circle, rgba(34,211,238,0.45) 0%, rgba(99,102,241,0.16) 55%, transparent 75%)',
          transform: `translate3d(${-parallax.x * 0.8}px, ${-parallax.y * 0.8}px, 0)`,
        }}
      />
      {variant !== 'focus' && (
        <div
          className="absolute bottom-[-160px] left-1/3 h-[420px] w-[620px] rounded-full blur-[140px]"
          style={{
            opacity: resolved === 'light' ? cfg.auroraOpacity * 0.25 : cfg.auroraOpacity * 0.65,
            background: 'radial-gradient(circle, rgba(167,139,250,0.35) 0%, transparent 70%)',
          }}
        />
      )}

      {/* Subtle Particle Intelligence Canvas */}
      <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />
    </div>
  );
};
