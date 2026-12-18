import React from 'react';

/** Subtle deep-obsidian starfield & cosmic orbital arcs for dark backgrounds (zero CPU loops) */
export const DarkAtmosphericBackdrop: React.FC = () => (
  <svg
    className="pointer-events-none fixed inset-0 w-full h-full opacity-70 dark:opacity-100 hidden dark:block"
    viewBox="0 0 1440 900"
    preserveAspectRatio="xMidYMid slice"
    fill="none"
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="nebulaViolet" cx="25%" cy="18%" r="48%">
        <stop offset="0%" stopColor="#8B7CFF" stopOpacity="0.18" />
        <stop offset="65%" stopColor="#635BFF" stopOpacity="0.05" />
        <stop offset="100%" stopColor="#06070D" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="nebulaCyan" cx="82%" cy="22%" r="42%">
        <stop offset="0%" stopColor="#56C7F2" stopOpacity="0.14" />
        <stop offset="60%" stopColor="#3B82F6" stopOpacity="0.04" />
        <stop offset="100%" stopColor="#06070D" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="arcStroke" x1="120" y1="80" x2="1320" y2="780" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B7CFF" stopOpacity="0.22" />
        <stop offset="50%" stopColor="#56C7F2" stopOpacity="0.14" />
        <stop offset="100%" stopColor="#8B7CFF" stopOpacity="0" />
      </linearGradient>
    </defs>

    <rect width="1440" height="900" fill="url(#nebulaViolet)" />
    <rect width="1440" height="900" fill="url(#nebulaCyan)" />

    <ellipse cx="720" cy="420" rx="640" ry="240" transform="rotate(-11 720 420)" stroke="url(#arcStroke)" strokeWidth="1" />
    <ellipse cx="720" cy="440" rx="510" ry="310" transform="rotate(14 720 440)" stroke="url(#arcStroke)" strokeWidth="0.8" strokeDasharray="4 8" />

    {/* Static deep star dust */}
    <circle cx="140" cy="180" r="1.4" fill="#A99EFF" fillOpacity="0.55" />
    <circle cx="310" cy="95" r="1" fill="#56C7F2" fillOpacity="0.6" />
    <circle cx="540" cy="145" r="1.2" fill="#F4F5FA" fillOpacity="0.35" />
    <circle cx="890" cy="110" r="1.5" fill="#8B7CFF" fillOpacity="0.5" />
    <circle cx="1180" cy="190" r="1.2" fill="#56C7F2" fillOpacity="0.55" />
    <circle cx="1310" cy="340" r="1.1" fill="#F4F5FA" fillOpacity="0.3" />
    <circle cx="220" cy="540" r="1.3" fill="#56C7F2" fillOpacity="0.4" />
    <circle cx="1060" cy="640" r="1.4" fill="#A99EFF" fillOpacity="0.45" />
    <circle cx="670" cy="760" r="1" fill="#F4F5FA" fillOpacity="0.3" />
  </svg>
);

/** Luminous Dark Vector Flow Diagram for the Universal PYQ Intelligence Engine */
export const PyqPipelineIllustration: React.FC = () => (
  <svg viewBox="0 0 640 210" fill="none" className="w-full h-auto" aria-label="PYQ Intelligence Document Pipeline Diagram">
    <defs>
      <linearGradient id="pipeLine" x1="40" y1="105" x2="600" y2="105" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B7CFF" />
        <stop offset="50%" stopColor="#56C7F2" />
        <stop offset="100%" stopColor="#35C98B" />
      </linearGradient>
      <linearGradient id="nodeGlass" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#1B2238" />
        <stop offset="100%" stopColor="#0E1322" />
      </linearGradient>
    </defs>

    {/* Connecting energy rails */}
    <path d="M90 105 H550" stroke="url(#pipeLine)" strokeWidth="2" strokeOpacity="0.45" strokeDasharray="5 5" />
    <path d="M90 105 C180 42, 260 42, 320 105 C380 168, 460 168, 550 105" stroke="url(#pipeLine)" strokeWidth="1.6" strokeOpacity="0.7" />

    {/* Stage 1 */}
    <rect x="24" y="54" width="128" height="102" rx="14" fill="url(#nodeGlass)" stroke="#8B7CFF" strokeOpacity="0.45" />
    <circle cx="48" cy="78" r="8" fill="#8B7CFF" fillOpacity="0.22" stroke="#8B7CFF" />
    <text x="64" y="82" fill="#F4F5FA" fontSize="11" fontWeight="600">1. Multi-Upload</text>
    <text x="40" y="106" fill="#A0A8BA" fontSize="9.5">PDF · Scanned · IMG</text>
    <text x="40" y="122" fill="#A0A8BA" fontSize="9.5">DOCX · Auto-Detect</text>
    <rect x="40" y="134" width="84" height="8" rx="4" fill="#8B7CFF" fillOpacity="0.3" />

    {/* Stage 2 */}
    <rect x="186" y="38" width="128" height="102" rx="14" fill="url(#nodeGlass)" stroke="#56C7F2" strokeOpacity="0.45" />
    <circle cx="210" cy="62" r="8" fill="#56C7F2" fillOpacity="0.22" stroke="#56C7F2" />
    <text x="226" y="66" fill="#F4F5FA" fontSize="11" fontWeight="600">2. Segment</text>
    <text x="202" y="90" fill="#A0A8BA" fontSize="9.5">OCR + Subquestions</text>
    <text x="202" y="106" fill="#A0A8BA" fontSize="9.5">Marks &amp; Bloom Tags</text>
    <rect x="202" y="118" width="92" height="8" rx="4" fill="#56C7F2" fillOpacity="0.32" />

    {/* Stage 3 */}
    <rect x="348" y="68" width="128" height="102" rx="14" fill="url(#nodeGlass)" stroke="#8B7CFF" strokeOpacity="0.45" />
    <circle cx="372" cy="92" r="8" fill="#8B7CFF" fillOpacity="0.22" stroke="#8B7CFF" />
    <text x="388" y="96" fill="#F4F5FA" fontSize="11" fontWeight="600">3. Cluster</text>
    <text x="364" y="120" fill="#A0A8BA" fontSize="9.5">Exact + TF-IDF Cosine</text>
    <text x="364" y="136" fill="#A0A8BA" fontSize="9.5">Taxonomy Mapping</text>
    <rect x="364" y="148" width="88" height="8" rx="4" fill="#8B7CFF" fillOpacity="0.35" />

    {/* Stage 4 */}
    <rect x="492" y="54" width="128" height="102" rx="14" fill="url(#nodeGlass)" stroke="#35C98B" strokeOpacity="0.45" />
    <circle cx="516" cy="78" r="8" fill="#35C98B" fillOpacity="0.22" stroke="#35C98B" />
    <text x="532" y="82" fill="#F4F5FA" fontSize="11" fontWeight="600">4. Prioritize</text>
    <text x="508" y="106" fill="#A0A8BA" fontSize="9.5">Frequency · Recency</text>
    <text x="508" y="122" fill="#A0A8BA" fontSize="9.5">12-Section Exam Notes</text>
    <rect x="508" y="134" width="96" height="8" rx="4" fill="#35C98B" fillOpacity="0.35" />
  </svg>
);

/** Dark Orbital Architecture Graphic illustrating connected EDUVANCE subsystems */
export const EcosystemOrbitDiagram: React.FC = () => (
  <svg viewBox="0 0 420 320" fill="none" className="w-full h-auto max-w-md mx-auto" aria-label="EDUVANCE Connected Intelligence Architecture">
    <defs>
      <radialGradient id="orbitGlow" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#8B7CFF" stopOpacity="0.35" />
        <stop offset="55%" stopColor="#56C7F2" stopOpacity="0.12" />
        <stop offset="100%" stopColor="#06070D" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="orbitRing" x1="40" y1="40" x2="380" y2="280" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stopColor="#8B7CFF" stopOpacity="0.7" />
        <stop offset="100%" stopColor="#56C7F2" stopOpacity="0.7" />
      </linearGradient>
    </defs>

    <circle cx="210" cy="160" r="140" fill="url(#orbitGlow)" />
    <ellipse cx="210" cy="160" rx="160" ry="64" transform="rotate(-18 210 160)" stroke="url(#orbitRing)" strokeOpacity="0.45" strokeWidth="1.2" />
    <ellipse cx="210" cy="160" rx="145" ry="72" transform="rotate(24 210 160)" stroke="#56C7F2" strokeOpacity="0.35" strokeWidth="1.1" strokeDasharray="4 5" />
    <circle cx="210" cy="160" r="95" stroke="#8B7CFF" strokeOpacity="0.25" strokeWidth="1" />

    {/* Lines from center to satellites */}
    <path d="M210 160 L92 92 M210 160 L330 96 M210 160 L82 224 M210 160 L336 226 M210 160 L210 52 M210 160 L210 268" stroke="#8B7CFF" strokeOpacity="0.35" strokeWidth="1.2" />

    {/* Center Hub */}
    <circle cx="210" cy="160" r="34" fill="#121726" stroke="url(#orbitRing)" strokeWidth="2" />
    <text x="210" y="157" textAnchor="middle" fill="#F4F5FA" fontSize="10" fontWeight="700">EDUVANCE</text>
    <text x="210" y="170" textAnchor="middle" fill="#56C7F2" fontSize="8.5" fontWeight="600">CORE</text>

    {/* Satellites */}
    {[
      { x: 92, y: 92, label: 'PYQ Studio', color: '#8B7CFF' },
      { x: 330, y: 96, label: 'RAG Tutor', color: '#56C7F2' },
      { x: 210, y: 52, label: '16 Agents', color: '#A99EFF' },
      { x: 82, y: 224, label: 'Research', color: '#56C7F2' },
      { x: 336, y: 226, label: 'Digital Twin', color: '#F2B45D' },
      { x: 210, y: 268, label: 'Knowledge DAG', color: '#35C98B' },
    ].map((sat) => (
      <g key={sat.label}>
        <rect x={sat.x - 42} y={sat.y - 14} width="84" height="28" rx="8" fill="#121726" stroke={sat.color} strokeOpacity="0.6" />
        <text x={sat.x} y={sat.y + 4} textAnchor="middle" fill="#F4F5FA" fontSize="9.5" fontWeight="600">{sat.label}</text>
      </g>
    ))}
  </svg>
);

/** Calm dark breathing visualization for Focus Studio & Relaxing Music */
export const FocusBreathingOrb: React.FC<{ active: boolean; musicPlaying: boolean }> = ({ active, musicPlaying }) => (
  <div className="relative flex items-center justify-center w-44 h-44 mx-auto select-none" aria-hidden="true">
    <div
      className={`absolute inset-0 rounded-full bg-gradient-to-tr from-[#8B7CFF]/25 via-[#635BFF]/15 to-[#56C7F2]/25 blur-2xl ${
        active || musicPlaying ? 'edv-orb-breathe' : 'opacity-40'
      }`}
    />
    <svg viewBox="0 0 180 180" fill="none" className="relative w-44 h-44">
      <defs>
        <linearGradient id="focusRing" x1="20" y1="20" x2="160" y2="160" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#8B7CFF" />
          <stop offset="50%" stopColor="#56C7F2" />
          <stop offset="100%" stopColor="#35C98B" />
        </linearGradient>
      </defs>
      <circle cx="90" cy="90" r="78" stroke="url(#focusRing)" strokeOpacity="0.28" strokeWidth="1.5" strokeDasharray="4 6" />
      <circle cx="90" cy="90" r="64" stroke="url(#focusRing)" strokeOpacity={active || musicPlaying ? '0.65' : '0.25'} strokeWidth="2" />
      <circle cx="90" cy="90" r="50" fill="#0B0E18" fillOpacity="0.88" stroke="#8B7CFF" strokeOpacity="0.28" />
      {/* Harmonic audio bars inside the orb */}
      {[56, 68, 80, 90, 100, 112, 124].map((x, idx) => {
        const heights = [14, 24, 34, 42, 34, 24, 14];
        const h = musicPlaying ? heights[idx] : Math.round(heights[idx] * 0.45);
        return (
          <rect
            key={x}
            x={x - 2}
            y={90 - h / 2}
            width="4"
            height={h}
            rx="2"
            fill={idx % 2 === 0 ? '#8B7CFF' : '#56C7F2'}
            fillOpacity={musicPlaying ? '0.88' : '0.45'}
          />
        );
      })}
    </svg>
  </div>
);
