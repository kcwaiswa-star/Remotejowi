import * as React from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { cn } from '~/lib/utils'

type Tone = 'info' | 'success' | 'error'

const toneClasses: Record<Tone, string> = {
  info: 'border-indigo-200 bg-indigo-50 text-indigo-900',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  error: 'border-red-200 bg-red-50 text-red-900',
}

const icons: Record<Tone, React.ReactNode> = {
  info: <Info className="mt-0.5 h-4 w-4 shrink-0" />,
  success: <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />,
  error: <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />,
}

export function Alert({
  tone = 'info',
  className,
  children,
}: {
  tone?: Tone
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn('flex items-start gap-2 rounded-lg border px-3.5 py-3 text-sm', toneClasses[tone], className)}
    >
      {icons[tone]}
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  )
}
