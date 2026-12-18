import React, { useEffect, useState } from 'react';

/** Subtle optional desktop cursor ambient glow (disabled on touch/mobile & reduced-motion; never blocks clicks) */
export const CursorGlow: React.FC<{ enabled?: boolean }> = ({ enabled = true }) => {
  const [pos, setPos] = useState<{ x: number; y: number; active: boolean; interactive: boolean }>({
    x: -999,
    y: -999,
    active: false,
    interactive: false,
  });

  useEffect(() => {
    if (!enabled) return;
    const fine = window.matchMedia?.('(pointer: fine)').matches;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduced) return;

    let raf = 0;
    const onMove = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(target?.closest('a, button, input, select, [role="button"]'));
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        setPos({ x: e.clientX, y: e.clientY, active: true, interactive: isInteractive });
      });
    };
    const onLeave = () => setPos((p) => ({ ...p, active: false }));

    window.addEventListener('mousemove', onMove, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseleave', onLeave);
    };
  }, [enabled]);

  if (!enabled || !pos.active) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[5] transition-opacity duration-300"
      style={{
        background: `radial-gradient(${pos.interactive ? '260px' : '200px'} circle at ${pos.x}px ${pos.y}px, ${
          pos.interactive ? 'rgba(34, 211, 238, 0.08)' : 'rgba(139, 92, 246, 0.06)'
        }, transparent 75%)`,
      }}
    />
  );
};
