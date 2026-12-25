import React from 'react';

interface LogoProps {
  className?: string;
  size?: number;
  variant?: 'full' | 'symbol' | 'wordmark' | 'white';
}

/**
 * Official Salamanda brand mark (emerald S-emblem with architectural pillars & pin + geometric wordmark).
 * Automatically adapts between light mode (/brand/salamanda-full.svg) and dark mode (/brand/salamanda-full-dark-background.svg).
 */
export function SalamandaLogo({
  className = '',
  size = 34,
  variant = 'full',
}: LogoProps) {
  if (variant === 'symbol') {
    return (
      <img
        src="/brand/salamanda-symbol.svg"
        alt="Salamanda"
        height={size}
        width={Math.round(size * (400 / 424))}
        className={`inline-block shrink-0 object-contain ${className}`}
        style={{ height: `${size}px`, width: 'auto' }}
      />
    );
  }

  if (variant === 'wordmark') {
    return (
      <img
        src="/brand/salamanda-wordmark.svg"
        alt="Salamanda"
        height={size}
        className={`inline-block shrink-0 object-contain ${className}`}
        style={{ height: `${size}px`, width: 'auto' }}
      />
    );
  }

  if (variant === 'white') {
    return (
      <img
        src="/brand/salamanda-full-white.svg"
        alt="Salamanda"
        height={size}
        width={Math.round(size * (1591 / 424))}
        className={`inline-block shrink-0 object-contain ${className}`}
        style={{ height: `${size}px`, width: 'auto' }}
      />
    );
  }

  const width = Math.round(size * (1591 / 424));

  return (
    <span className={`inline-flex items-center shrink-0 ${className}`}>
      <img
        src="/brand/salamanda-full.svg"
        alt="Salamanda"
        height={size}
        width={width}
        className="block dark:hidden object-contain"
        style={{ height: `${size}px`, width: 'auto' }}
      />
      <img
        src="/brand/salamanda-full-dark-background.svg"
        alt="Salamanda"
        height={size}
        width={width}
        className="hidden dark:block object-contain"
        style={{ height: `${size}px`, width: 'auto' }}
      />
    </span>
  );
}
