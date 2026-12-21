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
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'

import { videoCases } from '@/features/pricing/__tests__/task-video-fixtures'
import { evaluateBillingExpression } from '@/features/pricing/lib/billing-expression/runtime'
import { tryParseTaskMatrixConfig } from '@/features/pricing/lib/task-expr'

import { TaskUsagePricingEditor } from '../task-usage-pricing-editor'

it.each(videoCases)(
  'opens $model visually and edits the fixed and per-second fees independently',
  async ({ expression, schema, prices }) => {
    const user = userEvent.setup()
    const change = vi.fn<(value: string) => void>()
    render(
      <TaskUsagePricingEditor
        billingExpr={expression}
        requestRuleExpr=''
        usageSchema={schema}
        onBillingExprChange={change}
        onRequestRuleExprChange={vi.fn()}
      />
    )
    expect(
      screen.getByRole('combobox', { name: 'Editor mode' })
    ).toHaveTextContent('Visual editor')
    expect(change).not.toHaveBeenCalled()
    const fee = screen.getByRole('textbox', {
      name: /Fixed fee per request.*Blocked by content moderation: Yes/,
    })
    expect(fee).toHaveValue('1')
    const rates = screen.getAllByRole('textbox', {
      name: /Video generation unit price: Output video resolution/,
    })
    expect(rates.map((rate) => (rate as HTMLInputElement).value)).toEqual(
      prices.map(String)
    )
    await user.clear(fee)
    await user.type(fee, '2')
    await user.clear(rates[0])
    await user.type(rates[0], '0.5')
    const saved = change.mock.lastCall?.[0] ?? ''
    expect(saved).toContain('u("moderated") == true ? tier("moderated", 2)')
    expect(
      tryParseTaskMatrixConfig(saved, schema)?.rows.map(
        (row) => row.unitPrices.seconds
      )
    ).toEqual([0.5, ...prices.slice(1)])
    for (const [index, resolution] of schema.resolution.enum.entries()) {
      const usage = {
        input_images: 1,
        input_video_seconds: 8,
        seconds: 8,
        resolution,
      }
      expect(
        evaluateBillingExpression(saved, {
          usage: { ...usage, moderated: true },
        })
      ).toMatchObject({ cost: 2 })
      expect(
        evaluateBillingExpression(saved, {
          usage: { ...usage, moderated: false },
        })
      ).toMatchObject({ cost: index === 0 ? 4 : 8 * prices[index] })
    }
  }
)

it('switches the calculator to the fixed fee regardless of duration', async () => {
  const { expression, schema } = videoCases[1]
  const user = userEvent.setup()
  render(
    <TaskUsagePricingEditor
      billingExpr={expression}
      requestRuleExpr=''
      usageSchema={schema}
      usageExamples={[
        {
          label: '1080p 15s',
          facts: {
            input_images: 0,
            moderated: false,
            resolution: '1080p',
            seconds: 15,
          },
        },
      ]}
      onBillingExprChange={vi.fn()}
      onRequestRuleExprChange={vi.fn()}
    />
  )
  expect(screen.getByText(/18\.75/)).toBeVisible()
  await user.click(
    screen.getByRole('combobox', {
      name: 'Usage · Blocked by content moderation',
    })
  )
  await user.click(screen.getByRole('option', { name: 'Yes' }))
  expect(screen.getByText('Fixed fee per request: $1 = $1')).toBeVisible()
})
