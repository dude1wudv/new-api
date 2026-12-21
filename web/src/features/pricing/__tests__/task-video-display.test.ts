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
import { expect, it } from 'vitest'

import {
  evaluateTaskUsageExamples,
  tryParseTaskMatrixConfig,
} from '../lib/task-expr'
import { getTaskPricingDisplayTiers } from '../lib/task-matrix-display'
import { videoCases } from './task-video-fixtures'

it.each(videoCases)(
  'uses the boolean fact and duration in $model price examples',
  ({ expression, schema, prices }) => {
    const resolution = schema.resolution.enum.at(-1) ?? '480p'
    const facts = { resolution, seconds: 15, input_images: 1 }
    expect(
      evaluateTaskUsageExamples(expression, schema, [
        { label: 'normal', facts: { ...facts, moderated: false } },
        { label: 'blocked', facts: { ...facts, moderated: true } },
      ])
    ).toEqual([
      { label: 'normal', total: prices.includes(1.25) ? 18.75 : 15 },
      { label: 'blocked', total: 1 },
    ])
  }
)

it.each(['-1', 'u("seconds") * 1', '1 + u("seconds") * 1'])(
  'keeps a non-flat or invalid boolean price %s in expression mode',
  (fee) => {
    const { schema, expression } = videoCases[0]
    expect(
      tryParseTaskMatrixConfig(
        expression.replace('"moderated", 1', `"moderated", ${fee}`),
        schema
      )
    ).toBeNull()
  }
)

it.each(videoCases)(
  'lists one fixed fee and each unblocked resolution for $model',
  ({ expression, schema, prices }) => {
    const tiers = getTaskPricingDisplayTiers(expression, schema)
    expect(tiers.filter((tier) => tier.label === 'moderated')).toEqual([
      {
        label: 'moderated',
        conditions: [{ field: 'moderated', value: 'true' }],
        constant: 1,
        unitPrices: {},
      },
    ])
    expect(
      tryParseTaskMatrixConfig(expression, schema)?.fixedTier
    ).toMatchObject({ constant: 1, unitPrices: {} })
    for (const [index, resolution] of schema.resolution.enum.entries()) {
      expect(
        tiers.find((tier) =>
          tier.conditions.some((condition) => condition.value === resolution)
        )
      ).toMatchObject({
        conditions: [
          { field: 'moderated', value: 'false' },
          { field: 'resolution', value: resolution },
        ],
        constant: 0,
        unitPrices: { seconds: prices[index] },
      })
    }
    expect(tiers).toHaveLength(schema.resolution.enum.length + 1)
  }
)
