type LogoProps = { size?: number; className?: string };

export function Logo({ size = 40, className = '' }: LogoProps) {
  return (
    <svg
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#1649B7" />
      <path d="M24 8 33 22 24 19 15 22Z" fill="#fff" />
      <path
        d="M18 27c0-4 2.7-7 6-7s6 3 6 7v3c0 4-2.7 7-6 7s-6-3-6-7z"
        stroke="#fff"
        strokeWidth="2.5"
      />
      <path
        d="M24 21v15M18 27h12M15 25l-3-2m3 8-3 2m21-8 3-2m-3 8 3 2"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}
