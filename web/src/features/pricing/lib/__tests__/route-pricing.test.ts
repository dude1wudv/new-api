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
import { expect, test } from 'vitest'

import type { PricingModel } from '../../types'
import {
  splitBillingExprAndRequestRules,
  parseTiersFromExpr,
  tryParseRequestRuleExpr,
  splitGroupPricing,
} from '../billing-expr'
import { evaluateBillingExpression } from '../billing-expression/runtime'
import {
  parseVisualBillingDocument,
  serializeVisualBillingDocument,
} from '../billing-expression/visual'
import { getDynamicPricingSummary } from '../dynamic-price'

const base =
  'len <= 272000 ? tier("standard", p * 8 + c * 40) : tier("long", p * 16 + c * 80)'
const expression = `(${
  base
}) * (param("service_tier") == "priority" ? 2.5 : 1) * (param("service_tier") == "fast" ? 2.5 : 1) * (param("service_tier") == "flex" ? 0.5 : 1)`
const grouped = `billing_group == "special" ? (tier("local", p * 10)) : (${expression})`
const images =
  '(image_tier == "1K" ? tier("1K", fixed(0.05)) : image_tier == "4K" ? tier("4K", fixed(0.1)) : image_tier == "8K" ? tier("8K", fixed(0.2)) : tier("2K", fixed(0.07))) * image_count'

test('a route override keeps the other groups’ tiers and request multipliers editable', () => {
  const branches = splitGroupPricing(grouped)
  expect(branches?.group).toBe('special')
  expect(branches?.override).toBe('tier("local", p * 10)')
  const split = splitBillingExprAndRequestRules(branches?.fallback || '')
  expect(parseTiersFromExpr(split.billingExpr)).toHaveLength(2)
  expect(parseVisualBillingDocument(split.billingExpr)).not.toBeNull()
  expect(tryParseRequestRuleExpr(split.requestRuleExpr)).toHaveLength(3)
  expect(splitGroupPricing(expression)).toBeNull()
})
test('the selected group is independent of client fields and long context multiplies once', () => {
  const request = { body: { billing_group: 'special', service_tier: ' Fast ' } }
  const tokens = { p: 100, c: 1, len: 272001 }
  expect(
    evaluateBillingExpression(grouped, {
      tokens,
      request,
      billingGroup: 'regular',
    })
  ).toMatchObject({ status: 'success', cost: 4200 })
  expect(
    evaluateBillingExpression(grouped, {
      tokens,
      request,
      billingGroup: 'special',
    })
  ).toMatchObject({ status: 'success', cost: 1000 })
})
test('the marketplace summary follows the selected group price expression', () => {
  const model = {
    id: 1,
    model_name: 'grouped-gpt',
    quota_type: 0,
    model_ratio: 1,
    completion_ratio: 1,
    billing_mode: 'tiered_expr',
    billing_expr: grouped,
    enable_groups: ['regular', 'special'],
    group_ratio: { regular: 1, special: 0.5 },
  } as PricingModel
  expect(getDynamicPricingSummary(model, { tokenUnit: 'M' })?.tier?.label).toBe(
    'local'
  )
  expect(
    getDynamicPricingSummary(model, {
      tokenUnit: 'M',
      selectedGroup: 'regular',
    })?.tier?.label
  ).toBe('standard')
})
test('the image editor changes one price and preserves quantity and all size branches', () => {
  const doc = parseVisualBillingDocument(images)
  if (doc?.root.kind !== 'branch' || doc.root.yes.kind !== 'tier') {
    throw new Error('image tiers unavailable')
  }
  expect(serializeVisualBillingDocument(doc)).toMatchObject({
    ok: true,
    source: images,
  })
  doc.root.yes.fixedPrice = '0.06'
  expect(serializeVisualBillingDocument(doc)).toMatchObject({
    ok: true,
    source: images.replace('0.05', '0.06'),
  })
  expect(
    parseTiersFromExpr(images).map((t) => [t.fixedPrice, t.imageCount])
  ).toEqual([
    [0.05, true],
    [0.07, true],
    [0.1, true],
    [0.2, true],
  ])
})
test.each([
  ['1024x1024', 0.1],
  ['1536x1024', 0.14],
  ['3840×2160', 0.2],
  ['8k', 0.4],
  ['auto', 0.14],
] as const)(
  'the estimator bills two %s images by the longest edge',
  (size, cost) => {
    expect(
      evaluateBillingExpression(images, {
        imageCount: 2,
        request: { body: { size } },
      })
    ).toMatchObject({ status: 'success', cost: cost * 1_000_000 })
  }
)
