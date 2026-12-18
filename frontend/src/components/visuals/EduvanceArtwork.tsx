import React from 'react';

/** Original connected-lattice SVG loader communicating EDUVANCE AI's multi-agent network */
export const EduvanceLatticeLoader: React.FC<{ size?: number; label?: string }> = ({
  size = 48,
  label = 'Synchronizing academic intelligence...',
}) => (
  <div className="flex flex-col items-center justify-center gap-3 py-10">
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-label={label}>
      <defs>
        <linearGradient id="edvLoadGrad" x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="24" stroke="url(#edvLoadGrad)" strokeOpacity="0.25" strokeWidth="1.5" strokeDasharray="4 4" />
      <path d="M32 10L51 21V43L32 54L13 43V21L32 10Z" stroke="url(#edvLoadGrad)" strokeWidth="1.5" strokeOpacity="0.55" />
      <path d="M32 10V32M51 21L32 32M13 21L32 32M32 54V32" stroke="#22D3EE" strokeWidth="1.2" strokeOpacity="0.45" />
      <circle cx="32" cy="10" r="3" fill="#8B5CF6" className="animate-pulse" />
      <circle cx="51" cy="21" r="2.5" fill="#22D3EE" className="animate-pulse" />
      <circle cx="13" cy="21" r="2.5" fill="#3B82F6" className="animate-pulse" />
      <circle cx="32" cy="32" r="4.2" fill="#8B5CF6" stroke="#E2E8F0" strokeWidth="1.2" />
    </svg>
    {label && <span className="text-xs font-medium tracking-wide text-slate-400">{label}</span>}
  </div>
);

/** Original Empty State Constellation Illustration */
export const EmptyConstellationArt: React.FC<{ className?: string }> = ({ className = 'w-28 h-24' }) => (
  <svg viewBox="0 0 140 110" fill="none" className={className} aria-hidden="true">
    <defs>
      <linearGradient id="emptyGrad" x1="10" y1="10" x2="130" y2="100" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.8" />
        <stop offset="100%" stopColor="#22D3EE" stopOpacity="0.8" />
      </linearGradient>
    </defs>
    <ellipse cx="70" cy="56" rx="54" ry="22" transform="rotate(-14 70 56)" stroke="url(#emptyGrad)" strokeOpacity="0.3" strokeDasharray="3 4" />
    <ellipse cx="70" cy="56" rx="40" ry="34" transform="rotate(20 70 56)" stroke="#8B5CF6" strokeOpacity="0.2" />
    <path d="M36 68L70 36L104 54L74 82L36 68Z" stroke="url(#emptyGrad)" strokeWidth="1.4" strokeOpacity="0.55" />
    <circle cx="70" cy="36" r="5" fill="#8B5CF6" fillOpacity="0.85" />
    <circle cx="36" cy="68" r="3.5" fill="#22D3EE" fillOpacity="0.8" />
    <circle cx="104" cy="54" r="4" fill="#3B82F6" fillOpacity="0.8" />
    <circle cx="74" cy="82" r="3.5" fill="#C4B5FD" fillOpacity="0.8" />
  </svg>
);

/** Static fallback emblem for IntelligenceCore3D on reduced-motion or non-WebGL devices */
export const StaticIntelligenceCoreSVG: React.FC = () => (
  <div className="relative flex items-center justify-center w-full h-full min-h-[280px]">
    <svg viewBox="0 0 280 280" fill="none" className="w-64 h-64 sm:w-72 sm:h-72 drop-shadow-[0_0_32px_rgba(139,92,246,0.28)]" aria-label="EDUVANCE Intelligence Core">
      <defs>
        <radialGradient id="coreHalo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#8B5CF6" stopOpacity="0.38" />
          <stop offset="60%" stopColor="#22D3EE" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#07080F" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ringGrad" x1="30" y1="30" x2="250" y2="250" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <circle cx="140" cy="140" r="128" fill="url(#coreHalo)" />
      <ellipse cx="140" cy="140" rx="108" ry="42" transform="rotate(-24 140 140)" stroke="url(#ringGrad)" strokeOpacity="0.55" strokeWidth="1.5" />
      <ellipse cx="140" cy="140" rx="108" ry="42" transform="rotate(32 140 140)" stroke="#22D3EE" strokeOpacity="0.45" strokeWidth="1.3" strokeDasharray="5 5" />
      <circle cx="140" cy="140" r="76" stroke="#8B5CF6" strokeOpacity="0.28" strokeWidth="1.2" />
      <polygon points="140,78 192,110 192,170 140,202 88,170 88,110" fill="#0D101C" fillOpacity="0.7" stroke="url(#ringGrad)" strokeWidth="2" />
      <path d="M140 78V202M88 110L192 170M192 110L88 170" stroke="#22D3EE" strokeOpacity="0.4" strokeWidth="1.2" />
      <circle cx="140" cy="140" r="14" fill="#8B5CF6" stroke="#F8FAFC" strokeWidth="1.5" />
      <circle cx="52" cy="108" r="5" fill="#22D3EE" />
      <circle cx="228" cy="168" r="5" fill="#8B5CF6" />
      <circle cx="195" cy="76" r="4.5" fill="#3B82F6" />
      <circle cx="90" cy="204" r="4" fill="#C4B5FD" />
    </svg>
  </div>
);
