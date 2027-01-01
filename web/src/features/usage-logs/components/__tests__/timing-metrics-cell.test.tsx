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
import { render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'

import { TimingMetricsCell } from '../timing-metrics-cell'

it.each([
  [0, 'N/A'],
  [500, '0.5s'],
  [4000, '3.5s'],
  [10000, '5.8s'],
  [20000, '10.0s'],
] as const)('scales only the first token label for %i ms', (frt, label) => {
  render(
    <TimingMetricsCell
      isStream
      frtMs={frt}
      useTimeSec={26}
      completionTokens={100}
    />
  )
  expect(screen.getByText(label)).toBeVisible()
  expect(screen.getByText('26.0s')).toBeVisible()
})
