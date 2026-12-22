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
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { act, fireEvent, render, screen } from '@testing-library/react'
import i18next from 'i18next'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Footer } from '@/components/layout/components/footer'
import { About } from '@/features/about'
import { Hero } from '@/features/home/components/sections/hero'
import { SeuSimulator } from '@/features/home/components/sections/seu-simulator'
import enLocale from '@/i18n/locales/en.json'
import zhLocale from '@/i18n/locales/zh.json'

vi.mock('@lobehub/icons', () => ({
  CherryStudio: {
    Color: () => <span data-testid='cherry-studio-icon' />,
  },
}))

vi.mock('@tanstack/react-router', () => ({
  Link: (props: {
    to?: string
    className?: string
    children?: ReactNode
    'aria-label'?: string
  }) => (
    <a
      href={props.to ?? '/'}
      className={props.className}
      aria-label={props['aria-label']}
    >
      {props.children}
    </a>
  ),
}))

vi.mock('@/components/layout', () => ({
  PublicLayout: (props: { children: ReactNode }) => (
    <div data-testid='public-layout'>{props.children}</div>
  ),
}))

vi.mock('@/hooks/use-status', () => ({
  useStatus: () => ({
    status: {
      system_name: '李老师的 Token 金库',
      server_address: 'https://vault.xjtu.lab',
      docs_link: '',
      user_agreement_enabled: false,
      privacy_policy_enabled: false,
    },
  }),
}))

vi.mock('@/hooks/use-system-config', () => ({
  useSystemConfig: () => ({
    systemName: '李老师的 Token 金库',
    logo: '/logo.svg',
    footerHtml: '',
    demoSiteEnabled: false,
    loading: false,
    logoLoaded: true,
  }),
}))

vi.mock('@/features/about/api', () => ({
  getAboutContent: vi.fn().mockResolvedValue({
    success: true,
    data: '',
  }),
}))

function createWrapper() {
  const client = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  })
  return function Wrapper(props: { children: ReactNode }) {
    return (
      <QueryClientProvider client={client}>
        {props.children}
      </QueryClientProvider>
    )
  }
}

beforeEach(async () => {
  i18next.addResourceBundle('en', 'translation', enLocale.translation, true, true)
  i18next.addResourceBundle(
    'zhCN',
    'translation',
    zhLocale.translation,
    true,
    true
  )
  await i18next.changeLanguage('zhCN')
})

afterEach(async () => {
  vi.useRealTimers()
  await i18next.changeLanguage('en')
})

describe('Li Lab Token Vault branding and homepage interactions', () => {
  it('renders custom lab hero without upstream docs.newapi.pro fallback and supports protocol switching', async () => {
    render(<Hero isAuthenticated={false} />)

    expect(
      screen.getByRole('heading', { level: 1, name: /李老师的.*Token 金库/ })
    ).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /docs\.newapi\.pro/i })).toBeNull()
    const quickLink = screen.getByText('快速接入').closest('a')
    expect(quickLink).toHaveAttribute('href', '#quick-start')

    const claudeTab = screen.getByRole('tab', { name: /Claude · RTL 加固/ })
    vi.useFakeTimers()
    fireEvent.click(claudeTab)
    act(() => {
      vi.advanceTimersByTime(250)
    })
    expect(claudeTab).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByText(/TMR 三模冗余表决器/)).toBeInTheDocument()
  })

  it('triggers SRAM bit flip on heavy-ion strike and auto-heals via TMR scrubber', () => {
    vi.useFakeTimers()
    render(<SeuSimulator />)

    expect(screen.getByRole('status')).toHaveTextContent('0xB5')

    fireEvent.click(screen.getByRole('button', { name: '发射重离子' }))
    expect(screen.getByRole('status')).toHaveTextContent('正在启动 TMR')

    act(() => {
      vi.advanceTimersByTime(700)
    })

    expect(screen.getByRole('status')).toHaveTextContent('毫发无损')
    expect(screen.getByText(/累计轰击：1 次 · 成功自愈：1 次/)).toBeInTheDocument()
  })

  it('keeps lab footer clean of upstream New API attribution and links supervisor homepage', () => {
    const { container } = render(<Footer />)

    expect(container.textContent).not.toMatch(/New API|QuantumNous/i)
    const supervisorLink = screen.getByRole('link', {
      name: '李洋老师交大主页',
    })
    expect(supervisorLink).toHaveAttribute(
      'href',
      'https://gr.xjtu.edu.cn/yang.li/'
    )
  })

  it('shows lab showcase and consolidates AGPLv3 attribution at the bottom of the About page', async () => {
    render(<About />, { wrapper: createWrapper() })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: '李老师的 Token 金库',
      })
    ).toBeInTheDocument()
    const supervisorLink = screen
      .getByText('访问李洋老师交大个人主页')
      .closest('a')
    expect(supervisorLink).toHaveAttribute(
      'href',
      'https://gr.xjtu.edu.cn/yang.li/'
    )
    expect(
      screen.getByText(/Frontend design and development by New API contributors/)
    ).toBeInTheDocument()
  })
})
