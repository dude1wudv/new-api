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
import { useTranslation } from 'react-i18next'

import { Skeleton } from '@/components/ui/skeleton'
import { useSystemConfig } from '@/hooks/use-system-config'

type AuthLayoutProps = {
  children: React.ReactNode
}

export function AuthLayout(props: AuthLayoutProps) {
  const { t } = useTranslation()
  const { systemName, logo, loading } = useSystemConfig()

  return (
    <div className='relative grid min-h-svh max-w-none overflow-hidden'>
      {/* Wafer grid + subtle cobalt/gold ambient wash */}
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 -z-10 opacity-25 dark:opacity-[0.14]'
        style={{
          background: [
            'radial-gradient(ellipse 50% 42% at 22% 18%, oklch(0.55 0.17 254 / 65%) 0%, transparent 72%)',
            'radial-gradient(ellipse 42% 38% at 82% 80%, oklch(0.76 0.16 78 / 50%) 0%, transparent 72%)',
          ].join(', '),
        }}
      />
      <div
        aria-hidden='true'
        className='pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,var(--border)_1px,transparent_1px),linear-gradient(to_bottom,var(--border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_65%_55%_at_50%_40%,black_25%,transparent_100%)] bg-[size:3.5rem_3.5rem] opacity-[0.14] dark:opacity-[0.08]'
      />

      <Link
        to='/'
        className='absolute top-4 left-4 z-10 flex items-center gap-2.5 transition-opacity hover:opacity-85 sm:top-8 sm:left-8'
      >
        <div className='relative size-9 shrink-0'>
          {loading ? (
            <Skeleton className='absolute inset-0 rounded-lg' />
          ) : (
            <img
              src={logo}
              alt={t('Logo')}
              className='size-9 rounded-lg object-contain'
            />
          )}
        </div>
        {loading ? (
          <Skeleton className='h-6 w-28' />
        ) : (
          <div className='flex flex-col leading-tight'>
            <h1 className='text-base font-semibold tracking-tight sm:text-lg'>
              {systemName}
            </h1>
            <span className='text-muted-foreground font-mono text-[10px] tracking-wider uppercase'>
              {t('auth.labSubtitle')}
            </span>
          </div>
        )}
      </Link>

      <div className='container flex items-center pt-20 sm:pt-0'>
        <div className='mx-auto flex w-full flex-col justify-center space-y-2 px-4 py-8 sm:w-[480px] sm:p-8'>
          {props.children}
        </div>
      </div>
    </div>
  )
}
