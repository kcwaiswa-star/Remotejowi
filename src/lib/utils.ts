import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export function formatLevel(level: string): string {
  return level === 'senior' ? 'Senior-level' : level === 'mid' ? 'Mid-level' : 'Entry-level'
}

export function getInitials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/** Only allow same-origin paths as post-login redirect targets. */
export function safeRedirectPath(value: string | undefined | null, fallback = '/jobs'): string {
  if (!value) return fallback
  if (!value.startsWith('/') || value.startsWith('//')) return fallback
  return value
}


/** "Posted 3h ago" style relative time; 48h+ reads as "Expired". */
export function formatPostedAgo(value: string | null | undefined): string {
  if (!value) return ''
  const t = new Date(value).getTime()
  if (Number.isNaN(t)) return ''
  const diff = Date.now() - t
  if (diff > 14 * 24 * 60 * 60 * 1000) return 'Expired'
  if (diff < 60 * 1000) return 'Posted just now'
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `Posted ${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `Posted ${hours}h ago`
  const days = Math.floor(hours / 24)
  return `Posted ${days}d ago`
}

/** Clean accepted-location label for badges. */
export function acceptedLocation(locationOrJob: string | { location: string; locationScope?: string | null }): string {
  const loc = typeof locationOrJob === 'string' ? locationOrJob : locationOrJob.location
  const scope = typeof locationOrJob === 'string' ? undefined : locationOrJob.locationScope
  if (scope === 'worldwide' || /global|worldwide|anywhere/i.test(loc)) return 'Worldwide'
  return loc.replace(/^Remote\s*[-—]\s*/i, '').trim() || 'Remote'
}

/** Some providers may still return labels like "—"; keep consistent. */
export function formatSalaryShort(s: string | null | undefined): string | null {
  if (!s) return null
  return s.replace(/\s+/g, ' ').trim()
}
