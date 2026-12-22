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
import type { SVGProps } from 'react'

import { cn } from '@/lib/utils'

export function Logo({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      id='lab-vault-logo'
      viewBox='0 0 64 64'
      xmlns='http://www.w3.org/2000/svg'
      height='24'
      width='24'
      fill='none'
      className={cn('size-6', className)}
      {...props}
    >
      <title>Li Lab Token Vault</title>
      <g stroke='currentColor' strokeWidth='3.2' strokeLinecap='round'>
        <line x1='22' y1='4' x2='22' y2='10' />
        <line x1='32' y1='4' x2='32' y2='10' />
        <line x1='42' y1='4' x2='42' y2='10' />
        <line x1='22' y1='54' x2='22' y2='60' />
        <line x1='32' y1='54' x2='32' y2='60' />
        <line x1='42' y1='54' x2='42' y2='60' />
        <line x1='4' y1='22' x2='10' y2='22' />
        <line x1='4' y1='32' x2='10' y2='32' />
        <line x1='4' y1='42' x2='10' y2='42' />
        <line x1='54' y1='22' x2='60' y2='22' />
        <line x1='54' y1='32' x2='60' y2='32' />
        <line x1='54' y1='42' x2='60' y2='42' />
      </g>
      <rect
        x='10'
        y='10'
        width='44'
        height='44'
        rx='11'
        stroke='currentColor'
        strokeWidth='3'
      />
      <path
        d='M32 17L44 24V38L32 45L20 38V24L32 17Z'
        stroke='currentColor'
        strokeWidth='2.6'
        strokeLinejoin='round'
      />
      <path
        d='M29.5 26.5V34.8H35.5'
        stroke='currentColor'
        strokeWidth='2.8'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  )
}
