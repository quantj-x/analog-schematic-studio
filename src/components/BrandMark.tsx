import React from 'react';

/**
 * Analog Schematic Studio brand mark: an original, minimal MOSFET glyph
 * (gate lead + gate plate + channel + drain/source with source arrow) on a rounded tile.
 */
export const BrandMark: React.FC<{ size?: number; className?: string }> = ({
  size = 18,
  className,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    className={className}
    aria-hidden="true"
    focusable="false"
  >
    <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill="#1D4ED8" />
    <g
      fill="none"
      stroke="#FFFFFF"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4.5 12H9" />
      <path d="M9 7.2v9.6" />
      <path d="M11.8 6.2v11.6" />
      <path d="M11.8 8H17.5V4.5" />
      <path d="M11.8 16H17.5V19.5" />
    </g>
    <path d="M16.2 16 13.6 14.4v3.2z" fill="#FFFFFF" />
  </svg>
);
