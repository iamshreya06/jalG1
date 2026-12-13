import React from 'react';

export default function JalLogo({ size = 38 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="jalDropGrad" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="55%" stopColor="#0284c7" />
          <stop offset="100%" stopColor="#0f2342" />
        </linearGradient>
      </defs>
      <path
        d="M32 4C32 4 11 26.5 11 40.5C11 52.098 20.402 60 32 60C43.598 60 53 52.098 53 40.5C53 26.5 32 4 32 4Z"
        fill="url(#jalDropGrad)"
      />
      <path
        d="M19 43C22.5 39.5 27.5 39.5 32 43C36.5 46.5 41.5 46.5 45 43"
        stroke="#ffffff"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <rect x="23" y="29" width="5" height="9" rx="1.2" fill="#e0f2fe" />
      <rect x="30" y="24" width="5" height="14" rx="1.2" fill="#ffffff" />
      <rect x="37" y="31" width="4.5" height="7" rx="1.2" fill="#bae6fd" />
      <circle cx="42" cy="21" r="4" fill="#22c55e" stroke="#ffffff" strokeWidth="1.5" />
    </svg>
  );
}
