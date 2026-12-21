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
import type { BillingUsageFieldSchema, BillingUsageSchema } from '../types'

const description = { en: 'Output video resolution', zh: '输出视频分辨率' }
const shared: BillingUsageSchema = {
  input_images: {
    type: 'number',
    unit: 'count',
    unitLabel: { en: 'image', zh: '张', 'zh-TW': '張' },
    description: { en: 'Input image unit price', zh: '输入图片单价' },
  },
  moderated: {
    type: 'boolean',
    description: { en: 'Blocked by content moderation', zh: '被内容审核拦截' },
  },
  seconds: {
    type: 'number',
    unit: 'second',
    description: { en: 'Video generation unit price', zh: '视频生成单价' },
  },
}
export const videoCases: {
  model: string
  expression: string
  schema: BillingUsageSchema & {
    resolution: BillingUsageFieldSchema & { enum: string[] }
  }
  prices: number[]
}[] = [
  {
    model: 'grok-imagine-video',
    expression:
      'u("moderated") == true ? tier("moderated", 1) : tier("standard", u("seconds") * 1)',
    schema: {
      ...shared,
      input_video_seconds: {
        type: 'number',
        unit: 'second',
        description: { en: 'Input video unit price', zh: '输入视频单价' },
      },
      resolution: { description, enum: ['480p', '720p'] },
    },
    prices: [1, 1],
  },
  {
    model: 'grok-imagine-video-1.5',
    expression:
      'u("moderated") == true ? tier("moderated", 1) : u("resolution") == "1080p" ? tier("1080p", u("seconds") * 1.25) : tier("standard", u("seconds") * 1)',
    schema: {
      ...shared,
      resolution: { description, enum: ['480p', '720p', '1080p'] },
    },
    prices: [1, 1, 1.25],
  },
]
