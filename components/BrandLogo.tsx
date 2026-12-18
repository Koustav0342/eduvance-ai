import React from 'react';

export const BrandLogo: React.FC<{ size?: number; showText?: boolean }> = ({ size = 32, showText = true }) => (
  <div className="inline-flex items-center gap-2.5 select-none">
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" aria-label="EDUVANCE AI Logo">
      <defs>
        <linearGradient id="edvGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B5CF6" />
          <stop offset="55%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#22D3EE" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="10" fill="var(--edv-surface)" stroke="url(#edvGrad)" strokeWidth="2" />
      <path d="M12 14L20 9.5L28 14V26L20 30.5L12 26V14Z" stroke="url(#edvGrad)" strokeWidth="1.8" strokeLinejoin="round" />
      <path d="M12 14L20 18.5L28 14M20 18.5V30.5" stroke="#22D3EE" strokeWidth="1.6" strokeLinecap="round" />
      <circle cx="20" cy="18.5" r="2.6" fill="#8B5CF6" stroke="#F8FAFC" strokeWidth="1" />
    </svg>
    {showText && (
      <div className="flex flex-col leading-none">
        <span className="text-sm font-bold tracking-wider text-white">
          EDUVANCE <span className="bg-gradient-to-r from-violet-400 to-cyan-300 bg-clip-text text-transparent">AI</span>
        </span>
        <span className="text-[10px] font-medium tracking-widest text-slate-400 uppercase mt-0.5">Academic OS</span>
      </div>
    )}
  </div>
);
