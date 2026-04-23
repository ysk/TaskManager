'use client'

import { useEffect } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import { IssueOpenIcon, PlusIcon, ProjectIcon, BookIcon, GearIcon, XIcon } from '@/components/Icons'
import { useProject } from '@/lib/project-context'

type SidebarProps = {
  user: User | null
  open: boolean
  onClose: () => void
}

export default function Sidebar({ user, open, onClose }: SidebarProps) {
  const router      = useRouter()
  const pathname    = usePathname()
  const { currentProject, setCurrentProject } = useProject()

  useEffect(() => {
    const mq = window.matchMedia('(min-width: 768px)')
    const handler = (e: MediaQueryListEvent) => { if (e.matches) onClose() }
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [onClose])

  const go = (path: string) => { router.push(path); onClose() }

  // プロジェクト選択中のサブナビ
  const projectNav = currentProject ? [
    { Icon: IssueOpenIcon, label: 'チケット一覧', path: `/projects/${currentProject.id}` },
    { Icon: PlusIcon,      label: 'チケットを作成', path: '/ticket/new' },
    { Icon: ProjectIcon,   label: 'ボード',         path: '/board' },
    { Icon: BookIcon,      label: 'Wiki',            path: '/wiki' },
  ] : []

  const bottomNav = [
    { Icon: GearIcon, label: '設定', path: '/settings' },
  ]

  const navBtn = (path: string, Icon: React.ComponentType<{size?:number;className?:string}>, label: string) => {
    const active = pathname === path || (path !== '/' && pathname.startsWith(path))
    return (
      <button
        key={path}
        onClick={() => go(path)}
        className={[
          'w-full text-left px-3 py-2 rounded text-sm flex items-center gap-2.5 transition-colors',
          active ? 'bg-white/20 text-white font-semibold' : 'text-white/80 hover:bg-white/10 hover:text-white',
        ].join(' ')}
      >
        <Icon size={15} className="flex-shrink-0" />
        <span>{label}</span>
      </button>
    )
  }

  const nav = (
    <aside className="w-56 bg-[#0052CC] text-white flex-shrink-0 flex flex-col h-full">

      {/* ヘッダー: ダッシュボードへ戻る / プロジェクト名 */}
      <div className="px-4 py-4 border-b border-white/10 flex items-center justify-between">
        <button
          onClick={() => { setCurrentProject(null); go('/') }}
          className="flex items-center gap-2 min-w-0 hover:opacity-80 transition text-left"
        >
          <div className="w-7 h-7 bg-white/20 rounded flex items-center justify-center flex-shrink-0 text-white text-xs font-bold">
            T
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-white/60 leading-none mb-0.5">ヘルプセンター</p>
            <p className="text-sm font-semibold leading-none truncate">
              {currentProject ? currentProject.name : 'ダッシュボード'}
            </p>
          </div>
        </button>
        <button onClick={onClose} className="md:hidden p-1 text-white/70 hover:text-white transition" aria-label="閉じる">
          <XIcon size={16} />
        </button>
      </div>

      {/* ナビ */}
      <nav className="flex-1 overflow-y-auto px-2 py-3 space-y-0.5">
        {currentProject ? (
          projectNav.map(({ Icon, label, path }) => navBtn(path, Icon, label))
        ) : (
          // プロジェクト未選択時はダッシュボードのみ
          navBtn('/', IssueOpenIcon, 'ダッシュボード')
        )}
      </nav>

      {/* 設定 + ユーザー */}
      <div className="px-2 pb-2 border-t border-white/10 pt-2 space-y-0.5">
        {bottomNav.map(({ Icon, label, path }) => navBtn(path, Icon, label))}
      </div>
      <div className="px-3 py-3 border-t border-white/10">
        <div className="flex items-center gap-2.5 px-1">
          <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            {user?.email?.[0].toUpperCase()}
          </div>
          <span className="text-xs text-white/70 truncate">{user?.email}</span>
        </div>
      </div>
    </aside>
  )

  return (
    <>
      <div className="hidden md:flex h-screen sticky top-0">{nav}</div>
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div className="absolute inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
          <div className="relative h-full">{nav}</div>
        </div>
      )}
    </>
  )
}
