import React from 'react';

interface HerkulLogoProps {
  className?: string;
}

export const HerkulLogo: React.FC<HerkulLogoProps> = ({ className = 'w-9 h-9' }) => (
  <svg
    viewBox="0 0 512 512"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-label="Herkül Finans Logosu"
  >
    <defs>
      <linearGradient id="herkulBg" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#0F172A" />
        <stop offset="100%" stopColor="#064E3B" />
      </linearGradient>
      <linearGradient id="herkulAccent" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#34D399" />
        <stop offset="100%" stopColor="#10B981" />
      </linearGradient>
    </defs>
    <rect width="512" height="512" rx="116" fill="url(#herkulBg)" />
    <path
      d="M138 148 L178 216 C202 204 228 198 256 198 C284 198 310 204 334 216 L374 148 C382 134 402 140 402 156 L402 274 C402 356 336 412 256 412 C176 412 110 356 110 274 L110 156 C110 140 130 134 138 148 Z"
      stroke="url(#herkulAccent)"
      strokeWidth="26"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
    <circle cx="204" cy="282" r="18" fill="#34D399" />
    <circle cx="308" cy="282" r="18" fill="#34D399" />
    <path
      d="M242 320 L256 334 L270 320"
      stroke="#F8FAFC"
      strokeWidth="15"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <line x1="146" y1="312" x2="174" y2="312" stroke="#34D399" strokeWidth="10" strokeLinecap="round" opacity="0.65" />
    <line x1="338" y1="312" x2="366" y2="312" stroke="#34D399" strokeWidth="10" strokeLinecap="round" opacity="0.65" />
  </svg>
);
