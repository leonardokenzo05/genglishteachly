type GenGlishLogoProps = {
  className?: string;
  letterColor?: string;
};

/** GenGlish mark: speech bubble (currentColor) with a "G" inside. */
export function GenGlishLogo({ className, letterColor = "#fff" }: GenGlishLogoProps) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden fill="none">
      <rect x="6" y="6" width="52" height="46" rx="14" fill="currentColor" />
      <path d="M15 46 10 59l17-9Z" fill="currentColor" />
      <path
        d="M41.9 19.1A14 14 0 1 0 46 29H34"
        stroke={letterColor}
        strokeWidth={6.5}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
