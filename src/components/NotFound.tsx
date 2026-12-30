import { Link } from '@tanstack/react-router'
import { buttonVariants } from './ui/button'

export function NotFound({ children }: { children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center gap-5 px-4 py-24 text-center">
      <p className="text-5xl font-bold tracking-tight text-muted-foreground/40">404</p>
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold">Page not found</h1>
        <p className="text-sm text-muted-foreground">
          {children ?? "The page you're looking for doesn't exist or was moved."}
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => window.history.back()}
          className={buttonVariants({ variant: 'outline' })}
        >
          Go back
        </button>
        <Link to="/" className={buttonVariants()}>
          Back to home
        </Link>
      </div>
    </div>
  )
}
