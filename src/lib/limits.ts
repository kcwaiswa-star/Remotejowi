export const FREE_LIMITS = {
  readinessPerMonth: 3,
  applyKitsTotal: 1,
  savedJobs: 20,
} as const

export const PRO_PRICE_USD = 9

export const PRO_FEATURES = [
  'Unlimited CV Readiness Checks',
  'Unlimited 1-Click Apply Kits',
  'Unlimited saved jobs',
  'Full Winner Blueprint',
  'Recruiter emails unlocked (clickable mailto links)',
] as const

export const FREE_FEATURES = [
  '3 CV Readiness Checks per month',
  '1 Apply Kit total',
  'Up to 20 saved jobs',
  'Winner Blueprint preview',
  'Recruiter emails locked',
] as const
