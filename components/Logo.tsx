export default function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg width="40" height="40" viewBox="0 0 48 48" fill="none" aria-hidden>
        <defs>
          <linearGradient id="lg" x1="0" y1="0" x2="48" y2="48">
            <stop stopColor="#22d3ee" />
            <stop offset="1" stopColor="#818cf8" />
          </linearGradient>
        </defs>
        <ellipse cx="24" cy="24" rx="20" ry="8" stroke="url(#lg)" strokeWidth="2.2" />
        <ellipse cx="24" cy="24" rx="20" ry="8" stroke="url(#lg)" strokeWidth="2.2" transform="rotate(60 24 24)" />
        <ellipse cx="24" cy="24" rx="20" ry="8" stroke="url(#lg)" strokeWidth="2.2" transform="rotate(120 24 24)" />
        <circle cx="24" cy="24" r="4" fill="#22d3ee" />
      </svg>
      <div className="leading-tight">
        <p className="text-xl font-extrabold tracking-wide text-cyan-300" dir="ltr">SANAD AI</p>
        {!compact && <p className="text-xs text-stone-500">منصة تبادل المهارات والتعاون الداخلي</p>}
      </div>
    </div>
  );
}
