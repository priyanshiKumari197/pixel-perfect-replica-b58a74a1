import { cn } from "@/lib/utils";

/** The mark is a small guilloche rosette, the line pattern printed on banknotes and passports. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("size-8 shrink-0", className)}>
      <rect width="32" height="32" rx="7" className="fill-sidebar" />
      <g fill="none" strokeWidth="1.3" className="stroke-sidebar-ring">
        {[0, 45, 90, 135].map((turn) => (
          <ellipse key={turn} cx="16" cy="16" rx="11" ry="4.4" transform={`rotate(${turn} 16 16)`} />
        ))}
      </g>
      <circle cx="16" cy="16" r="3" className="fill-sidebar-primary-foreground" />
    </svg>
  );
}

export function Brand({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 whitespace-nowrap text-[17px] font-semibold tracking-tight", className)}>
      <BrandMark />
      KYCFlow AI
    </span>
  );
}

const WAVES = Array.from({ length: 26 }, (_, i) =>
  Array.from({ length: 41 }, (_, step) => {
    const turn = (step / 40) * Math.PI * 2;
    const y = 200 + Math.sin(turn + i * 0.13) * 110 * Math.cos(i * 0.09) + Math.sin(turn * 2 + i * 0.21) * 38;
    return `${step * 20},${y.toFixed(1)}`;
  }).join(" "),
);

export function Guilloche({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice" aria-hidden="true" className={cn("pointer-events-none", className)}>
      {WAVES.map((points) => (
        <polyline key={points} points={points} fill="none" stroke="currentColor" strokeWidth="1" />
      ))}
    </svg>
  );
}
