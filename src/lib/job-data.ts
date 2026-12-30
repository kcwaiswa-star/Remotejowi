import rawJobs from '../data/jobs.json'
import type { Job } from './types'

const jobs = rawJobs as unknown as Job[]

/** Seed catalogue bundled with the app — used as a read-only fallback when Supabase is absent. */
export function staticJobs(): Job[] {
  return jobs
}

export function staticJob(jobId: string): Job | null {
  return jobs.find((job) => job.id === jobId) ?? null
}
