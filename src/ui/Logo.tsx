export const Star = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round">
    <rect x="12.5" y="12.5" width="23" height="23" /><rect x="12.5" y="12.5" width="23" height="23" transform="rotate(45 24 24)" />
    <path d="M24 20.5c-2-1.500-4.500-1.900-7-1.700v9.700c2.500-.2 5 .2 7 1.700 2-1.500 4.500-1.900 7-1.700v-9.700c-2.500-.2-5 .2-7 1.700z" fill="currentColor" stroke="none" />
  </svg>
)

/** Eight-point star tile, used faintly behind the menu and the sign-in panel. */
export const Pattern = () => (
  <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-gold opacity-[0.09]">
    <defs>
      <pattern id="stars" width="72" height="72" patternUnits="userSpaceOnUse">
        <g fill="none" stroke="currentColor" strokeWidth="1.500"><rect x="20" y="20" width="32" height="32" /><rect x="20" y="20" width="32" height="32" transform="rotate(45 36 36)" /><path d="M0 36h13.400M58.600 36H72M36 0v13.400M36 58.600V72" /></g>
      </pattern>
    </defs>
    <rect width="100%" height="100%" fill="url(#stars)" />
  </svg>
)
