'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import { FolderIcon, GearIcon, PlusIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { useProject, type Project } from '@/lib/project-context'

export default function Dashboard() {
  const [user, setUser]   = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const router   = useRouter()
  const supabase = createClient()
  const { projects, setCurrentProject, loadProjects } = useProject()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      setCurrentProject(null)
      loadProjects(user).then(() => setLoading(false))
    })
  }, [])

  const openProject = (p: Project) => {
    setCurrentProject(p)
    router.push(`/projects/${p.id}`)
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex flex-col">
      <header className="bg-white border-b border-[#DFE1E6] px-6 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 bg-[#0052CC] rounded flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
            T
          </div>
          <span className="text-sm font-bold text-[#172B4D]">ヘルプセンター</span>
        </div>
        <div className="flex items-center gap-2">
          {user && <NotificationBell user={user} />}
          {user && <UserAvatar user={user} />}
        </div>
      </header>

      <main className="flex-1 px-4 sm:px-8 py-8 overflow-auto">
        <div className="max-w-4xl mx-auto">
          <div className="flex items-center justify-between mb-5">
            <h1 className="text-base font-bold text-[#172B4D]">参加プロジェクト</h1>
            <button
              onClick={() => router.push('/settings')}
              className="flex items-center gap-1.5 text-xs text-[#42526E] hover:bg-[#DFE1E6] border border-[#DFE1E6] px-2.5 py-1.5 rounded transition"
            >
              <GearIcon size={12} />
              プロジェクト管理
            </button>
          </div>

          {projects.length === 0 ? (
            <div className="bg-white border border-[#DFE1E6] rounded py-20 text-center">
              <FolderIcon size={32} className="text-[#DFE1E6] mx-auto mb-3" />
              <p className="text-sm text-[#5E6C84] mb-4">プロジェクトがありません</p>
              <button
                onClick={() => router.push('/settings')}
                className="inline-flex items-center gap-1.5 text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition"
              >
                <PlusIcon size={14} />
                プロジェクトを作成
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {projects.map(p => (
                <button
                  key={p.id}
                  onClick={() => openProject(p)}
                  className="bg-white border border-[#DFE1E6] rounded-lg p-4 text-left hover:border-[#4C9AFF] hover:shadow-md transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-9 h-9 rounded-lg bg-[#0052CC]/10 flex items-center justify-center flex-shrink-0 group-hover:bg-[#0052CC]/20 transition">
                      <FolderIcon size={16} className="text-[#0052CC]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-[#172B4D] truncate">{p.name}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <p className="text-xs text-[#5E6C84]">{p.owner_id === user?.id ? 'オーナー' : 'メンバー'}</p>
                        {p.key && (
                          <span className="text-xs font-mono font-semibold px-1.5 py-px rounded bg-[#DEEBFF] text-[#0052CC]">{p.key}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
