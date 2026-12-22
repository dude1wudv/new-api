/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Link } from '@tanstack/react-router'
import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { Button } from '@/components/ui/button'

interface CTAProps {
  className?: string
  isAuthenticated?: boolean
}

export function CTA(props: CTAProps) {
  const { t } = useTranslation()

  if (props.isAuthenticated) {
    return null
  }

  return (
    <section className='relative z-10 overflow-hidden px-6 py-24 md:py-28'>
      {/* Cobalt + bond-wire gold mesh */}
      <div
        aria-hidden='true'
        className='absolute inset-0 -z-10 opacity-25 dark:opacity-[0.12]'
        style={{
          background: [
            'radial-gradient(ellipse 50% 50% at 30% 50%, oklch(0.55 0.17 254 / 70%) 0%, transparent 70%)',
            'radial-gradient(ellipse 42% 42% at 72% 42%, oklch(0.76 0.16 78 / 55%) 0%, transparent 70%)',
          ].join(', '),
        }}
      />

      <AnimateInView
        className='mx-auto max-w-2xl text-center'
        animation='scale-in'
      >
        <h2 className='text-2xl leading-tight font-bold tracking-tight md:text-4xl'>
          {t('home.cta.titleLine1')}
          <br />
          <span className='bg-gradient-to-r from-blue-600 via-sky-500 to-amber-500 bg-clip-text text-transparent dark:from-sky-400 dark:via-amber-300 dark:to-amber-500'>
            {t('home.cta.titleLine2')}
          </span>
        </h2>
        <p className='text-muted-foreground mx-auto mt-5 max-w-lg text-sm leading-relaxed md:text-base'>
          {t('home.cta.description')}
        </p>
        <div className='mt-8 flex flex-wrap items-center justify-center gap-3'>
          <Button
            nativeButton={false}
            className='group rounded-lg'
            render={<Link to='/sign-up' />}
          >
            {t('Claim Vault Access')}
            <ArrowRight className='ml-1 size-3.5 transition-transform duration-200 group-hover:translate-x-0.5' />
          </Button>
          <Button
            variant='outline'
            nativeButton={false}
            className='border-border/60 hover:border-border hover:bg-muted/50 rounded-lg'
            render={<Link to='/sign-in' />}
          >
            {t('Sign in')}
          </Button>
          <Button
            variant='outline'
            nativeButton={false}
            className='border-border/60 hover:border-border hover:bg-muted/50 rounded-lg'
            render={<Link to='/pricing' />}
          >
            {t('Model Pricing')}
          </Button>
        </div>
      </AnimateInView>
    </section>
  )
}
