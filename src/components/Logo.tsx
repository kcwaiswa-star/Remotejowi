import { Link } from '@tanstack/react-router'
import { cn } from '~/lib/utils'

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      to="/"
      aria-label="Remotejowi home"
      className={cn('flex items-center gap-2 font-semibold tracking-tight', className)}
    >
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br from-indigo-600 to-violet-600 text-sm font-black text-white shadow-sm">
        R
      </span>
      <span className="text-lg">Remotejowi</span>
    </Link>
  )
}
