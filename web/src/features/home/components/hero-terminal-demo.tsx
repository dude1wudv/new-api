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
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { CopyButton } from '@/components/copy-button'
import { useStatus } from '@/hooks/use-status'
import { cn } from '@/lib/utils'

type AccentTone = 'emerald' | 'amber' | 'blue' | 'violet'

interface LabDemoConfig {
  id: string
  labelKey: string
  scenarioKey: string
  method: 'POST'
  endpoint: string
  model: string
  headers: string[]
  promptKey: string
  replyKey: string
  statusBadgeKey: string
  tokens: number
  latency: number
  accent: AccentTone
}

const ACCENT_CLASSES: Record<
  AccentTone,
  {
    activeText: string
    activeBorder: string
    badge: string
  }
> = {
  blue: {
    activeText: 'text-blue-600 dark:text-blue-400',
    activeBorder: 'border-blue-500 dark:border-blue-400',
    badge:
      'bg-blue-500/10 text-blue-600 dark:bg-blue-400/15 dark:text-blue-300',
  },
  amber: {
    activeText: 'text-amber-600 dark:text-amber-400',
    activeBorder: 'border-amber-500 dark:border-amber-400',
    badge:
      'bg-amber-500/10 text-amber-700 dark:bg-amber-400/15 dark:text-amber-300',
  },
  emerald: {
    activeText: 'text-emerald-600 dark:text-emerald-400',
    activeBorder: 'border-emerald-500 dark:border-emerald-400',
    badge:
      'bg-emerald-500/10 text-emerald-700 dark:bg-emerald-400/15 dark:text-emerald-300',
  },
  violet: {
    activeText: 'text-violet-600 dark:text-violet-400',
    activeBorder: 'border-violet-500 dark:border-violet-400',
    badge:
      'bg-violet-500/10 text-violet-700 dark:bg-violet-400/15 dark:text-violet-300',
  },
}

const LAB_DEMOS: LabDemoConfig[] = [
  {
    id: 'chat-see',
    labelKey: 'home.terminal.tab.chat',
    scenarioKey: 'home.terminal.scenario.chat',
    method: 'POST',
    endpoint: '/v1/chat/completions',
    model: 'gpt-5.4',
    headers: ['Authorization: Bearer sk-lilab-••••'],
    promptKey: 'home.terminal.prompt.chat',
    replyKey: 'home.terminal.reply.chat',
    statusBadgeKey: 'home.terminal.badge.chat',
    tokens: 318,
    latency: 142,
    accent: 'blue',
  },
  {
    id: 'claude-rtl',
    labelKey: 'home.terminal.tab.claude',
    scenarioKey: 'home.terminal.scenario.claude',
    method: 'POST',
    endpoint: '/v1/messages',
    model: 'claude-sonnet-4-6',
    headers: ['x-api-key: sk-lilab-••••', 'anthropic-version: 2023-06-01'],
    promptKey: 'home.terminal.prompt.claude',
    replyKey: 'home.terminal.reply.claude',
    statusBadgeKey: 'home.terminal.badge.claude',
    tokens: 462,
    latency: 164,
    accent: 'amber',
  },
  {
    id: 'responses-tcad',
    labelKey: 'home.terminal.tab.responses',
    scenarioKey: 'home.terminal.scenario.responses',
    method: 'POST',
    endpoint: '/v1/responses',
    model: 'o3-pro',
    headers: ['Authorization: Bearer sk-lilab-••••'],
    promptKey: 'home.terminal.prompt.responses',
    replyKey: 'home.terminal.reply.responses',
    statusBadgeKey: 'home.terminal.badge.responses',
    tokens: 289,
    latency: 188,
    accent: 'emerald',
  },
  {
    id: 'gemini-paper',
    labelKey: 'home.terminal.tab.gemini',
    scenarioKey: 'home.terminal.scenario.gemini',
    method: 'POST',
    endpoint: '/v1beta/models/{model}:generateContent',
    model: 'gemini-2.5-pro',
    headers: ['x-goog-api-key: sk-lilab-••••'],
    promptKey: 'home.terminal.prompt.gemini',
    replyKey: 'home.terminal.reply.gemini',
    statusBadgeKey: 'home.terminal.badge.gemini',
    tokens: 215,
    latency: 109,
    accent: 'violet',
  },
]

const CYCLE_INTERVAL = 5200
const TRANSITION_MS = 200

interface HeroTerminalDemoProps {
  className?: string
}

export function HeroTerminalDemo(props: HeroTerminalDemoProps) {
  const { t } = useTranslation()
  const { status } = useStatus()
  const [activeIndex, setActiveIndex] = useState(0)
  const [transitioning, setTransitioning] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined)
  const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    if (mq.matches) return

    intervalRef.current = setInterval(() => {
      setTransitioning(true)
      timeoutRef.current = setTimeout(() => {
        setActiveIndex((prev) => (prev + 1) % LAB_DEMOS.length)
        setTransitioning(false)
      }, TRANSITION_MS)
    }, CYCLE_INTERVAL)

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current)
      if (timeoutRef.current) clearTimeout(timeoutRef.current)
    }
  }, [])

  const handleSelect = (index: number) => {
    if (index === activeIndex) return
    if (intervalRef.current) clearInterval(intervalRef.current)
    if (timeoutRef.current) clearTimeout(timeoutRef.current)
    setTransitioning(true)
    timeoutRef.current = setTimeout(() => {
      setActiveIndex(index)
      setTransitioning(false)
    }, TRANSITION_MS)
  }

  const demo = LAB_DEMOS[activeIndex]
  const accent = ACCENT_CLASSES[demo.accent]
  const rawOrigin =
    (status?.server_address as string | undefined)?.trim() ||
    (typeof window !== 'undefined' ? window.location.origin : '')
  const baseOrigin = rawOrigin.replace(/\/+$/, '')
  const fullEndpoint = `${baseOrigin}${demo.endpoint}`

  return (
    <div className={cn('mx-auto w-full max-w-2xl', props.className)}>
      <div
        className={cn(
          'overflow-hidden rounded-2xl border backdrop-blur-sm',
          'border-border/70 bg-card/95 shadow-[0_24px_60px_-28px_rgba(15,23,42,0.22)]',
          'dark:border-white/[0.08] dark:bg-[#0b101b]/95 dark:shadow-[0_24px_70px_-25px_rgba(0,0,0,0.75)]'
        )}
      >
        {/* Probe station header bar */}
        <div className='border-border/50 bg-muted/40 flex items-center justify-between border-b px-4 py-2 dark:border-white/[0.06] dark:bg-white/[0.025]'>
          <div className='flex items-center gap-2'>
            <span className='size-2 rounded-full bg-amber-400/90' />
            <span className='size-2 rounded-full bg-blue-500/80' />
            <span className='size-2 rounded-full bg-emerald-500/90' />
            <span className='text-muted-foreground ml-1.5 font-mono text-[10px] tracking-wider uppercase'>
              {t('home.terminal.title')}
            </span>
          </div>
          <div className='flex items-center gap-2 font-mono text-[10px]'>
            <span className='rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-600 dark:text-emerald-400'>
              SEU: 0 FLIPS
            </span>
            <span className='hidden rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-amber-700 sm:inline dark:text-amber-300'>
              TMR LOCKED
            </span>
          </div>
        </div>

        {/* Protocol tabs */}
        <div
          role='tablist'
          aria-label={t('home.terminal.tablistLabel')}
          className={cn(
            'flex items-center gap-1 overflow-x-auto border-b px-2 sm:gap-1.5 sm:px-3',
            'border-border/50 dark:border-white/[0.06]'
          )}
        >
          {LAB_DEMOS.map((item, index) => {
            const tone = ACCENT_CLASSES[item.accent]
            const isActive = index === activeIndex
            return (
              <button
                key={item.id}
                type='button'
                role='tab'
                aria-selected={isActive}
                onClick={() => handleSelect(index)}
                className={cn(
                  'relative -mb-px flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2.5 text-[11px] font-medium tracking-wide transition-colors sm:px-3 sm:text-xs',
                  isActive
                    ? `${tone.activeBorder} ${tone.activeText}`
                    : 'text-foreground/45 hover:text-foreground/80 border-transparent'
                )}
              >
                {t(item.labelKey)}
              </button>
            )
          })}
          <div className='ml-auto hidden items-center gap-1.5 pr-2 sm:flex'>
            <span className='inline-block size-1.5 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.55)]' />
            <span className='text-foreground/45 font-mono text-[10px] tracking-wider uppercase'>
              200 OK
            </span>
          </div>
        </div>

        {/* Endpoint + Copy */}
        <div
          className={cn(
            'flex items-center gap-2.5 border-b px-4 py-2.5 sm:px-5',
            'border-border/40 dark:border-white/[0.05]'
          )}
        >
          <span
            className={cn(
              'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider',
              accent.badge
            )}
          >
            {demo.method}
          </span>
          <code
            className={cn(
              'text-foreground/80 min-w-0 flex-1 truncate font-mono text-xs transition-opacity duration-200',
              transitioning ? 'opacity-0' : 'opacity-100'
            )}
          >
            {fullEndpoint}
          </code>
          <CopyButton
            value={fullEndpoint}
            size='icon'
            variant='ghost'
            className='text-muted-foreground hover:text-foreground size-7'
            aria-label={t('Copy endpoint URL')}
          />
        </div>

        {/* Request / Response payload */}
        <div className='grid min-h-[340px] grid-rows-[1fr_1fr] font-mono text-xs leading-relaxed'>
          {/* Request */}
          <div className='relative px-4 py-4 sm:px-5'>
            <div className='mb-2 flex items-center justify-between gap-2'>
              <span className='text-muted-foreground/70 text-[10px] tracking-widest uppercase'>
                {t('Request')} · {t(demo.scenarioKey)}
              </span>
              <span className='bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px]'>
                {demo.model}
              </span>
            </div>
            <div
              className={cn(
                'space-y-1.5 transition-opacity duration-200',
                transitioning ? 'opacity-0' : 'opacity-100'
              )}
            >
              {demo.headers.map((header) => (
                <div
                  key={header}
                  className='text-muted-foreground/80 truncate text-[11px]'
                >
                  <span className='text-primary/80'>-H</span> &quot;{header}
                  &quot;
                </div>
              ))}
              <div className='border-border/60 bg-muted/35 text-foreground/90 mt-2 rounded-lg border px-3 py-2.5 font-sans text-xs leading-relaxed dark:border-white/[0.07] dark:bg-white/[0.03]'>
                <span className='text-primary mr-1.5 font-mono text-[11px] font-semibold'>
                  &gt;
                </span>
                {t(demo.promptKey)}
              </div>
            </div>
          </div>

          {/* Response */}
          <div
            className={cn(
              'relative border-t px-4 py-4 sm:px-5',
              'border-border/40 bg-muted/20 dark:border-white/[0.05] dark:bg-white/[0.02]'
            )}
          >
            <div className='mb-2 flex items-center justify-between gap-2'>
              <span className='text-muted-foreground/70 text-[10px] tracking-widest uppercase'>
                {t('Response')}
              </span>
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 text-[10px] font-medium',
                  accent.badge
                )}
              >
                {t(demo.statusBadgeKey)}
              </span>
            </div>
            <div
              className={cn(
                'space-y-2 transition-opacity duration-200',
                transitioning ? 'opacity-0' : 'opacity-100'
              )}
            >
              <p className='text-foreground/90 font-sans text-xs leading-relaxed'>
                {t(demo.replyKey)}
              </p>
              <div className='text-muted-foreground/70 flex flex-wrap items-center gap-2 pt-1 text-[11px]'>
                <span>
                  &quot;ecc_status&quot;:{' '}
                  <span className='text-emerald-600 dark:text-emerald-400'>
                    &quot;PASS&quot;
                  </span>
                </span>
                <span>·</span>
                <span>
                  &quot;usage&quot;:{' '}
                  <span className='text-amber-600 dark:text-amber-400'>
                    {demo.tokens} tokens
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Footer metrics */}
        <div
          className={cn(
            'flex items-center justify-between border-t px-4 py-2.5 sm:px-5',
            'border-border/40 bg-muted/35 dark:border-white/[0.06] dark:bg-white/[0.025]'
          )}
        >
          <div className='text-muted-foreground flex items-center gap-3 font-mono text-[10px] tabular-nums'>
            <span>{demo.latency} ms</span>
            <span className='bg-foreground/20 size-1 rounded-full' />
            <span>{demo.tokens} tokens</span>
            <span className='bg-foreground/20 size-1 rounded-full' />
            <span className='text-emerald-600 dark:text-emerald-400'>
              ECC 0-ERR
            </span>
          </div>
          <span className='text-muted-foreground/70 font-mono text-[10px] tracking-wider uppercase'>
            stream · sse
          </span>
        </div>
      </div>
    </div>
  )
}
