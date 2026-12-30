import * as React from 'react'
import { Check, Sparkles } from 'lucide-react'
import { FREE_FEATURES, PRO_FEATURES, PRO_PRICE_USD } from '~/lib/limits'
import type { Plan } from '~/lib/types'
import { cn } from '~/lib/utils'
import { Badge } from './ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card'

export function PricingCards({
  currentPlan,
  renderCta,
}: {
  currentPlan?: Plan
  renderCta: (tier: 'free' | 'pro') => React.ReactNode
}) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <Card className="flex flex-col">
        <CardHeader>
          <CardDescription>Free</CardDescription>
          <CardTitle className="flex items-baseline gap-1 text-4xl">
            $0<span className="text-base font-normal text-muted-foreground">/month</span>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            Enough to fix a CV and test the workflow on a few real jobs.
          </p>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-5">
          <ul className="space-y-2.5">
            {FREE_FEATURES.map((feature) => (
              <li key={feature} className="flex gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto">{renderCta('free')}</div>
        </CardContent>
      </Card>

      <Card className="relative flex flex-col border-indigo-200 shadow-md ring-1 ring-indigo-600/10">
        <div className="absolute right-4 top-4">
          <Badge variant="pro">
            <Sparkles className="h-3 w-3" />
            Most popular
          </Badge>
        </div>
        <CardHeader>
          <CardDescription>Pro</CardDescription>
          <CardTitle className="flex items-baseline gap-1 text-4xl">
            ${PRO_PRICE_USD}
            <span className="text-base font-normal text-muted-foreground">/month</span>
          </CardTitle>
          <p className="text-sm text-muted-foreground">
            For anyone applying to several remote roles a week. Cancel anytime.
          </p>
        </CardHeader>
        <CardContent className="flex flex-1 flex-col gap-5">
          <ul className="space-y-2.5">
            {PRO_FEATURES.map((feature) => (
              <li key={feature} className="flex gap-2 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                <span>{feature}</span>
              </li>
            ))}
          </ul>
          <div className="mt-auto">{renderCta('pro')}</div>
        </CardContent>
      </Card>
    </div>
  )
}
