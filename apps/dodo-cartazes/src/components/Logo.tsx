export function Logo({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 512 512" aria-hidden="true">
      <rect width="512" height="512" rx="112" fill="#0b3570" />
      <g transform="rotate(-8 256 256)">
        <rect x="118" y="112" width="276" height="300" rx="26" fill="#ffd400" />
        <rect x="150" y="150" width="212" height="34" rx="10" fill="#0b3570" />
        <text x="256" y="350" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="150" fill="#0b3570">
          R$
        </text>
      </g>
    </svg>
  );
}
