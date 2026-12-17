'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { format } from 'date-fns'
import { ru } from 'date-fns/locale'
import { createClient } from '@/lib/supabase'
import { WORKSPACES, getWorkspace, setWorkspace, allowedWorkspaces, type Workspace } from '@/lib/workspace'

const pageTitles: Record<string, string> = {
  '/dashboard': 'Дашборд',
  '/cars': 'Авто',
  '/expenses': 'Расходы',
  '/income': 'Доходы',
  '/reports': 'Отчёты',
  '/settings': 'Настройки',
}

const roleLabels: Record<string, string> = {
  owner: 'Овнер',
  operator: 'Оператор',
  admin: 'Администратор',
  partner: 'Партнёр',
  employee: 'Сотрудник',
}

export default function TopBar({ pathname }: { pathname: string }) {
  const [displayName, setDisplayName] = useState('')
  const [userEmail, setUserEmail] = useState('')
  const [role, setRole] = useState('')
  const [initials, setInitials] = useState('OP')
  const [ws, setWs] = useState<Workspace>('main')
  const [allowed, setAllowed] = useState<Workspace[]>(['main'])

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL || ''
    if (!url.startsWith('http')) return
    const supabase = createClient()
    supabase.auth.getUser().then(async ({ data }) => {
      if (!data.user) return
      setWs(getWorkspace())
      const fullName = data.user.user_metadata?.full_name
      const email = data.user.email || ''
      setUserEmail(email)

      if (fullName) {
        setDisplayName(fullName)
        const parts = fullName.trim().split(' ')
        setInitials(parts.map((p: string) => p[0]).join('').slice(0, 2).toUpperCase())
      } else {
        setDisplayName(email)
        setInitials(email.slice(0, 2).toUpperCase())
      }

      const { data: profile } = await supabase.from('profiles').select('role, full_name, permissions').eq('id', data.user.id).single()
      if (profile?.role) setRole(profile.role)
      // Второй аккаунт — админу и тем, кому включена галочка в «Команде»; остальным всегда «Общий»
      const ok = allowedWorkspaces(profile?.role, profile?.permissions)
      setAllowed(ok)
      if (!ok.includes(getWorkspace())) setWorkspace('main')
      if (profile?.full_name) {
        setDisplayName(profile.full_name)
        setInitials(profile.full_name.trim().split(' ').map((p: string) => p[0]).join('').slice(0, 2).toUpperCase())
      }
    }).catch(() => {})
  }, [])

  const title = pageTitles[pathname] || 'Fleet Manager'

  const today = format(new Date(), 'EEEE, d MMMM', { locale: ru })

  return (
    <header className={`h-16 backdrop-blur border-b flex ${ws === 'main' ? 'bg-white/90 border-gray-100' : 'bg-amber-50/95 border-amber-200'} items-center justify-between px-4 sm:px-6 sticky top-0 z-30`} style={{ paddingTop: 'env(safe-area-inset-top)', height: 'calc(4rem + env(safe-area-inset-top))' }}>
      <div className="min-w-0 flex items-center gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold text-gray-900 tracking-tight leading-tight">{title}</h1>
          <p className="hidden sm:block text-xs text-gray-400 first-letter:uppercase">{today}</p>
        </div>
        {allowed.length > 1 && (
          <div className="flex p-0.5 rounded-xl bg-gray-100 text-xs sm:text-sm font-semibold flex-shrink-0" role="group" aria-label="Аккаунт">
            {WORKSPACES.filter(w => allowed.includes(w.key)).map(w => (
              <button
                key={w.key}
                onClick={() => w.key !== ws && setWorkspace(w.key)}
                aria-pressed={w.key === ws}
                className={`px-2.5 sm:px-3 py-1 rounded-[10px] transition-colors ${w.key === ws
                  ? w.key === 'main' ? 'bg-white text-gray-900 shadow-sm' : 'bg-amber-500 text-white shadow-sm'
                  : 'text-gray-500 hover:text-gray-800'}`}
              >{w.label}</button>
            ))}
          </div>
        )}
      </div>

      <Link href="/settings" className="flex items-center gap-2.5 rounded-xl py-1 pl-1 pr-1 sm:pr-3 hover:bg-gray-50 transition-colors" title="Профиль">
        <div className="w-9 h-9 rounded-[12px] bg-[#4F46E5] flex items-center justify-center text-white text-xs font-bold">
          {initials}
        </div>
        <div className="hidden sm:block whitespace-nowrap">
          <p className="text-sm font-semibold text-gray-900 leading-tight">{displayName.includes('@') ? displayName.split('@')[0] : displayName || 'Профиль'}</p>
          <p className="text-xs text-gray-400 leading-tight">{role ? roleLabels[role] || role : userEmail}</p>
        </div>
      </Link>
    </header>
  )
}
