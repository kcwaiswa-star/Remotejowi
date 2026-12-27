export type RegionTag =
  | 'WFA' | 'EMEA' | 'AMER' | 'APAC' | 'NAM'
  | 'LATAM' | 'EU_UK' | 'US_ONLY' | 'MEA_SSA' | 'UTC_EOR';

export type Seniority = 'Entry' | 'Mid-level' | 'Senior';

export interface Job {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  url: string;
  source: string;
  description: string;
  regions: RegionTag[];
  seniority: Seniority;
  yearsRequired?: string | null;
  salary?: string | null;
  category: string;
  postedAt: string;
  vacancies?: number | null;
  isLegit: boolean;
  tags: string[];
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  photoURL?: string;
  isPremium: boolean;
  freeChecksUsedThisMonth: number;
  lastCheckMonth: string;
  learningList: string[];
  cvFacts?: CvFacts;
  skills?: string[];
  updatedAt: string;
}

export interface CvFacts {
  headline: string;
  skills: string[];
  seniority: Seniority;
  yearsExperience: number;
  regions: RegionTag[];
  strengths: string[];
  gaps: string[];
}

export interface ReadinessTask {
  id: string;
  title: string;
  why: string;
  scoreBoost: number;
  completed: boolean;
  resource?: string;
}
