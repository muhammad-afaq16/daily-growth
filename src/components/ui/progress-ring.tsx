import { cn } from "cn"

const TONES = {
  primary: "text-primary",
  success: "text-success",
  neutral: "text-muted-foreground",
} as const

/** Tiny circular progress mark (decorative: always pair with text or a label). */
export function ProgressRing({
  value,
  size = 16,
  strokeWidth = 2.5,
  tone = "primary",
  className,
}: {
  /** 0..1 */
  value: number
  size?: number
  strokeWidth?: number
  tone?: keyof typeof TONES
  className?: string
}) {
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const clamped = Math.min(1, Math.max(0, value))
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      aria-hidden
      className={cn("shrink-0", className)}
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        className="text-muted-foreground/25"
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference * (1 - clamped)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        className={TONES[tone]}
      />
    </svg>
  )
}
