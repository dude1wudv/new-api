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
import {
  CircuitBoard,
  Cpu,
  FileText,
  Gauge,
  KeyRound,
  Radiation,
  ShieldAlert,
  ShieldCheck,
  Wallet,
} from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'

interface FeaturesProps {
  className?: string
}

const MEMORY_AND_EFFECT_TAGS = [
  'SEU',
  'SEL',
  'SET',
  'TID',
  'DDR5',
  'SRAM',
  'HBM',
  '3D-IC',
] as const

export function Features(_props: FeaturesProps) {
  const { t } = useTranslation()

  const features = [
    {
      id: 'radiation-effects',
      num: '01',
      title: t('home.features.radiation.title'),
      desc: t('home.features.radiation.desc'),
      span: 'md:col-span-2',
      icon: <Radiation className='size-4 text-amber-500' />,
      visual: (
        <div className='mt-4 grid grid-cols-4 gap-2'>
          {MEMORY_AND_EFFECT_TAGS.map((tag) => (
            <div
              key={tag}
              className='border-border/50 bg-muted/25 text-foreground/80 flex items-center justify-center rounded-lg border px-2.5 py-2 font-mono text-xs font-medium transition-colors duration-200 hover:border-amber-500/40 hover:bg-amber-500/10'
            >
              {tag}
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'tmr-voter',
      num: '02',
      title: t('home.features.tmr.title'),
      desc: t('home.features.tmr.desc'),
      span: 'md:col-span-1',
      icon: <ShieldCheck className='size-4 text-emerald-500' />,
      visual: (
        <div className='mt-4 flex items-center justify-center'>
          <svg
            aria-hidden='true'
            viewBox='0 0 210 92'
            fill='none'
            className='w-full max-w-[210px]'
          >
            {/* Three redundant channels */}
            <rect
              x='4'
              y='6'
              width='52'
              height='20'
              rx='6'
              className='fill-blue-500/12 stroke-blue-500/50'
              strokeWidth='1.2'
            />
            <text
              x='30'
              y='19'
              textAnchor='middle'
              className='fill-current font-mono text-[9px] font-semibold'
            >
              CH-A
            </text>
            <rect
              x='4'
              y='36'
              width='52'
              height='20'
              rx='6'
              className='fill-blue-500/12 stroke-blue-500/50'
              strokeWidth='1.2'
            />
            <text
              x='30'
              y='49'
              textAnchor='middle'
              className='fill-current font-mono text-[9px] font-semibold'
            >
              CH-B
            </text>
            <rect
              x='4'
              y='66'
              width='52'
              height='20'
              rx='6'
              className='fill-amber-500/12 stroke-amber-500/50'
              strokeWidth='1.2'
            />
            <text
              x='30'
              y='79'
              textAnchor='middle'
              className='fill-current font-mono text-[9px] font-semibold'
            >
              CH-C
            </text>

            {/* Routing traces */}
            <path
              d='M56 16H78L96 38M56 46H96M56 76H78L96 54'
              className='stroke-muted-foreground/50'
              strokeWidth='1.4'
              strokeLinecap='round'
            />

            {/* Majority Voter core */}
            <rect
              x='96'
              y='24'
              width='58'
              height='44'
              rx='10'
              className='fill-emerald-500/12 stroke-emerald-500/60'
              strokeWidth='1.5'
            />
            <text
              x='125'
              y='44'
              textAnchor='middle'
              className='fill-emerald-600 font-mono text-[9px] font-bold dark:fill-emerald-400'
            >
              TMR
            </text>
            <text
              x='125'
              y='56'
              textAnchor='middle'
              className='fill-muted-foreground font-mono text-[8px]'
            >
              VOTER
            </text>

            {/* Clean output */}
            <path
              d='M154 46H182'
              className='stroke-emerald-500'
              strokeWidth='1.8'
              strokeLinecap='round'
            />
            <circle cx='190' cy='46' r='8' className='fill-emerald-500/20' />
            <circle cx='190' cy='46' r='4' className='fill-emerald-500' />
          </svg>
        </div>
      ),
    },
    {
      id: 'ai-chip-design',
      num: '03',
      title: t('home.features.design.title'),
      desc: t('home.features.design.desc'),
      span: 'md:col-span-1',
      icon: <CircuitBoard className='size-4 text-blue-500' />,
      visual: (
        <div className='mt-4 space-y-2'>
          {[
            t('home.features.design.step1'),
            t('home.features.design.step2'),
            t('home.features.design.step3'),
          ].map((step, i) => (
            <div key={step} className='flex items-center gap-2'>
              <div
                className={`flex size-6 items-center justify-center rounded-full font-mono text-[10px] font-bold ${
                  i === 1
                    ? 'border border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                    : 'border-border/50 bg-muted text-muted-foreground border'
                }`}
              >
                {i + 1}
              </div>
              <div className='bg-border/50 h-px flex-1' />
              <span className='text-muted-foreground text-xs'>{step}</span>
            </div>
          ))}
        </div>
      ),
    },
    {
      id: 'vault-billing',
      num: '04',
      title: t('home.features.vault.title'),
      desc: t('home.features.vault.desc'),
      span: 'md:col-span-2',
      icon: <Wallet className='size-4 text-violet-500' />,
      visual: (
        <div className='mt-4 flex flex-wrap items-center gap-3'>
          <div className='flex -space-x-2'>
            {['KEY', 'GRP', 'LOG', 'ECC'].map((tag) => (
              <div
                key={tag}
                className='border-background from-muted to-muted/60 text-foreground/80 flex size-9 items-center justify-center rounded-full border-2 bg-gradient-to-br font-mono text-[9px] font-bold'
              >
                {tag}
              </div>
            ))}
          </div>
          <div className='text-muted-foreground flex items-center gap-1.5 text-xs'>
            <span className='inline-block size-1.5 rounded-full bg-emerald-500' />
            <span>{t('home.features.vault.caption')}</span>
          </div>
        </div>
      ),
    },
  ]

  const extraFeatures = [
    {
      icon: <Gauge className='size-4' />,
      title: t('home.features.extra.latencyTitle'),
      desc: t('home.features.extra.latencyDesc'),
    },
    {
      icon: <ShieldAlert className='size-4' />,
      title: t('home.features.extra.latchupTitle'),
      desc: t('home.features.extra.latchupDesc'),
    },
    {
      icon: <FileText className='size-4' />,
      title: t('home.features.extra.paperTitle'),
      desc: t('home.features.extra.paperDesc'),
    },
    {
      icon: <KeyRound className='size-4' />,
      title: t('home.features.extra.singleKeyTitle'),
      desc: t('home.features.extra.singleKeyDesc'),
    },
  ]

  return (
    <section className='relative z-10 px-6 py-24 md:py-28'>
      <div className='mx-auto max-w-6xl'>
        <AnimateInView className='mb-14 max-w-2xl md:mb-16'>
          <p className='text-primary mb-3 inline-flex items-center gap-1.5 font-mono text-xs font-medium tracking-widest uppercase'>
            <Cpu className='size-3.5' />
            <span>{t('home.features.eyebrow')}</span>
          </p>
          <h2 className='text-2xl font-bold tracking-tight md:text-4xl'>
            {t('home.features.heading')}
          </h2>
          <p className='text-muted-foreground mt-3 text-sm leading-relaxed md:text-base'>
            {t('home.features.subheading')}
          </p>
        </AnimateInView>

        {/* Bento Grid */}
        <div className='grid grid-cols-1 gap-4 md:grid-cols-3 md:gap-5'>
          {features.map((feature, i) => (
            <AnimateInView
              key={feature.id}
              delay={i * 90}
              className={feature.span}
            >
              <div className='group border-border/60 bg-card/65 hover:border-primary/40 hover:bg-card relative h-full overflow-hidden rounded-2xl border p-6 transition-all duration-300 md:p-7'>
                <div className='mb-4 flex items-center justify-between'>
                  <div className='flex items-center gap-2.5'>
                    <div className='border-border/50 bg-muted/50 flex size-8 items-center justify-center rounded-lg border'>
                      {feature.icon}
                    </div>
                    <h3 className='text-base font-semibold'>{feature.title}</h3>
                  </div>
                  <span className='text-muted-foreground/45 font-mono text-xs'>
                    {feature.num}
                  </span>
                </div>
                <p className='text-muted-foreground text-sm leading-relaxed'>
                  {feature.desc}
                </p>
                {feature.visual}
              </div>
            </AnimateInView>
          ))}
        </div>

        {/* Extra lab highlights */}
        <div className='border-border/50 mt-12 grid grid-cols-2 gap-6 border-t pt-12 md:grid-cols-4 md:gap-8'>
          {extraFeatures.map((item, i) => (
            <AnimateInView key={item.title} delay={i * 75}>
              <div className='space-y-2'>
                <div className='text-primary/80'>{item.icon}</div>
                <h4 className='text-sm font-medium'>{item.title}</h4>
                <p className='text-muted-foreground text-xs leading-relaxed'>
                  {item.desc}
                </p>
              </div>
            </AnimateInView>
          ))}
        </div>
      </div>
    </section>
  )
}
