import {
  HeadContent,
  Outlet,
  Scripts,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import { TanStackRouterDevtools } from '@tanstack/react-router-devtools'
import * as React from 'react'
import { DefaultCatchBoundary } from '../components/DefaultCatchBoundary'
import { Footer } from '../components/Footer'
import { Navbar } from '../components/Navbar'
import { NotFound } from '../components/NotFound'
import type { Session } from '../lib/types'
import { getSessionFn } from '../server/auth'
import appCss from '../styles/app.css?url'
import { seo } from '../utils/seo'

export type RouterContext = {
  session: Session
}

const FALLBACK_SESSION: Session = {
  user: null,
  plan: 'free',
  profile: null,
  configured: true,
}

export const Route = createRootRouteWithContext<RouterContext>()({
  beforeLoad: async () => {
    const session = await getSessionFn()
    return { session }
  },
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      ...seo({
        title: 'Remotejowi — Land your remote job today. Apply where you are a top applicant and save hundreds of hours.',
        description:
          'Land your remote job today. Apply where you are a top applicant and save hundreds of hours. Winner Blueprints on every job, free CV readiness checks, and 1-click apply to the hiring manager.',
        keywords:
          'remote jobs, entry level jobs, ATS resume checker, cover letter generator, recruiter contacts, job search copilot',
      }),
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
    ],
  }),
  errorComponent: (props) => (
    <RootDocument session={FALLBACK_SESSION}>
      <DefaultCatchBoundary {...props} />
    </RootDocument>
  ),
  notFoundComponent: () => (
    <RootDocument session={FALLBACK_SESSION}>
      <NotFound />
    </RootDocument>
  ),
  component: RootComponent,
})

function RootComponent() {
  const { session } = Route.useRouteContext()

  return (
    <RootDocument session={session}>
      <Outlet />
    </RootDocument>
  )
}

function RootDocument({
  children,
  session,
}: {
  children: React.ReactNode
  session: Session
}) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body className="flex min-h-screen flex-col bg-background text-foreground antialiased">
        <Navbar session={session} />
        <div className="flex-1">{children}</div>
        <Footer />
        {import.meta.env.DEV ? <TanStackRouterDevtools position="bottom-right" /> : null}
        <Scripts />
      </body>
    </html>
  )
}
