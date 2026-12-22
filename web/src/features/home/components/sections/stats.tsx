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
import { Activity, Clock, Layers, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'

import { cn } from '@/lib/utils'

interface StatsProps {
  className?: string
}

export function Stats(props: StatsProps) {
  const { t } = useTranslation()

  const telemetryItems = [
    {
      value: '0 SEU',
      label: t('home.stats.seuLabel'),
      hint: t('home.stats.seuHint'),
      icon: (
        <ShieldCheck className='size-4 text-emerald-600 dark:text-emerald-400' />
      ),
    },
    {
      value: 'TMR ×3',
      label: t('home.stats.tmrLabel'),
      hint: t('home.stats.tmrHint'),
      icon: <Layers className='size-4 text-blue-600 dark:text-blue-400' />,
    },
    {
      value: 'OpenAI · Claude · Gemini',
      label: t('home.stats.protocolLabel'),
      hint: t('home.stats.protocolHint'),
      icon: <Activity className='size-4 text-amber-600 dark:text-amber-400' />,
    },
    {
      value: '24/7',
      label: t('home.stats.beamlineLabel'),
      hint: t('home.stats.beamlineHint'),
      icon: <Clock className='size-4 text-violet-600 dark:text-violet-400' />,
    },
  ]

  return (
    <section
      aria-label={t('home.stats.sectionLabel')}
      className={cn(
        'border-border/50 bg-muted/20 relative z-10 border-y',
        props.className
      )}
    >
      <div className='mx-auto max-w-6xl px-6 py-9 md:py-11'>
        <div className='grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8'>
          {telemetryItems.map((item) => (
            <div
              key={item.value}
              className='border-border/50 bg-card/70 flex flex-col gap-1.5 rounded-xl border px-4 py-3.5 backdrop-blur-xs'
            >
              <div className='flex items-center justify-between gap-2'>
                <span className='font-mono text-lg font-bold tracking-tight tabular-nums sm:text-xl'>
                  {item.value}
                </span>
                {item.icon}
              </div>
              <span className='text-foreground/90 text-xs font-medium'>
                {item.label}
              </span>
              <span className='text-muted-foreground text-[11px] leading-relaxed'>
                {item.hint}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
