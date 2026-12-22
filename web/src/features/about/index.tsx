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
import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import {
  CircuitBoard,
  Cpu,
  ExternalLink,
  Radiation,
  ShieldCheck,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { PublicLayout } from '@/components/layout'
import { RichContent } from '@/components/rich-content'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'
import { DEFAULT_LOGO, DEFAULT_SYSTEM_NAME } from '@/lib/constants'
import { isHttpUrl, isLikelyHtml } from '@/lib/content-format'
import { requireServerSuccess } from '@/lib/server-error-message'

import { getAboutContent } from './api'

const PROFESSOR_HOMEPAGE_URL = 'https://gr.xjtu.edu.cn/yang.li/'
const CURRENT_YEAR = new Date().getFullYear()

function EmptyAboutState() {
  const { t } = useTranslation()
  const { systemName, logo } = useSystemConfig()
  const displayName = systemName || DEFAULT_SYSTEM_NAME
  const displayLogo = logo || DEFAULT_LOGO

  const researchPillars = [
    {
      icon: <Radiation className='size-5 text-amber-500' />,
      title: t('about.lab.pillar1.title'),
      desc: t('about.lab.pillar1.desc'),
    },
    {
      icon: <Cpu className='size-5 text-blue-500' />,
      title: t('about.lab.pillar2.title'),
      desc: t('about.lab.pillar2.desc'),
    },
    {
      icon: <CircuitBoard className='size-5 text-emerald-500' />,
      title: t('about.lab.pillar3.title'),
      desc: t('about.lab.pillar3.desc'),
    },
  ]

  return (
    <div className='mx-auto flex max-w-4xl flex-col gap-8 px-4 py-12 md:py-16'>
      {/* Lab identity hero card */}
      <div className='border-border/60 bg-card/85 relative overflow-hidden rounded-3xl border p-6 shadow-xs md:p-10'>
        <div
          aria-hidden='true'
          className='pointer-events-none absolute -top-24 -right-24 size-64 rounded-full opacity-20 blur-3xl dark:opacity-15'
          style={{ background: 'oklch(0.75 0.16 78)' }}
        />
        <div className='relative flex flex-col gap-5'>
          <div className='flex items-center gap-3.5'>
            <img
              src={displayLogo}
              alt={displayName}
              className='size-12 rounded-xl object-contain'
            />
            <div>
              <p className='text-primary font-mono text-xs font-medium tracking-wider uppercase'>
                {t('about.lab.affiliation')}
              </p>
              <h1 className='text-2xl font-bold tracking-tight md:text-3xl'>
                {displayName}
              </h1>
            </div>
          </div>

          <p className='text-muted-foreground max-w-2xl text-sm leading-relaxed md:text-base'>
            {t('about.lab.intro')}
          </p>

          <div className='flex flex-wrap items-center gap-3 pt-1'>
            <Button
              variant='default'
              nativeButton={false}
              className='rounded-lg'
              render={
                <a
                  href={PROFESSOR_HOMEPAGE_URL}
                  target='_blank'
                  rel='noopener noreferrer'
                />
              }
            >
              <span>{t('about.lab.supervisorButton')}</span>
              <ExternalLink className='ml-1.5 size-3.5' />
            </Button>
            <Button
              variant='outline'
              nativeButton={false}
              className='rounded-lg'
              render={<Link to='/pricing' />}
            >
              {t('Model Pricing')}
            </Button>
          </div>
        </div>
      </div>

      {/* Research pillars */}
      <div className='grid gap-4 md:grid-cols-3'>
        {researchPillars.map((pillar) => (
          <div
            key={pillar.title}
            className='border-border/60 bg-card/70 flex flex-col gap-3 rounded-2xl border p-5'
          >
            <div className='border-border/50 bg-muted/50 flex size-10 items-center justify-center rounded-xl border'>
              {pillar.icon}
            </div>
            <h2 className='text-sm font-semibold'>{pillar.title}</h2>
            <p className='text-muted-foreground text-xs leading-relaxed'>
              {pillar.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Lab usage etiquette */}
      <div className='border-border/60 bg-muted/25 flex items-start gap-3 rounded-2xl border px-5 py-4'>
        <ShieldCheck className='text-primary mt-0.5 size-5 shrink-0' />
        <div className='space-y-1 text-xs leading-relaxed'>
          <p className='text-foreground font-medium'>
            {t('about.lab.rulesTitle')}
          </p>
          <p className='text-muted-foreground'>{t('about.lab.rulesDesc')}</p>
        </div>
      </div>

      {/* Consolidated AGPLv3 open-source engine attribution (only in About footer) */}
      <div className='border-border/40 text-muted-foreground/55 space-y-1.5 border-t pt-6 text-center text-xs'>
        <p>
          {t('about.lab.ossAttributionPrefix')}{' '}
          <a
            href='https://github.com/QuantumNous/new-api'
            target='_blank'
            rel='noopener noreferrer'
            className='hover:text-foreground underline underline-offset-2 transition-colors'
          >
            New API
          </a>{' '}
          (© {CURRENT_YEAR} QuantumNous ·{' '}
          <a
            href='https://github.com/QuantumNous/new-api/blob/main/LICENSE'
            target='_blank'
            rel='noopener noreferrer'
            className='hover:text-foreground underline underline-offset-2 transition-colors'
          >
            AGPL v3.0
          </a>
          ). Frontend design and development by New API contributors.
        </p>
      </div>
    </div>
  )
}

export function About() {
  const { t } = useTranslation()
  const { data, isLoading } = useQuery({
    queryKey: ['about-content'],
    queryFn: async () => requireServerSuccess(await getAboutContent()),
  })

  const rawContent = data?.data?.trim() ?? ''
  const hasContent = rawContent.length > 0
  const isUrl = hasContent && isHttpUrl(rawContent)
  const contentIsHtml = hasContent && isLikelyHtml(rawContent)

  if (isLoading) {
    return (
      <PublicLayout>
        <div className='mx-auto flex max-w-4xl flex-col gap-4 py-12'>
          <Skeleton className='h-8 w-[45%]' />
          <Skeleton className='h-4 w-full' />
          <Skeleton className='h-4 w-[90%]' />
          <Skeleton className='h-4 w-[80%]' />
        </div>
      </PublicLayout>
    )
  }

  if (!hasContent) {
    return (
      <PublicLayout>
        <EmptyAboutState />
      </PublicLayout>
    )
  }

  if (isUrl) {
    return (
      <PublicLayout showMainContainer={false}>
        <iframe
          src={rawContent}
          className='h-[calc(100vh-3.5rem)] w-full border-0'
          title={t('About')}
          sandbox='allow-forms allow-popups allow-popups-to-escape-sandbox allow-scripts'
        />
      </PublicLayout>
    )
  }

  if (contentIsHtml) {
    return (
      <PublicLayout showMainContainer={false}>
        <RichContent
          mode='html'
          htmlVariant='isolated'
          content={rawContent}
          className='prose-neutral dark:prose-invert max-w-none'
        />
      </PublicLayout>
    )
  }

  return (
    <PublicLayout>
      <div className='mx-auto max-w-6xl px-4 py-8'>
        <RichContent
          mode='markdown'
          content={rawContent}
          className='prose-neutral dark:prose-invert max-w-none'
        />
      </div>
    </PublicLayout>
  )
}
