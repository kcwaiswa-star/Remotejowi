import * as React from 'react'
import { Loader2 } from 'lucide-react'
import { googleSignInFn } from '~/server/auth'
import { Alert } from './ui/alert'
import { Button } from './ui/button'

function GoogleMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.5 12.3c0-.9-.1-1.5-.2-2.2H12v4.2h6.6c-.1 1.1-.8 2.7-2.4 3.8l-.02.1 3.5 2.7.24.02c2.2-2 3.5-5 3.5-8.6z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.2 0 5.9-1 7.9-2.9l-3.7-2.9c-1 .7-2.4 1.2-4.2 1.2-3.2 0-5.9-2.1-6.9-5l-.1.01-3.6 2.8-.01.1C3.4 21.3 7.4 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.1 14.4c-.3-.8-.4-1.6-.4-2.4s.2-1.7.4-2.4l-.01-.1L1.4 6.6l-.1.1C.5 8.3 0 10.1 0 12s.5 3.7 1.3 5.3l3.8-2.9z"
      />
      <path
        fill="#EA4335"
        d="M12 4.6c2.3 0 3.8 1 4.7 1.8l3.4-3.3C18 1.2 15.2 0 12 0 7.4 0 3.4 2.7 1.3 6.7l3.8 2.9c1-2.9 3.7-5 6.9-5z"
      />
    </svg>
  )
}

export function GoogleButton({ label = 'Continue with Google' }: { label?: string }) {
  const [pending, setPending] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  async function handleClick() {
    setPending(true)
    setError(null)
    const res = await googleSignInFn()
    if (res.ok) {
      window.location.href = res.url
    } else {
      setError(res.message)
      setPending(false)
    }
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={handleClick}
        disabled={pending}
      >
        {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <GoogleMark />}
        {label}
      </Button>
      {error ? <Alert tone="error">{error}</Alert> : null}
    </div>
  )
}
