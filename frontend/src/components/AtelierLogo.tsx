interface AtelierLogoProps {
  className?: string;
  showSubtext?: boolean;
  compact?: boolean;
}

/**
 * Custom architectural arch + balance-horizon monogram for Atelier Studio.
 */
export function AtelierLogo({
  className = '',
  showSubtext = false,
  compact = false,
}: AtelierLogoProps) {
  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      <div
        className={`${
          compact ? 'w-7 h-7' : 'w-8 h-8'
        } rounded-md bg-[#1B3B6F] dark:bg-[#3B6FD4] text-white flex items-center justify-center shrink-0`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className={compact ? 'w-4 h-4' : 'w-[18px] h-[18px]'}
          aria-hidden="true"
        >
          {/* Architectural studio portal arch + grounded horizon line */}
          <path
            d="M5 19V11.5C5 7.63401 8.13401 4.5 12 4.5C15.866 4.5 19 7.63401 19 11.5V19"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <path
            d="M9 19V12.5C9 10.8431 10.3431 9.5 12 9.5C13.6569 9.5 15 10.8431 15 12.5V19"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            opacity="0.82"
          />
          <line
            x1="3.5"
            y1="19"
            x2="20.5"
            y2="19"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      </div>

      <div className="min-w-0">
        <div
          className={`font-display font-bold leading-tight tracking-tight text-[#141518] dark:text-[#F0F2F5] ${
            compact ? 'text-sm' : 'text-[15px]'
          }`}
        >
          Atelier Studio
        </div>
        {showSubtext && (
          <div className="text-[11px] text-[#5E626A] dark:text-[#9CA3AF]">
            Class &amp; Booking Ops
          </div>
        )}
      </div>
    </div>
  );
}
