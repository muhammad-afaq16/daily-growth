import { Minus, TrendingDown, TrendingUp } from "lucide-react"
import { Badge } from "@/components/ui/badge"

/**
 * Change in percentage points. Improvement uses the success tone; declines
 * stay neutral (no alarm, no guilt). Always icon + text, never colour alone.
 */
export function ChangeBadge({ change, label = "vs last week" }: { change: number; label?: string }) {
  if (change === 0) {
    return (
      <Badge tone="neutral">
        <Minus aria-hidden /> No change <span className="sr-only">{label}</span>
      </Badge>
    )
  }
  const up = change > 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <Badge tone={up ? "success" : "neutral"}>
      <Icon aria-hidden />
      {up ? "+" : "−"}
      {Math.abs(change)} pts <span className="sr-only">{label}</span>
    </Badge>
  )
}
