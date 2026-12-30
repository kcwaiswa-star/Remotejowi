import { Link } from '@tanstack/react-router'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="mt-20 border-t border-border bg-muted/40">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-start sm:justify-between sm:px-6">
        <div className="max-w-sm space-y-3">
          <Logo />
          <p className="text-sm text-muted-foreground">
            The job-search copilot for entry and mid-level remote applicants. Fix the gaps in your CV,
            answer ATS questions faster, and reach the hiring team directly.
          </p>
        </div>
        <div className="flex gap-10 text-sm">
          <div className="space-y-2">
            <p className="font-medium">Product</p>
            <Link to="/jobs" className="block text-muted-foreground hover:text-foreground" search={{}}>
              Browse jobs
            </Link>
            <Link to="/upgrade" className="block text-muted-foreground hover:text-foreground">
              Pricing
            </Link>
            <Link to="/profile" className="block text-muted-foreground hover:text-foreground">
              My CV
            </Link>
          </div>
          <div className="space-y-2">
            <p className="font-medium">Account</p>
            <Link to="/login" className="block text-muted-foreground hover:text-foreground" search={{}}>
              Log in
            </Link>
            <Link to="/signup" className="block text-muted-foreground hover:text-foreground" search={{}}>
              Sign up
            </Link>
          </div>
        </div>
      </div>
      <div className="border-t border-border px-4 py-4 text-center text-xs text-muted-foreground sm:px-6">
        © {new Date().getFullYear()} Remotejowi. Built for people applying their way into better roles.
      </div>
    </footer>
  )
}
