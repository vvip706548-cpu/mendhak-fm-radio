import React from 'react';

interface MendhakFMIllustrationProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'full';
  title?: string;
}

export const MendhakFMIllustration: React.FC<MendhakFMIllustrationProps> = ({
  className = '',
  size = 'md',
  title = 'Mendhak FM Default Artwork',
}) => {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#FFD6E7] via-[#FFF3B0] to-[#D8F3DC] border-2 border-white shadow-inner flex flex-col items-center justify-center select-none ${className}`}
      title={title}
    >
      {/* Background Soft Glows & Circles */}
      <div className="absolute -top-6 -right-6 w-20 h-20 bg-pink-300/40 rounded-full blur-xl animate-pulse" />
      <div className="absolute -bottom-6 -left-6 w-20 h-20 bg-emerald-200/50 rounded-full blur-xl animate-pulse" />

      {/* Main Vector Frog with Headphones & Vintage Radio */}
      <div className="relative z-10 flex flex-col items-center justify-center p-2 text-center">
        {/* Cute Frog Head & Headphones SVG */}
        <div className="relative mb-1">
          <svg
            className="w-14 h-14 sm:w-16 sm:h-16 filter drop-shadow-md"
            viewBox="0 0 100 100"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Frog Eyes Outer */}
            <circle cx="32" cy="28" r="14" fill="#95D5B2" />
            <circle cx="68" cy="28" r="14" fill="#95D5B2" />
            <circle cx="32" cy="28" r="10" fill="#FFFFFF" />
            <circle cx="68" cy="28" r="10" fill="#FFFFFF" />
            <circle cx="34" cy="26" r="5" fill="#2D6A4F" />
            <circle cx="66" cy="26" r="5" fill="#2D6A4F" />
            <circle cx="36" cy="24" r="2" fill="#FFFFFF" />
            <circle cx="64" cy="24" r="2" fill="#FFFFFF" />

            {/* Frog Body / Head */}
            <path
              d="M15 52C15 36 28 32 50 32C72 32 85 36 85 52C85 70 72 78 50 78C28 78 15 70 15 52Z"
              fill="#74C69D"
            />
            {/* Rosy Cheeks */}
            <circle cx="28" cy="56" r="6" fill="#FF85A1" opacity="0.6" />
            <circle cx="72" cy="56" r="6" fill="#FF85A1" opacity="0.6" />

            {/* Happy Smile */}
            <path
              d="M40 58C40 58 45 64 50 64C55 64 60 58 60 58"
              stroke="#1B4332"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Headphones Arch */}
            <path
              d="M14 48C12 20 88 20 86 48"
              stroke="#5A4A42"
              strokeWidth="5"
              strokeLinecap="round"
            />
            {/* Headphones Earcups */}
            <rect x="6" y="42" width="12" height="22" rx="6" fill="#FF9A9A" />
            <rect x="82" y="42" width="12" height="22" rx="6" fill="#FF9A9A" />
            <rect x="9" y="45" width="6" height="16" rx="3" fill="#FFF" opacity="0.7" />
            <rect x="85" y="45" width="6" height="16" rx="3" fill="#FFF" opacity="0.7" />
          </svg>

          {/* Floating Notes & Hearts */}
          <span className="absolute -top-2 -right-2 text-xs animate-bounce">🎵</span>
          <span className="absolute -top-1 -left-2 text-xs animate-pulse">✨</span>
          <span className="absolute bottom-0 -right-3 text-xs animate-ping">💖</span>
        </div>

        {/* Vintage Radio Badge */}
        <div className="px-2.5 py-0.5 rounded-full bg-white/80 backdrop-blur-xs border border-white shadow-2xs flex items-center gap-1">
          <span className="text-[10px] font-extrabold text-[#6D2E46] tracking-wider uppercase font-mono">
            MENDHAK FM
          </span>
          <span className="w-1.5 h-1.5 rounded-full bg-[#FF9A9A] animate-ping" />
        </div>
      </div>
    </div>
  );
};
