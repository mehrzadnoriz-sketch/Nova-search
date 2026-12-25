interface NovaLogoProps {
  size?: 'hero' | 'compact';
  onClick?: () => void;
}

export function NovaLogo({ size = 'hero', onClick }: NovaLogoProps) {
  const isHero = size === 'hero';

  return (
    <button
      type="button"
      onClick={onClick}
      className={`group inline-flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60 rounded-xl ${
        isHero ? 'flex-col gap-4' : 'gap-2.5'
      } ${onClick ? 'cursor-pointer' : 'cursor-default'}`}
      aria-label="NOVA SEARCH"
      dir="ltr"
    >
      <span
        className={`relative inline-flex items-center justify-center shrink-0 transition-transform duration-300 ease-out group-hover:scale-105 ${
          isHero ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-8 h-8'
        }`}
      >
        <span
          aria-hidden="true"
          className={`absolute inset-0 rounded-full blur-xl opacity-55 dark:opacity-75 transition-opacity duration-300 group-hover:opacity-95 ${
            isHero
              ? 'bg-gradient-to-tr from-violet-700 via-purple-500 to-indigo-500 scale-110'
              : 'bg-gradient-to-tr from-violet-600 to-indigo-500 opacity-35'
          }`}
        />
        <svg
          viewBox="0 0 64 64"
          className="relative w-full h-full drop-shadow-[0_4px_20px_rgba(147,51,234,0.45)]"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="novaGradMain" x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#C084FC" />
              <stop offset="50%" stopColor="#9333EA" />
              <stop offset="100%" stopColor="#4F46E5" />
            </linearGradient>
            <linearGradient id="novaGradInner" x1="20" y1="14" x2="44" y2="50" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E9D5FF" />
            </linearGradient>
          </defs>
          <rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="16"
            fill="url(#novaGradMain)"
            fillOpacity="0.16"
            stroke="url(#novaGradMain)"
            strokeWidth="2"
          />
          <circle cx="32" cy="32" r="19" stroke="url(#novaGradMain)" strokeWidth="1.2" strokeOpacity="0.4" strokeDasharray="4 4" />
          <path
            d="M32 10L37.4 26.6L54 32L37.4 37.4L32 54L26.6 37.4L10 32L26.6 26.6L32 10Z"
            fill="url(#novaGradMain)"
          />
          <path
            d="M32 20L34.7 29.3L44 32L34.7 34.7L32 44L29.3 34.7L20 32L29.3 29.3L32 20Z"
            fill="url(#novaGradInner)"
          />
        </svg>
      </span>

      <span
        className={`font-display-nova font-bold tracking-[0.14em] whitespace-nowrap shrink-0 select-none ${
          isHero
            ? 'text-[clamp(2rem,5.4vw,3.85rem)] leading-none'
            : 'text-base sm:text-lg leading-none'
        }`}
      >
        <span className="bg-gradient-to-r from-slate-900 via-violet-800 to-indigo-700 dark:from-white dark:via-purple-200 dark:to-violet-400 bg-clip-text text-transparent">
          NOVA
        </span>
        <span className="ms-2 font-medium text-ink-muted tracking-[0.22em]">
          SEARCH
        </span>
      </span>
    </button>
  );
}
