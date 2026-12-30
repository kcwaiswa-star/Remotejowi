export const FREE_LIMITS = {
  readinessPerMonth: 3,
  applyKitsTotal: 1,
  savedJobs: 20,
} as const

export const PRO_PRICE_USD = 9

export const PRO_FEATURES = [
  'Unlimited CV readiness scores',
  'Unlimited Apply Kits',
  'Unlimited saved jobs',
  'Full Winner Blueprint',
  'Direct recruiter emails (verified contacts)',
  'AI outreach email writer',
] as const

export const FREE_FEATURES = [
  '3 CV readiness scores per month',
  '1 Apply Kit total',
  'Up to 20 saved jobs',
  'Application tracker',
  'Winner Blueprint preview — contacts locked',
] as const
