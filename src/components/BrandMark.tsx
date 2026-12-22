export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="28" height="28" rx="7" className="fill-orange-600" />
      <path
        d="M9 11.5H17.5M17.5 11.5L14.5 8.5M17.5 11.5L14.5 14.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19 16.5H10.5M10.5 16.5L13.5 19.5M10.5 16.5L13.5 13.5"
        stroke="white"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity="0.88"
      />
    </svg>
  );
}
