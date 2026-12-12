import React from 'react';
import { BotProfile } from '../types/chess';

interface BotAvatarProps {
  bot: BotProfile;
  sizeClass?: string;
  roundedClass?: string;
}

const DoctorDoomPortrait: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
    <defs>
      <linearGradient id="doomBg" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#091C16" />
        <stop offset="100%" stopColor="#121820" />
      </linearGradient>
      <linearGradient id="doomCloak" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#107A4E" />
        <stop offset="100%" stopColor="#073D27" />
      </linearGradient>
      <linearGradient id="doomSteel" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#D4DBE3" />
        <stop offset="50%" stopColor="#8491A3" />
        <stop offset="100%" stopColor="#465160" />
      </linearGradient>
    </defs>
    <rect width="120" height="120" fill="url(#doomBg)" />
    <path d="M0 90h120M30 0v120M90 0v120" stroke="#10B981" strokeOpacity="0.12" strokeWidth="1" />
    <path
      d="M14 120c2-34 15-52 24-60 4-24 12-40 22-40s18 16 22 40c9 8 22 26 24 60H14z"
      fill="url(#doomCloak)"
      stroke="#06291A"
      strokeWidth="2"
    />
    <path
      d="M34 48c3-16 14-26 26-26s23 10 26 26c2 14-3 32-10 42H44c-7-10-12-28-10-42z"
      fill="#06120E"
    />
    <path
      d="M42 42c0-10 8-17 18-17s18 7 18 17l-2 25c-1 10-7 16-16 16s-15-6-16-16l-2-25z"
      fill="url(#doomSteel)"
      stroke="#232A34"
      strokeWidth="1.8"
    />
    <path d="M43 44l17 5 17-5" fill="none" stroke="#232A34" strokeWidth="2.5" strokeLinejoin="round" />
    <path d="M46 49l9 2-2 4-7-2z" fill="#34D399" />
    <path d="M74 49l-9 2 2 4 7-2z" fill="#34D399" />
    <rect x="51" y="64" width="18" height="10" rx="2" fill="#2A3340" stroke="#1B212A" strokeWidth="1.2" />
    <path d="M55 64v10M60 64v10M65 64v10" stroke="#9AA6B5" strokeWidth="1.3" />
    <circle cx="34" cy="96" r="5" fill="#D4AF37" stroke="#57430B" strokeWidth="1.5" />
    <circle cx="86" cy="96" r="5" fill="#D4AF37" stroke="#57430B" strokeWidth="1.5" />
    <path d="M39 96c14 6 28 6 42 0" fill="none" stroke="#D4AF37" strokeWidth="2" strokeDasharray="4 3" />
  </svg>
);

const MegaTronPortrait: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
    <rect width="120" height="120" fill="#1A1216" />
    <circle cx="60" cy="52" r="46" fill="#F43F5E" fillOpacity="0.1" />
    <path d="M18 120l10-32 32-8 32 8 10 32H18z" fill="#334155" stroke="#0F172A" strokeWidth="2" />
    <path d="M42 82l18 16 18-16" fill="none" stroke="#F43F5E" strokeWidth="2" />
    <path
      d="M35 34l10-12h30l10 12-4 36-21 12-21-12-4-36z"
      fill="#64748B"
      stroke="#1E293B"
      strokeWidth="2"
    />
    <path d="M45 22l15 10 15-10" fill="none" stroke="#CBD5E1" strokeWidth="2" />
    <rect x="43" y="45" width="34" height="8" rx="2" fill="#0F172A" />
    <rect x="46" y="47" width="12" height="4" rx="1" fill="#FB7185" />
    <rect x="62" y="47" width="12" height="4" rx="1" fill="#FB7185" />
    <path d="M49 66h22" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
    <circle cx="88" cy="100" r="8" fill="#0F172A" fillOpacity="0.7" />
    <path d="M88 95l3 6h-6l3-6z" fill="#F43F5E" />
  </svg>
);

const MrBrilliantPortrait: React.FC = () => (
  <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
    <rect width="120" height="120" fill="#0E1A22" />
    <circle cx="60" cy="48" r="46" fill="#22D3EE" fillOpacity="0.12" />
    {/* Crown / Brilliant Aura */}
    <path d="M40 24l8-8 12 8 12-8 8 8" fill="none" stroke="#22D3EE" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    {/* Suit */}
    <path d="M18 120c4-28 20-38 42-38s38 10 42 38H18z" fill="#1E293B" />
    <path d="M48 82l12 18 12-18" fill="#F8FAFC" />
    <path d="M57 86l3 14 3-14z" fill="#22D3EE" />
    {/* Head */}
    <rect x="52" y="70" width="16" height="14" rx="5" fill="#E6B997" />
    <path d="M40 48c0-13 9-22 20-22s20 9 20 22c0 14-9 25-20 25s-20-11-20-25z" fill="#E6B997" />
    <path d="M39 44c2-14 11-21 21-21s19 7 21 21c-6-6-13-8-21-8s-15 2-21 8z" fill="#1E293B" />
    <circle cx="52" cy="51" r="2.2" fill="#0F172A" />
    <circle cx="68" cy="51" r="2.2" fill="#0F172A" />
    <path d="M53 62c4 2.5 10 2.5 14 0" fill="none" stroke="#7C432B" strokeWidth="2" strokeLinecap="round" />
    <circle cx="86" cy="100" r="8" fill="#0B141A" fillOpacity="0.7" />
    <text x="86" y="103" textAnchor="middle" fill="#22D3EE" fontSize="9" fontWeight="bold" fontFamily="monospace">
      !!
    </text>
  </svg>
);

const ClassicCharacterSvg: React.FC<{ bot: BotProfile }> = ({ bot }) => {
  const paletteMap: Record<
    string,
    { bg: string; jacket: string; accent: string; hair: string; skin: string }
  > = {
    jack: { bg: '#1D2516', jacket: '#4D7C0F', accent: '#A3E635', hair: '#5C3A21', skin: '#F2C9AC' },
    lisa: { bg: '#162436', jacket: '#0284C7', accent: '#7DD3FC', hair: '#4A2C2A', skin: '#F1C7A8' },
    david: { bg: '#182130', jacket: '#2563EB', accent: '#93C5FD', hair: '#2C2420', skin: '#E9BC98' },
    sarah: { bg: '#211B33', jacket: '#7C3AED', accent: '#C4B5FD', hair: '#8D3B24', skin: '#F4CEB3' },
    paul: { bg: '#272017', jacket: '#B45309', accent: '#FCD34D', hair: '#3B3028', skin: '#E3B28D' },
    brandon: { bg: '#281D18', jacket: '#C2410C', accent: '#FDBA74', hair: '#1F1B18', skin: '#D9A47C' },
    'mr-bishop': { bg: '#261E14', jacket: '#92400E', accent: '#F59E0B', hair: '#CBD5E1', skin: '#E8BC9B' },
    'levy-rozman': { bg: '#281724', jacket: '#BE185D', accent: '#F472B6', hair: '#1F1A1C', skin: '#F1C7A8' },
  };

  const p = paletteMap[bot.id] ?? {
    bg: '#1E242D',
    jacket: '#475569',
    accent: bot.accentHex,
    hair: '#27272A',
    skin: '#E8BC9B',
  };

  const isWoman = bot.id === 'lisa' || bot.id === 'sarah';
  const hasGlasses =
    bot.id === 'paul' ||
    bot.id === 'david' ||
    bot.id === 'levy-rozman' ||
    bot.id === 'mr-bishop';

  return (
    <svg viewBox="0 0 120 120" className="w-full h-full" aria-hidden="true">
      <rect width="120" height="120" fill={p.bg} />
      <circle cx="60" cy="48" r="46" fill={p.accent} fillOpacity="0.11" />
      <path d="M18 120c4-28 20-38 42-38s38 10 42 38H18z" fill={p.jacket} />
      <path d="M48 82l12 16 12-16" fill="#F8FAFC" fillOpacity="0.9" />
      <rect x="52" y="70" width="16" height="16" rx="6" fill={p.skin} />
      {isWoman && (
        <path d="M32 52c0-20 13-32 28-32s28 12 28 32v28c-6 4-50 4-56 0V52z" fill={p.hair} />
      )}
      <path d="M40 48c0-13 9-22 20-22s20 9 20 22c0 14-9 25-20 25s-20-11-20-25z" fill={p.skin} />
      {isWoman ? (
        <path
          d="M38 46c2-15 13-24 24-24 12 0 20 9 20 22-8-6-18-8-27-5-7 2-12 5-17 7z"
          fill={p.hair}
        />
      ) : (
        <path
          d="M39 45c0-15 10-23 22-23s20 8 20 21c-5-6-13-9-21-9s-15 3-21 11z"
          fill={p.hair}
        />
      )}
      <circle cx="52" cy="51" r="2.2" fill="#18181B" />
      <circle cx="68" cy="51" r="2.2" fill="#18181B" />
      {hasGlasses && (
        <g stroke="#E2E8F0" strokeWidth="1.7" fill="none">
          <rect x="45" y="46" width="13" height="10" rx="2.5" />
          <rect x="62" y="46" width="13" height="10" rx="2.5" />
          <path d="M58 51h4" />
        </g>
      )}
      <path
        d="M54 62c3 3 9 3 12 0"
        fill="none"
        stroke="#8C4A32"
        strokeWidth="2"
        strokeLinecap="round"
      />
      {bot.id === 'mr-bishop' && (
        <path d="M52 67c4 4 12 4 16 0" fill="none" stroke={p.hair} strokeWidth="3" strokeLinecap="round" />
      )}
      <circle cx="84" cy="100" r="8" fill="#111318" fillOpacity="0.55" />
      <path d="M84 95l3 6h-6l3-6z" fill={p.accent} />
    </svg>
  );
};

export const BotAvatar: React.FC<BotAvatarProps> = ({
  bot,
  sizeClass = 'w-12 h-12',
  roundedClass = 'rounded-xl',
}) => {
  const renderPortrait = () => {
    if (bot.id === 'doctor-doom') return <DoctorDoomPortrait />;
    if (bot.id === 'megatron') return <MegaTronPortrait />;
    if (bot.id === 'mr-brilliant') return <MrBrilliantPortrait />;
    return <ClassicCharacterSvg bot={bot} />;
  };

  return (
    <div
      aria-label={`${bot.name} avatar`}
      className={`${sizeClass} ${roundedClass} overflow-hidden shrink-0 border ${
        bot.id === 'doctor-doom' ? 'border-emerald-500/40 bg-[#0A1914]' : 'border-white/10 bg-[#1B1F26]'
      }`}
    >
      {renderPortrait()}
    </div>
  );
};
