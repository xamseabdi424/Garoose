import React from 'react';

interface MarkTileProps {
  size?: number;
  className?: string;
}

/**
 * The Hamse USSD hash mark (#) inside the emerald brand tile.
 */
export const MarkTile: React.FC<MarkTileProps> = ({ size = 32, className = '' }) => {
  const radius = Math.round(size * 0.28);
  const iconSize = Math.round(size * 0.62);

  return (
    <div
      style={{ width: size, height: size, borderRadius: radius }}
      className={`inline-flex shrink-0 items-center justify-center bg-[#15803D] text-white dark:bg-[#22C55E] dark:text-[#052E16] ${className}`}
      aria-hidden="true"
    >
      <svg
        width={iconSize}
        height={iconSize}
        viewBox="0 0 24 24"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M9.10,2.46 L12.22,2.46 L7.11,21.54 L3.99,21.54 Z M16.89,2.46 L20.01,2.46 L14.90,21.54 L11.78,21.54 Z M3.92,6.55 L23.00,6.55 L22.17,9.66 L3.09,9.66 Z M1.83,14.34 L20.91,14.34 L20.08,17.45 L1.00,17.45 Z M10.93,10.54 L13.85,10.54 L13.07,13.46 L10.15,13.46 Z" />
      </svg>
    </div>
  );
};
