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
import { KeyRound, Rocket, UserPlus } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { CopyButton } from '@/components/copy-button'
import { useStatus } from '@/hooks/use-status'

export function HowItWorks() {
  const { t } = useTranslation()
  const { status } = useStatus()

  const rawOrigin =
    (status?.server_address as string | undefined)?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  const apiBaseUrl = `${rawOrigin.replace(/\/+$/, '')}/v1`

  const steps = [
    {
      num: '1',
      title: t('home.steps.s1.title'),
      desc: t('home.steps.s1.desc'),
      icon: <UserPlus className='size-6' strokeWidth={1.6} />,
    },
    {
      num: '2',
      title: t('home.steps.s2.title'),
      desc: t('home.steps.s2.desc'),
      icon: <KeyRound className='size-6' strokeWidth={1.6} />,
    },
    {
      num: '3',
      title: t('home.steps.s3.title'),
      desc: t('home.steps.s3.desc'),
      icon: <Rocket className='size-6' strokeWidth={1.6} />,
    },
  ]

  return (
    <section
      id='quick-start'
      className='border-border/40 relative z-10 border-t px-6 py-24 md:py-28'
    >
      <div className='mx-auto max-w-6xl'>
        <AnimateInView className='mb-14 text-center md:mb-16'>
          <p className='text-primary mb-3 font-mono text-xs font-medium tracking-widest uppercase'>
            {t('home.steps.eyebrow')}
          </p>
          <h2 className='text-2xl font-bold tracking-tight md:text-3xl'>
            {t('home.steps.heading')}
          </h2>
        </AnimateInView>

        <div className='grid gap-8 md:grid-cols-3 md:gap-12'>
          {steps.map((step, i) => (
            <AnimateInView
              key={step.num}
              delay={i * 120}
              animation='fade-up'
              className='relative flex flex-col items-center text-center'
            >
              <div className='relative mb-6'>
                <div className='text-primary border-border/60 bg-card flex size-16 items-center justify-center rounded-2xl border shadow-xs'>
                  {step.icon}
                </div>
                <div className='bg-foreground text-background absolute -top-2 -right-2 flex size-6 items-center justify-center rounded-full font-mono text-xs font-bold'>
                  {step.num}
                </div>
              </div>
              <h3 className='mb-2 text-base font-semibold'>{step.title}</h3>
              <p className='text-muted-foreground max-w-[260px] text-sm leading-relaxed'>
                {step.desc}
              </p>
            </AnimateInView>
          ))}
        </div>

        {/* One-click Base URL copy bar */}
        <AnimateInView delay={220} className='mt-14'>
          <div className='border-border/60 bg-card/80 mx-auto flex max-w-2xl flex-col items-center justify-between gap-3 rounded-2xl border px-4 py-3.5 shadow-xs sm:flex-row sm:px-5'>
            <div className='flex min-w-0 flex-col gap-0.5 text-center sm:text-left'>
              <span className='text-muted-foreground font-mono text-[10px] tracking-widest uppercase'>
                {t('home.steps.baseUrlLabel')}
              </span>
              <code className='text-foreground truncate font-mono text-sm font-medium'>
                {apiBaseUrl}
              </code>
            </div>
            <CopyButton
              value={apiBaseUrl}
              variant='outline'
              size='sm'
              className='gap-1.5 rounded-lg px-3.5 text-xs'
              aria-label={t('Copy API Base URL')}
            >
              <span>{t('Copy Base URL')}</span>
            </CopyButton>
          </div>
        </AnimateInView>
      </div>
    </section>
  )
}
