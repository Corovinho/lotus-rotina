import React from 'react';

interface LotusEmblemProps {
  progress?: number; // 0..100
  size?: number;
  blooming?: boolean;
}

export const LotusEmblem: React.FC<LotusEmblemProps> = ({
  progress = 100,
  size = 38,
  blooming = false,
}) => {
  const openFactor = Math.max(0.35, Math.min(1, progress / 100));

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={blooming ? 'animate-bloom' : undefined}
      aria-hidden="true"
    >
      {/* Water lily pad */}
      <ellipse
        cx="32"
        cy="47"
        rx="22"
        ry="7"
        fill="var(--emerald-soft)"
        stroke="var(--gold)"
        strokeWidth="1.4"
      />
      {/* Left outer petal */}
      <path
        d="M32 43C20 43 13 35 13 25C20 26 27 32 32 43Z"
        fill="var(--bg-elevated)"
        stroke="var(--emerald)"
        strokeWidth="1.4"
        style={{
          transformOrigin: '32px 43px',
          transform: `rotate(${(1 - openFactor) * 14}deg)`,
          transition: 'transform 0.4s ease',
        }}
      />
      {/* Right outer petal */}
      <path
        d="M32 43C44 43 51 35 51 25C44 26 37 32 32 43Z"
        fill="var(--bg-elevated)"
        stroke="var(--emerald)"
        strokeWidth="1.4"
        style={{
          transformOrigin: '32px 43px',
          transform: `rotate(${-(1 - openFactor) * 14}deg)`,
          transition: 'transform 0.4s ease',
        }}
      />
      {/* Left inner petal */}
      <path
        d="M32 44C23 40 19 29 22 18C28 22 31 31 32 44Z"
        fill="var(--bg-lily)"
        stroke="var(--emerald)"
        strokeWidth="1.4"
      />
      {/* Right inner petal */}
      <path
        d="M32 44C41 40 45 29 42 18C36 22 33 31 32 44Z"
        fill="var(--bg-lily)"
        stroke="var(--emerald)"
        strokeWidth="1.4"
      />
      {/* Center golden-tipped petal */}
      <path
        d="M32 11C25 21 25 33 32 45C39 33 39 21 32 11Z"
        fill="var(--gold-soft)"
        stroke="var(--gold)"
        strokeWidth="1.5"
      />
      {/* Tiny firefly/crown dot when complete */}
      {progress >= 100 && (
        <circle cx="32" cy="7.5" r="2.2" fill="var(--gold)" />
      )}
    </svg>
  );
};
