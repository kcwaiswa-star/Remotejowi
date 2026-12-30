export type JobLevel = 'entry' | 'mid' | 'senior'

export type RecruiterContact = {
  name: string
  title: string
  email: string
  linkedin?: string
}

export type Job = {
  id: string
  title: string
  company: string
  companyAbout: string | null
  location: string
  level: JobLevel
  salary: string | null
  employmentType: string | null
  postedAt: string | null
  description: string
  responsibilities: string[]
  requirements: string[]
  skills: string[]
  recruiterContacts: RecruiterContact[]
  applyUrl: string | null
  source: string | null
  locationScope: string | null
  companyUrl: string | null
}

export type ReadinessTask = {
  title: string
  detail: string
  boost: number
}

export type ReadinessResult = {
  score: number
  summary: string
  tasks: ReadinessTask[]
  missingKeywords: string[]
}

export type ApplyKitAnswer = {
  question: string
  answer: string
}

export type ApplyKitResult = {
  answers: ApplyKitAnswer[]
  coverLetter: string
}

export type BlueprintResult = {
  typicalProfile: string
  mustHaveKeywords: string[]
  standoutSignals: string[]
  rejectionReasons: string[]
}

export type WinnerBlueprint = JobBlueprint & {
  contactsLocked: boolean
  contacts: RecruiterContact[]
}

export type Plan = 'free' | 'pro'

export type SessionUser = {
  id: string
  email: string
}

export type Profile = {
  id: string
  email: string | null
  fullName: string | null
  cvText: string | null
  cvFilename: string | null
  targetRole: string | null
  experienceLevel: JobLevel | null
}

export type Session = {
  user: SessionUser | null
  plan: Plan
  profile: Profile | null
  /** false when SUPABASE_URL / SUPABASE_ANON_KEY are missing. */
  configured: boolean
}

export type ApplicationStatus = 'applied' | 'interviewing' | 'offer' | 'rejected'

export type ApplicationInfo = {
  status: ApplicationStatus
  note: string | null
}

export type OutreachEmail = {
  subject: string
  body: string
}

export type SourceLink = {
  title: string
  url: string
}

export type ExecutionPlanStep = {
  title: string
  detail: string
  effort: string
}

export type ExecutionPlan = {
  summary: string
  steps: ExecutionPlanStep[]
  miniProject: { title: string; description: string; deliverables: string[] }
  bulletRewrites: Array<{ before: string; after: string }>
  gapFixes: Array<{ gap: string; fix: string }>
}

export type JobBlueprint = BlueprintResult & {
  sourceLinks: SourceLink[]
  website: string | null
}

export type SavedJobRow = {
  jobId: string
  createdAt: string
  job: Job
}

export type LimitErrorCode = 'AUTH' | 'LIMIT' | 'CV_REQUIRED' | 'NOT_FOUND' | 'ERROR'

export type Failure = {
  ok: false
  code: LimitErrorCode
  message: string
}

export type Ok<T> = { ok: true } & T
