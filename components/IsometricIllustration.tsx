import React from 'react';

const IsometricIllustration: React.FC<{ className?: string }> = ({ className }) => {
  return (
    <svg
      viewBox="0 0 800 600"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden
    >
      <defs>
        <linearGradient id="shadow" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor="#000" stopOpacity="0.12" />
          <stop offset="100%" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Base platform */}
      <g transform="translate(150,120)">
        <polygon points="0,120 200,40 400,120 200,200" fill="#0f172a" opacity="0.08" />
        <polygon points="0,120 200,40 200,200 0,280" fill="#0f172a" opacity="0.06" />

        {/* Left building */}
        <g transform="translate(20,10)">
          <polygon points="0,120 80,40 160,120 80,200" fill="#0f172a" opacity="0.12" />
          <rect x="40" y="40" width="80" height="120" fill="#7c3aed" />
          <rect x="45" y="50" width="30" height="20" fill="#c7b9ff" opacity="0.9" />
          <rect x="80" y="80" width="30" height="20" fill="#8b5cf6" opacity="0.8" />
        </g>

        {/* Center hub */}
        <g transform="translate(140,0)">
          <polygon points="0,120 120,40 240,120 120,200" fill="#0f172a" opacity="0.12" />
          <rect x="40" y="40" width="160" height="120" fill="#06b6d4" rx="8" />
          <rect x="60" y="70" width="40" height="24" fill="#ffffff" opacity="0.9" />
          <rect x="120" y="70" width="40" height="24" fill="#ffffff" opacity="0.8" />
          <rect x="90" y="110" width="60" height="16" fill="#0284c7" />
        </g>

        {/* Right stack */}
        <g transform="translate(340,20)">
          <polygon points="0,100 60,20 120,100 60,180" fill="#0f172a" opacity="0.12" />
          <rect x="20" y="20" width="80" height="100" fill="#0ea5a4" rx="6" />
          <rect x="28" y="32" width="24" height="18" fill="#bff3ef" opacity="0.9" />
          <rect x="68" y="68" width="24" height="18" fill="#67f6ec" opacity="0.8" />
        </g>

        {/* Floating nodes */}
        <g>
          <circle cx="100" cy="-10" r="8" fill="#f59e0b" />
          <circle cx="260" cy="-20" r="6" fill="#ef4444" />
          <circle cx="320" cy="20" r="5" fill="#34d399" />
        </g>

        {/* Soft shadow */}
        <ellipse cx="200" cy="230" rx="180" ry="30" fill="url(#shadow)" />
      </g>
    </svg>
  );
};

export default IsometricIllustration;
