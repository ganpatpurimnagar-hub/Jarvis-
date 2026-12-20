import { useState } from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BRAND_LOGO_SRC = '/src/assets/images/jarvis_ai_logo_1797758090417.jpg';

export function BrandLogo({ size = 28, className = '' }: BrandLogoProps) {
  const [failed, setFailed] = useState(false);

  const radius = Math.max(6, Math.round(size * 0.24));

  if (failed) {
    return (
      <span
        style={{ width: size, height: size, borderRadius: radius }}
        className={`inline-flex items-center justify-center shrink-0 bg-[#0b1528] border border-[var(--border-hairline)] ${className}`}
        aria-hidden="true"
      >
        <svg
          width={Math.round(size * 0.72)}
          height={Math.round(size * 0.72)}
          viewBox="0 0 24 24"
          fill="none"
        >
          <polygon
            points="12,2 21,7 21,17 12,22 3,17 3,7"
            stroke="var(--accent-blue)"
            strokeWidth="1.75"
            fill="none"
          />
          <polygon
            points="12,6.5 16.8,9.25 16.8,14.75 12,17.5 7.2,14.75 7.2,9.25"
            stroke="var(--accent-green)"
            strokeWidth="1.4"
            fill="none"
          />
          <circle cx="12" cy="12" r="2" fill="var(--accent-blue)" />
        </svg>
      </span>
    );
  }

  return (
    <span
      style={{ width: size, height: size, borderRadius: radius }}
      className={`inline-flex items-center justify-center overflow-hidden shrink-0 bg-[#0b1528] ring-1 ring-white/10 ${className}`}
    >
      <img
        src={BRAND_LOGO_SRC}
        alt="JARVIS AI logo"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover scale-[1.28]"
      />
    </span>
  );
}
