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
import type {
  BillingUsageExample,
  BillingUsageFieldSchema,
  BillingUsageSchema,
} from '../types'
import {
  parseTaskTiersFromExpr,
  splitBillingExprAndRequestRules,
} from './billing-expr'
import { readTaskTierChain } from './billing-expression/display'
import { compileBillingExpression } from './billing-expression/parser'
import { evaluateBillingExpression } from './billing-expression/runtime'

export const TASK_TOKEN_PRICE_SCALE = 1_000_000

export type TaskVisualCondition = {
  field: string
  value: string
}

export type TaskVisualTier = {
  label: string
  conditions: TaskVisualCondition[]
  constant: number
  unitPrices: Record<string, number>
}

export type TaskVisualConfig = {
  tiers: TaskVisualTier[]
}

export type TaskMatrixRow = {
  combination: Record<string, string>
  constant: number
  unitPrices: Record<string, number>
}

export type TaskMatrixConfig = {
  fixedTier?: TaskVisualTier
  rows: TaskMatrixRow[]
}

export type TaskUsageSample = Record<string, number | string | boolean>
export type TaskUsageExample = Pick<BillingUsageExample, 'label'> & {
  facts: TaskUsageSample
}

export type TaskPreviewResult = {
  tier: TaskVisualTier
  total: number
  parts: {
    kind: 'constant' | 'usage'
    field?: string
    amount: number
    quantity?: number
    unitPrice?: number
  }[]
}

export function getTaskNumberFields(
  schema: BillingUsageSchema | null | undefined
): [string, BillingUsageFieldSchema][] {
  if (!schema) return []
  return Object.entries(schema)
    .filter((entry) => entry[1].type === 'number' && Boolean(entry[1].unit))
    .sort(([left], [right]) => left.localeCompare(right))
}

export function getTaskEnumFields(
  schema: BillingUsageSchema | null | undefined
): [string, BillingUsageFieldSchema][] {
  if (!schema) return []
  return Object.entries(schema)
    .filter((entry) => Boolean(entry[1].enum?.length))
    .sort(([left], [right]) => left.localeCompare(right))
}

export function getTaskEnumCombinations(
  schema: BillingUsageSchema | null | undefined
): Record<string, string>[] {
  let combinations: Record<string, string>[] = [{}]
  for (const [field, definition] of getTaskEnumFields(schema)) {
    const nextCombinations: Record<string, string>[] = []
    for (const combination of combinations) {
      for (const value of definition.enum ?? []) {
        nextCombinations.push({ ...combination, [field]: value })
      }
    }
    combinations = nextCombinations
  }
  return combinations
}

export function createDefaultTaskVisualConfig(
  schema: BillingUsageSchema
): TaskVisualConfig {
  return {
    tiers: [
      {
        label: 'base',
        conditions: [],
        constant: 0,
        unitPrices: Object.fromEntries(
          getTaskNumberFields(schema).map(([field]) => [field, 0])
        ),
      },
    ],
  }
}

export function createDefaultTaskMatrixConfig(
  schema: BillingUsageSchema
): TaskMatrixConfig {
  const unitPrices = Object.fromEntries(
    getTaskNumberFields(schema).map(([field]) => [field, 0])
  )
  return {
    rows: getTaskEnumCombinations(schema).map((combination) => ({
      combination,
      constant: 0,
      unitPrices: { ...unitPrices },
    })),
  }
}

export function taskMatrixRowLabel(
  combination: Record<string, string>
): string {
  const values = Object.entries(combination)
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([, value]) => value)
  return values.length > 0 ? values.join('·') : 'base'
}

export function taskMatrixToTiers(
  config: TaskMatrixConfig,
  schema: BillingUsageSchema
): TaskVisualTier[] {
  const usage = taskUsageTiers(config, schema)
  return config.fixedTier && usage.length ? [config.fixedTier, ...usage] : usage
}

function taskUsageTiers(
  config: TaskMatrixConfig,
  schema: BillingUsageSchema
): TaskVisualTier[] {
  const numberFields = getTaskNumberFields(schema)
  const firstRow = config.rows[0]
  if (numberFields.length === 0 || !firstRow) return []

  const isUniform = config.rows.every(
    (row) =>
      row.constant === firstRow.constant &&
      numberFields.every(
        ([field]) => row.unitPrices[field] === firstRow.unitPrices[field]
      )
  )
  if (isUniform) {
    return [
      {
        label: 'base',
        conditions: [],
        constant: firstRow.constant,
        unitPrices: Object.fromEntries(
          numberFields.map(([field]) => [
            field,
            firstRow.unitPrices[field] ?? 0,
          ])
        ),
      },
    ]
  }

  return config.rows.map((row, index) => ({
    label: taskMatrixRowLabel(row.combination),
    conditions:
      index === config.rows.length - 1
        ? []
        : Object.entries(row.combination)
            .sort(([left], [right]) => left.localeCompare(right))
            .map(([field, value]) => ({ field, value })),
    constant: row.constant,
    unitPrices: Object.fromEntries(
      numberFields.map(([field]) => [field, row.unitPrices[field] ?? 0])
    ),
  }))
}

/** A leading boolean flat fee bypasses the entire usage matrix, including
 * its bulk edits. Only accept a literal fee and a canonical usage chain. */
export function readTaskFixedPricing(
  expression: string,
  schema: BillingUsageSchema
) {
  if (!Object.values(schema).some((field) => field.type === 'boolean')) {
    return null
  }
  const { billingExpr } = splitBillingExprAndRequestRules(expression)
  const compiled = compileBillingExpression(billingExpr)
  if (compiled.status !== 'ready' || compiled.ast.kind !== 'conditional') {
    return null
  }
  const { condition, yes, no } = compiled.ast
  if (
    condition.kind !== 'binary' ||
    condition.operator !== '==' ||
    condition.left.kind !== 'call' ||
    condition.left.name !== 'u' ||
    condition.left.args.length !== 1 ||
    condition.right.kind !== 'literal' ||
    typeof condition.right.value !== 'boolean' ||
    yes.kind !== 'call' ||
    yes.name !== 'tier' ||
    yes.args.length !== 2
  ) {
    return null
  }
  const field = condition.left.args[0]
  const [label, fee] = yes.args
  if (
    field.kind !== 'literal' ||
    typeof field.value !== 'string' ||
    schema[field.value]?.type !== 'boolean' ||
    label.kind !== 'literal' ||
    typeof label.value !== 'string' ||
    fee.kind !== 'literal' ||
    typeof fee.value !== 'number' ||
    fee.value < 0 ||
    !Number.isFinite(fee.value)
  ) {
    return null
  }
  const tiers = readTaskTierChain(no, schema, false)
  if (!tiers?.length) return null
  const fixedTier: TaskVisualTier = {
    label: label.value,
    conditions: [{ field: field.value, value: String(condition.right.value) }],
    constant: fee.value,
    unitPrices: {},
  }
  return { fixedTier, tiers }
}

export function tryParseTaskMatrixConfig(
  expression: string | null | undefined,
  schema: BillingUsageSchema
): TaskMatrixConfig | null {
  if (!expression) return null
  const fixed = readTaskFixedPricing(expression, schema)
  const tiers = fixed?.tiers ?? parseTaskTiersFromExpr(expression, schema)
  if (tiers.length === 0) return null

  const numberFields = getTaskNumberFields(schema)
  const combinations = getTaskEnumCombinations(schema)
  const fallbackTier = tiers.at(-1)
  if (!fallbackTier || fallbackTier.conditions.length !== 0) return null

  for (const tier of tiers) {
    const fields = new Set(tier.conditions.map((condition) => condition.field))
    if (fields.size !== tier.conditions.length) return null
  }

  const rows = combinations.map((combination) => {
    // Conditions only constrain the fields they mention. Preserve the original
    // first-match order when several branches cover the same combination.
    const tier =
      tiers.find((candidate) =>
        candidate.conditions.every(
          (condition) => combination[condition.field] === condition.value
        )
      ) ?? fallbackTier
    return {
      combination,
      constant: tier.constant,
      unitPrices: Object.fromEntries(
        numberFields.map(([field]) => [field, tier.unitPrices[field] ?? 0])
      ),
    }
  })
  return fixed ? { rows, fixedTier: fixed.fixedTier } : { rows }
}

export function evaluateTaskVisualConfig(
  config: TaskVisualConfig,
  sample: TaskUsageSample,
  schema?: BillingUsageSchema
): TaskPreviewResult | null {
  const fallback = config.tiers.at(-1)
  if (!fallback) return null

  let matchedTier = fallback
  for (const tier of config.tiers.slice(0, -1)) {
    const matches = tier.conditions.every(({ field, value }) => {
      if (schema?.[field]?.type === 'boolean') {
        return sample[field] === (value === 'true')
      }
      return sample[field] === value
    })
    if (matches) {
      matchedTier = tier
      break
    }
  }

  const constant = Number(matchedTier.constant)
  if (!Number.isFinite(constant) || constant < 0) return null

  const parts: TaskPreviewResult['parts'] = []
  if (constant > 0) {
    parts.push({ kind: 'constant', amount: constant })
  }

  for (const [field, rawUnitPrice] of Object.entries(matchedTier.unitPrices)) {
    const unitPrice = Number(rawUnitPrice)
    if (!Number.isFinite(unitPrice) || unitPrice < 0) return null
    if (unitPrice === 0) continue

    const quantity = Number(sample[field])
    if (!Number.isFinite(quantity) || quantity < 0) return null
    const amount =
      schema?.[field]?.unit === 'token'
        ? (quantity * unitPrice) / TASK_TOKEN_PRICE_SCALE
        : quantity * unitPrice
    if (!Number.isFinite(amount)) return null
    parts.push({ kind: 'usage', field, amount, quantity, unitPrice })
  }

  // Keep visual row selection and itemization, but share expression arithmetic
  // and unit semantics with raw simulation. Zero-price fields remain optional.
  const terms = [String(constant)]
  const normalizedUsage = { ...sample }
  for (const part of parts) {
    if (part.kind !== 'usage' || !part.field) continue
    normalizedUsage[part.field] = part.quantity ?? 0
    const scale = schema?.[part.field]?.unit === 'token' ? ' / 1000000' : ''
    terms.push(`u(${JSON.stringify(part.field)}) * ${part.unitPrice}${scale}`)
  }
  const result = evaluateBillingExpression(
    `tier(${JSON.stringify(matchedTier.label)}, ${terms.join(' + ')})`,
    { usage: normalizedUsage }
  )
  if (result.status !== 'success') return null
  return { tier: matchedTier, total: result.cost, parts }
}

export function evaluateTaskUsageExamples(
  expression: string | null | undefined,
  schema: BillingUsageSchema | null | undefined,
  examples: TaskUsageExample[] | null | undefined
): { label: string; total: number }[] {
  if (!expression || !schema || !examples?.length) return []
  const { billingExpr } = splitBillingExprAndRequestRules(expression)
  const config = tryParseTaskVisualConfig(billingExpr, schema)
  if (!config) return []
  const rows: { label: string; total: number }[] = []
  for (const example of examples) {
    const result = evaluateTaskVisualConfig(config, example.facts, schema)
    if (!result) continue
    rows.push({ label: example.label, total: result.total })
  }
  return rows
}

export function normalizeTaskVisualConfig(
  config: TaskVisualConfig | null | undefined,
  schema: BillingUsageSchema
): TaskVisualConfig {
  if (!config?.tiers?.length) return createDefaultTaskVisualConfig(schema)
  const numberFields = new Set(
    getTaskNumberFields(schema).map(([field]) => field)
  )
  const enumFields = new Map(
    getTaskEnumFields(schema).map(([field, definition]) => [
      field,
      definition.enum ?? [],
    ])
  )

  return {
    tiers: config.tiers.map((tier, index) => {
      const unitPrices = Object.fromEntries(
        [...numberFields].map((field) => {
          const value = Number(tier.unitPrices?.[field])
          return [field, Number.isFinite(value) && value >= 0 ? value : 0]
        })
      )
      const constant = Number(tier.constant)
      return {
        label: tier.label || (index === 0 ? 'base' : `tier_${index + 1}`),
        conditions: (tier.conditions ?? []).filter(({ field, value }) =>
          schema[field]?.type === 'boolean'
            ? value === 'true' || value === 'false'
            : enumFields.get(field)?.includes(value)
        ),
        constant: Number.isFinite(constant) && constant >= 0 ? constant : 0,
        unitPrices:
          Object.keys(tier.unitPrices).length === 0 &&
          tier.conditions.some(({ field }) => schema[field]?.type === 'boolean')
            ? {}
            : unitPrices,
      }
    }),
  }
}

function generateTaskTierBody(
  tier: TaskVisualTier,
  numberFields: [string, BillingUsageFieldSchema][]
): string {
  if (Object.keys(tier.unitPrices).length === 0) return String(tier.constant)
  const parts: string[] = []
  if (tier.constant > 0) parts.push(String(tier.constant))
  for (const [field, definition] of numberFields) {
    const price = tier.unitPrices[field] ?? 0
    if (definition.unit === 'token') {
      parts.push(
        `u(${JSON.stringify(field)}) * ${price} / ${TASK_TOKEN_PRICE_SCALE}`
      )
      continue
    }
    parts.push(`u(${JSON.stringify(field)}) * ${price}`)
  }
  return parts.join(' + ')
}

function generateTaskTierCall(
  tier: TaskVisualTier,
  numberFields: [string, BillingUsageFieldSchema][]
): string {
  return `tier(${JSON.stringify(tier.label)}, ${generateTaskTierBody(tier, numberFields)})`
}

function generateTaskCondition(
  conditions: TaskVisualCondition[],
  schema: BillingUsageSchema
): string {
  return conditions
    .map(({ field, value }) => {
      const literal =
        schema[field]?.type === 'boolean' ? value === 'true' : value
      return `u(${JSON.stringify(field)}) == ${JSON.stringify(literal)}`
    })
    .join(' && ')
}

export function generateTaskExprFromConfig(
  config: TaskVisualConfig | null | undefined,
  schema: BillingUsageSchema
): string {
  const numberFields = getTaskNumberFields(schema)
  if (numberFields.length === 0) return ''
  const normalized = normalizeTaskVisualConfig(config, schema)
  if (normalized.tiers.length === 1) {
    return generateTaskTierCall(normalized.tiers[0], numberFields)
  }

  const parts: string[] = []
  for (let index = 0; index < normalized.tiers.length; index += 1) {
    const tier = normalized.tiers[index]
    const call = generateTaskTierCall(tier, numberFields)
    if (index === normalized.tiers.length - 1) {
      parts.push(call)
      continue
    }
    const condition = generateTaskCondition(tier.conditions, schema)
    if (!condition) return ''
    parts.push(`${condition} ? ${call}`)
  }
  return parts.join(' : ')
}

export function tryParseTaskVisualConfig(
  expression: string | null | undefined,
  schema: BillingUsageSchema
): TaskVisualConfig | null {
  if (!expression) return null
  const fixed = readTaskFixedPricing(expression, schema)
  const tiers = fixed
    ? [fixed.fixedTier, ...fixed.tiers]
    : parseTaskTiersFromExpr(expression, schema)
  if (tiers.length === 0) return null
  return normalizeTaskVisualConfig(
    {
      tiers: tiers.map((tier) => ({
        label: tier.label,
        conditions: tier.conditions,
        constant: tier.constant,
        unitPrices: tier.unitPrices,
      })),
    },
    schema
  )
}
