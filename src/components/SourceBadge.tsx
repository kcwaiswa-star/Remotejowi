import { Sparkles } from 'lucide-react'
import { Badge } from './ui/badge'

export function SourceBadge({ source }: { source?: 'ai' | 'openai' | 'fallback' | null }) {
  if (!source) return null
  if (source === 'ai' || source === 'openai') {
    return (
      <Badge variant="secondary">
        <Sparkles className="h-3 w-3" />
        AI-assisted
      </Badge>
    )
  }
  return <Badge variant="outline">Deterministic mode</Badge>
}
