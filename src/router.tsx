import { createRouter } from '@tanstack/react-router'
import { routeTree } from './routeTree.gen'
import type { Session } from './lib/types'

const initialSession: Session = {
  user: null,
  plan: 'free',
  profile: null,
  configured: false,
}

export function getRouter() {
  const router = createRouter({
    routeTree,
    scrollRestoration: true,
    defaultPreload: 'intent',
    context: {
      session: initialSession,
    },
  })

  return router
}

declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof getRouter>
  }
}
