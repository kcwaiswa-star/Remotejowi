import { Link, createFileRoute, useRouter } from '@tanstack/react-router'
import * as React from 'react'
import { CheckCircle2, FileText, Loader2, Save, Upload } from 'lucide-react'
import { Alert } from '../../components/ui/alert'
import { Badge } from '../../components/ui/badge'
import { Button } from '../../components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/card'
import { Input } from '../../components/ui/input'
import { Label } from '../../components/ui/label'
import { Textarea } from '../../components/ui/textarea'
import type { JobLevel } from '../../lib/types'
import { cn } from '../../lib/utils'
import { extractCvFn, saveProfileFn } from '../../server/profile'

export const Route = createFileRoute('/_authed/profile')({
  component: ProfilePage,
})

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

function ProfilePage() {
  const { session } = Route.useRouteContext()
  const router = useRouter()
  const profile = session.profile

  const [fullName, setFullName] = React.useState(profile?.fullName ?? '')
  const [targetRole, setTargetRole] = React.useState(profile?.targetRole ?? '')
  const [level, setLevel] = React.useState<JobLevel | ''>(profile?.experienceLevel ?? '')
  const [cvText, setCvText] = React.useState(profile?.cvText ?? '')
  const [cvFilename, setCvFilename] = React.useState(profile?.cvFilename ?? '')
  const [saving, setSaving] = React.useState(false)
  const [extracting, setExtracting] = React.useState(false)
  const [notice, setNotice] = React.useState<{ tone: 'success' | 'error' | 'info'; text: string } | null>(
    null,
  )

  React.useEffect(() => {
    if (!profile) return
    setFullName(profile.fullName ?? '')
    setTargetRole(profile.targetRole ?? '')
    setLevel(profile.experienceLevel ?? '')
    setCvText(profile.cvText ?? '')
    setCvFilename(profile.cvFilename ?? '')
  }, [profile])

  const wordCount = cvText.trim() ? cvText.trim().split(/\s+/).length : 0

  async function handleSave(e?: React.FormEvent) {
    e?.preventDefault()
    if (saving) return
    setSaving(true)
    setNotice(null)
    const res = await saveProfileFn({
      data: {
        fullName,
        targetRole,
        experienceLevel: level || undefined,
        cvText,
        cvFilename,
      },
    })
    if (res.ok) {
      setNotice({ tone: 'success', text: 'Profile saved. Your CV is now used on every job.' })
      await router.invalidate()
    } else {
      setNotice({ tone: 'error', text: res.message })
    }
    setSaving(false)
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (file.size > 6 * 1024 * 1024) {
      setNotice({ tone: 'error', text: 'That file is over 6 MB. Please upload a smaller PDF.' })
      return
    }

    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
    const isText = file.type.startsWith('text/') || file.name.toLowerCase().endsWith('.txt')

    if (isText) {
      const text = await file.text()
      setCvText(text.slice(0, 30000))
      setCvFilename(file.name)
      setNotice({ tone: 'info', text: 'Text file loaded — review it below, then save.' })
      return
    }

    if (!isPdf) {
      setNotice({ tone: 'error', text: 'Upload a PDF, or paste your CV text below.' })
      return
    }

    setExtracting(true)
    setNotice(null)
    try {
      const buffer = await file.arrayBuffer()
      const res = await extractCvFn({
        data: { filename: file.name, base64: toBase64(buffer) },
      })
      if (!res.ok) {
        setNotice({ tone: 'error', text: res.message })
      } else {
        setCvText(res.text)
        setCvFilename(res.filename)
        setNotice({
          tone: 'info',
          text: `Extracted ${res.text.trim().split(/\s+/).length} words from ${res.filename}. Review it below, then save.`,
        })
      }
    } catch (err) {
      console.error(err)
      setNotice({ tone: 'error', text: 'Could not read that file. Try another PDF or paste the text.' })
    }
    setExtracting(false)
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Your career profile</h1>
          <p className="mt-1 text-muted-foreground">
            Add your CV once to unlock match scores, unlimited readiness checks, execution plans
            and 1-click apply — all grounded in it.
          </p>
        </div>
        <Badge variant={session.plan === 'pro' ? 'pro' : 'secondary'}>
          {session.plan === 'pro' ? 'Pro plan' : 'Free plan'}
        </Badge>
      </div>

      <form onSubmit={handleSave} className="mt-8 space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Job preferences</CardTitle>
            <CardDescription>We use these to keep the job list and your kit relevant.</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input
                id="fullName"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ada Okafor"
                autoComplete="name"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="targetRole">Target role</Label>
              <Input
                id="targetRole"
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Junior Frontend Developer"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label>Experience level</Label>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { value: 'entry', label: 'Entry-level', hint: '0–2 years' },
                    { value: 'mid', label: 'Mid-level', hint: '2–4 years' },
                  ] as const
                ).map((option) => {
                  const active = level === option.value
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setLevel(option.value)}
                      className={cn(
                        'rounded-xl border px-4 py-2.5 text-left text-sm transition-colors',
                        active
                          ? 'border-indigo-600 bg-indigo-50 text-indigo-900'
                          : 'border-border hover:bg-muted',
                      )}
                    >
                      <span className="block font-medium">{option.label}</span>
                      <span className="text-xs text-muted-foreground">{option.hint}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4">
            <div>
              <CardTitle>Your CV</CardTitle>
              <CardDescription>
                Upload a PDF (we extract the text) or paste it below. The more specific and
                keyword-rich it is, the higher your match scores and the better the answers.
              </CardDescription>
            </div>
            <label
              htmlFor="cv-upload"
              className={cn(
                'inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-medium shadow-xs transition-colors hover:bg-muted',
                extracting && 'pointer-events-none opacity-60',
              )}
            >
              {extracting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {extracting ? 'Reading PDF…' : 'Upload PDF'}
              <input
                id="cv-upload"
                type="file"
                accept=".pdf,.txt,application/pdf,text/plain"
                className="sr-only"
                onChange={handleFile}
              />
            </label>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <FileText className="h-3.5 w-3.5" />
              {cvFilename ? (
                <span>
                  Source: <span className="font-medium text-foreground">{cvFilename}</span>
                </span>
              ) : (
                <span>No file yet — paste your CV text into the box below.</span>
              )}
              <span className="ml-auto tabular-nums">{wordCount} words</span>
            </div>
            <Textarea
              value={cvText}
              onChange={(e) => setCvText(e.target.value)}
              placeholder={`Ada Okafor\nada@example.com · github.com/ada\n\nSUMMARY\n…\n\nPROJECTS\n…\n\nSKILLS\nReact, TypeScript, …`}
              className="min-h-96 font-mono text-xs leading-relaxed"
              spellCheck={false}
            />
            <p className="text-xs text-muted-foreground">
              Tip: the Readiness Check rewards concrete evidence — numbers, project names, links to
              live work, and the exact keywords from the job post.
            </p>
          </CardContent>
        </Card>

        {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link to="/jobs" className="text-sm font-medium text-primary hover:underline" search={{}}>
            Browse jobs →
          </Link>
          <Button type="submit" disabled={saving || extracting}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            {saving ? 'Saving…' : 'Save profile'}
          </Button>
        </div>

        {session.plan === 'free' ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-indigo-200 bg-indigo-50/50 p-5">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 text-indigo-600" />
              <div>
                <p className="text-sm font-medium">Free plan: unlimited readiness checks</p>
                <p className="text-sm text-muted-foreground">
                  Pro is $10/month for the Step-by-Step Execution Plan and 1-Click Apply to the hiring manager.
                </p>
              </div>
            </div>
            <Link to="/upgrade" className="text-sm font-medium text-primary hover:underline">
              See Pro →
            </Link>
          </div>
        ) : null}
      </form>
    </div>
  )
}
