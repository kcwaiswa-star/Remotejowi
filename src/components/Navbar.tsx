import { Link, useNavigate, useRouter } from '@tanstack/react-router'
import { Bookmark, Briefcase, ListChecks, LogOut, UserRound } from 'lucide-react'
import type { Session } from '~/lib/types'
import { cn } from '~/lib/utils'
import { logoutFn } from '~/server/auth'
import { Logo } from './Logo'
import { Badge } from './ui/badge'
import { buttonVariants } from './ui/button'

export function Navbar({ session }: { session: Session }) {
  const router = useRouter()
  const navigate = useNavigate()

  const signOut = async () => {
    await logoutFn()
    await router.invalidate()
    await navigate({ to: '/' })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/85 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-1 text-sm text-muted-foreground md:flex">
          <Link
            to="/jobs" search={{}}
            activeProps={{ className: 'text-foreground font-medium' }}
            className="rounded-md px-3 py-1.5 transition-colors hover:text-foreground"
          >
            Jobs
          </Link>
          <Link
            to="/upgrade"
            activeProps={{ className: 'text-foreground font-medium' }}
            className="rounded-md px-3 py-1.5 transition-colors hover:text-foreground"
          >
            Pricing
          </Link>
          {session.user ? (
            <>
              <Link
                to="/tracker"
                activeProps={{ className: 'text-foreground font-medium' }}
                className="rounded-md px-3 py-1.5 transition-colors hover:text-foreground"
              >
                Tracker
              </Link>
              <Link
                to="/saved"
                activeProps={{ className: 'text-foreground font-medium' }}
                className="rounded-md px-3 py-1.5 transition-colors hover:text-foreground"
              >
                Saved
              </Link>
              <Link
                to="/profile"
                activeProps={{ className: 'text-foreground font-medium' }}
                className="rounded-md px-3 py-1.5 transition-colors hover:text-foreground"
              >
                Profile
              </Link>
            </>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {session.user ? (
            <>
              {session.plan === 'pro' ? (
                <Badge variant="pro">Pro</Badge>
              ) : (
                <Badge variant="secondary">Free</Badge>
              )}
              <span className="hidden max-w-40 truncate text-sm text-muted-foreground lg:inline">
                {session.user.email}
              </span>
              <button
                type="button"
                onClick={signOut}
                className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }), 'text-muted-foreground')}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className={buttonVariants({ variant: 'ghost', size: 'sm' })} search={{}}>
                Log in
              </Link>
              <Link to="/signup" className={buttonVariants({ size: 'sm' })} search={{}}>
                Sign up free
              </Link>
            </>
          )}
        </div>
      </div>

      <nav className="flex items-center gap-1 overflow-x-auto border-t border-border/70 px-4 py-1.5 text-sm text-muted-foreground md:hidden">
        <Link to="/jobs" className="rounded-md px-2 py-1" activeProps={{ className: 'text-foreground font-medium' }} search={{}}>
          <Briefcase className="mr-1 inline h-3.5 w-3.5" />
          Jobs
        </Link>
        <Link to="/upgrade" className="rounded-md px-2 py-1" activeProps={{ className: 'text-foreground font-medium' }}>
          Pricing
        </Link>
        {session.user ? (
          <>
            <Link to="/tracker" className="rounded-md px-2 py-1" activeProps={{ className: 'text-foreground font-medium' }}>
              <ListChecks className="mr-1 inline h-3.5 w-3.5" />
              Tracker
            </Link>
            <Link to="/saved" className="rounded-md px-2 py-1" activeProps={{ className: 'text-foreground font-medium' }}>
              <Bookmark className="mr-1 inline h-3.5 w-3.5" />
              Saved
            </Link>
            <Link to="/profile" className="rounded-md px-2 py-1" activeProps={{ className: 'text-foreground font-medium' }}>
              <UserRound className="mr-1 inline h-3.5 w-3.5" />
              Profile
            </Link>
          </>
        ) : null}
      </nav>

      {!session.configured ? (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-1.5 text-center text-xs text-amber-800">
          Demo preview — Supabase isn&apos;t configured, so accounts and saved data are disabled.
          Add <code className="font-medium">SUPABASE_URL</code> and{' '}
          <code className="font-medium">SUPABASE_ANON_KEY</code> to enable them.
        </div>
      ) : null}
    </header>
  )
}
