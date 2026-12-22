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
import { Cpu, Radiation, RotateCcw, ShieldCheck, Zap } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { AnimateInView } from '@/components/animate-in-view'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

const GOLDEN_WORD = [1, 0, 1, 1, 0, 1, 0, 1] as const
const ION_SPECIES = [
  { name: 'Kr-84', letValue: '37.4 MeV·cm²/mg' },
  { name: 'Xe-129', letValue: '62.8 MeV·cm²/mg' },
  { name: 'Ta-181', letValue: '75.2 MeV·cm²/mg' },
  { name: 'Bi-209', letValue: '99.8 MeV·cm²/mg' },
] as const

const RECOVERY_MS = 650

type SimPhase = 'idle' | 'upset' | 'healed'
type SimMode = 'seu' | 'mcu'

interface SeuSimulatorProps {
  className?: string
}

export function SeuSimulator(props: SeuSimulatorProps) {
  const { t } = useTranslation()
  const [bits, setBits] = useState<number[]>([...GOLDEN_WORD])
  const [flippedIndices, setFlippedIndices] = useState<number[]>([])
  const [phase, setPhase] = useState<SimPhase>('idle')
  const [mode, setMode] = useState<SimMode>('seu')
  const [ionIndex, setIonIndex] = useState(0)
  const [hitCount, setHitCount] = useState(0)
  const [scrubbedCount, setScrubbedCount] = useState(0)
  const [lastStruckBits, setLastStruckBits] = useState<number[]>([])
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [])

  const triggerStrike = (explicitBit?: number) => {
    if (timerRef.current) clearTimeout(timerRef.current)

    const primaryBit =
      explicitBit !== undefined
        ? explicitBit
        : (hitCount * 3 + 2) % GOLDEN_WORD.length
    const targets =
      mode === 'mcu'
        ? [primaryBit, (primaryBit + 1) % GOLDEN_WORD.length]
        : [primaryBit]

    const nextBits = [...GOLDEN_WORD]
    for (const idx of targets) {
      nextBits[idx] = GOLDEN_WORD[idx] === 1 ? 0 : 1
    }

    setBits(nextBits)
    setFlippedIndices(targets)
    setLastStruckBits(targets)
    setIonIndex((prev) => (prev + 1) % ION_SPECIES.length)
    setHitCount((prev) => prev + 1)
    setPhase('upset')

    timerRef.current = setTimeout(() => {
      setBits([...GOLDEN_WORD])
      setFlippedIndices([])
      setScrubbedCount((prev) => prev + 1)
      setPhase('healed')
    }, RECOVERY_MS)
  }

  const handleReset = () => {
    if (timerRef.current) clearTimeout(timerRef.current)
    setBits([...GOLDEN_WORD])
    setFlippedIndices([])
    setLastStruckBits([])
    setHitCount(0)
    setScrubbedCount(0)
    setPhase('idle')
  }

  const currentIon = ION_SPECIES[ionIndex]
  const struckLabels = lastStruckBits.map((idx) => `D${7 - idx}`).join(' & ')

  let telemetryMessage = t('home.seu.statusIdle')
  if (phase === 'upset') {
    telemetryMessage = t('home.seu.statusUpset', {
      ion: currentIon.name,
      letValue: currentIon.letValue,
      bits: struckLabels,
    })
  } else if (phase === 'healed') {
    telemetryMessage = t('home.seu.statusHealed', {
      bits: struckLabels,
    })
  }

  const statusToneClass: Record<SimPhase, string> = {
    idle: 'border-border/50 bg-background/70 text-muted-foreground',
    upset: 'border-red-500/35 bg-red-500/8 text-red-700 dark:text-red-300',
    healed:
      'border-emerald-500/35 bg-emerald-500/8 text-emerald-700 dark:text-emerald-300',
  }

  return (
    <section
      className={cn(
        'border-border/40 relative z-10 border-t px-6 py-20 md:py-24',
        props.className
      )}
    >
      <div className='mx-auto max-w-6xl'>
        <AnimateInView>
          <div className='border-border/60 bg-card/85 relative overflow-hidden rounded-3xl border p-6 shadow-sm backdrop-blur-sm md:p-10'>
            {/* Subtle beam glow */}
            <div
              aria-hidden='true'
              className='pointer-events-none absolute -top-24 -right-24 size-72 rounded-full opacity-20 blur-3xl dark:opacity-15'
              style={{
                background:
                  phase === 'upset'
                    ? 'oklch(0.62 0.24 25)'
                    : 'oklch(0.75 0.16 78)',
              }}
            />

            <div className='relative grid items-center gap-8 lg:grid-cols-12'>
              {/* Left explanation & controls */}
              <div className='space-y-4 lg:col-span-5'>
                <div className='inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-300'>
                  <Radiation className='size-3.5' />
                  <span>{t('home.seu.badge')}</span>
                </div>
                <h2 className='text-2xl font-bold tracking-tight md:text-3xl'>
                  {t('home.seu.title')}
                </h2>
                <p className='text-muted-foreground text-sm leading-relaxed'>
                  {t('home.seu.description')}
                </p>

                {/* Mode switcher + action buttons */}
                <div className='flex flex-wrap items-center gap-2 pt-1'>
                  <Button
                    type='button'
                    onClick={() => triggerStrike()}
                    className='gap-1.5 rounded-lg'
                  >
                    <Zap className='size-4' />
                    {t('home.seu.fireButton')}
                  </Button>
                  <Button
                    type='button'
                    variant={mode === 'seu' ? 'secondary' : 'outline'}
                    size='sm'
                    onClick={() => setMode('seu')}
                    className='h-9 rounded-lg font-mono text-xs'
                  >
                    1-bit SEU
                  </Button>
                  <Button
                    type='button'
                    variant={mode === 'mcu' ? 'secondary' : 'outline'}
                    size='sm'
                    onClick={() => setMode('mcu')}
                    className='h-9 rounded-lg font-mono text-xs'
                  >
                    2-bit MCU
                  </Button>
                  {hitCount > 0 && (
                    <Button
                      type='button'
                      variant='ghost'
                      size='icon'
                      onClick={handleReset}
                      aria-label={t('Reset')}
                      className='size-9'
                    >
                      <RotateCcw className='size-4' />
                    </Button>
                  )}
                </div>
              </div>

              {/* Right interactive 8-bit SRAM cell bank + TMR voter readout */}
              <div className='space-y-4 lg:col-span-7'>
                <div className='border-border/60 bg-muted/30 rounded-2xl border p-4 sm:p-5'>
                  <div className='mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]'>
                    <span className='text-muted-foreground flex items-center gap-1.5'>
                      <Cpu className='text-primary size-3.5' />
                      SRAM_VAULT_REG[7:0]
                    </span>
                    <span className='text-muted-foreground tabular-nums'>
                      {t('home.seu.counters', {
                        hits: hitCount,
                        healed: scrubbedCount,
                      })}
                    </span>
                  </div>

                  {/* 8 interactive SRAM bit cells */}
                  <div className='grid grid-cols-4 gap-2.5 sm:grid-cols-8'>
                    {bits.map((bit, index) => {
                      const isFlipped = flippedIndices.includes(index)
                      const isHealedTarget =
                        phase === 'healed' && lastStruckBits.includes(index)
                      const bitName = `D${7 - index}`
                      let cellTone =
                        'border-border/70 bg-background/90 text-foreground hover:border-primary/50 hover:bg-primary/5'
                      if (isFlipped) {
                        cellTone =
                          'scale-105 border-red-500/70 bg-red-500/15 text-red-600 shadow-[0_0_20px_rgba(239,68,68,0.28)] dark:text-red-400'
                      } else if (isHealedTarget) {
                        cellTone =
                          'border-emerald-500/60 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      }
                      return (
                        <button
                          key={bitName}
                          type='button'
                          onClick={() => triggerStrike(index)}
                          aria-label={t('home.seu.bitAria', {
                            bit: bitName,
                            value: bit,
                          })}
                          className={cn(
                            'group flex flex-col items-center justify-center rounded-xl border px-2 py-3 font-mono transition-all duration-200',
                            cellTone
                          )}
                        >
                          <span className='text-muted-foreground/75 text-[10px]'>
                            {bitName}
                          </span>
                          <span className='mt-0.5 text-lg font-bold tabular-nums'>
                            {bit}
                          </span>
                        </button>
                      )
                    })}
                  </div>

                  {/* TMR Voter telemetry strip */}
                  <div
                    role='status'
                    aria-live='polite'
                    className={cn(
                      'mt-4 flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs leading-relaxed transition-colors',
                      statusToneClass[phase]
                    )}
                  >
                    <ShieldCheck className='mt-0.5 size-4 shrink-0' />
                    <span>{telemetryMessage}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </AnimateInView>
      </div>
    </section>
  )
}
