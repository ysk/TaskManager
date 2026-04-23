'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { BookIcon, PlusIcon, MenuIcon, PencilIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'

type WikiPage = {
  id: string
  title: string
  content: string | null
  created_at: string
  updated_at: string
  creator_id: string
}

function fmt(d: string) {
  return new Date(d).toLocaleDateString('ja-JP', { year: 'numeric', month: 'short', day: 'numeric' })
}

export default function WikiListPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [pages, setPages]             = useState<WikiPage[]>([])
  const [loading, setLoading]         = useState(true)
  const [query, setQuery]             = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router   = useRouter()
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      supabase
        .from('wiki_pages')
        .select('*')
        .order('updated_at', { ascending: false })
        .then(({ data }) => {
          if (data) setPages(data)
          setLoading(false)
        })
    })
  }, [])

  const filtered = query.trim()
    ? pages.filter(p =>
        p.title.toLowerCase().includes(query.toLowerCase()) ||
        (p.content ?? '').toLowerCase().includes(query.toLowerCase())
      )
    : pages

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <BookIcon size={15} className="text-[#5E6C84]" />
            <h1 className="text-sm font-bold text-[#172B4D]">Wiki</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.push('/wiki/new')}
              className="flex items-center gap-1.5 text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition"
            >
              <PlusIcon size={14} />
              <span className="hidden sm:inline">ページを作成</span>
              <span className="sm:hidden">作成</span>
            </button>
            {user && <NotificationBell user={user} />}
            {user && <UserAvatar user={user} />}
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5 overflow-auto">
          <div className="max-w-4xl">
            <div className="mb-4">
              <input
                type="search"
                placeholder="ページを検索..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="w-full sm:w-80 px-3 py-2 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
              />
            </div>

            {filtered.length === 0 ? (
              <div className="bg-white border border-[#DFE1E6] rounded py-20 flex flex-col items-center gap-4 text-center">
                <BookIcon size={32} className="text-[#C1C7D0]" />
                <div>
                  <p className="text-sm font-semibold text-[#172B4D]">
                    {query ? '該当するページはありません' : 'Wikiページがありません'}
                  </p>
                  {!query && (
                    <p className="text-sm text-[#5E6C84] mt-1">
                      「ページを作成」ボタンから最初のページを作りましょう。
                    </p>
                  )}
                </div>
                {!query && (
                  <button
                    onClick={() => router.push('/wiki/new')}
                    className="flex items-center gap-1.5 text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition"
                  >
                    <PlusIcon size={14} />
                    ページを作成
                  </button>
                )}
              </div>
            ) : (
              <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
                <ul className="divide-y divide-[#F4F5F7]">
                  {filtered.map(page => (
                    <li
                      key={page.id}
                      onClick={() => router.push(`/wiki/${page.id}`)}
                      className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-[#F4F5F7] transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <BookIcon size={14} className="text-[#5E6C84] flex-shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#172B4D] truncate">{page.title}</p>
                          {page.content && (
                            <p className="text-xs text-[#5E6C84] truncate mt-0.5">
                              {page.content.replace(/[#*`>_~\[\]]/g, '').slice(0, 80)}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                        <span className="text-xs text-[#5E6C84]">更新: {fmt(page.updated_at)}</span>
                        <PencilIcon size={13} className="text-[#A5ADBA] group-hover:text-[#5E6C84] transition-colors" />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-3 text-xs text-[#5E6C84]">
              {query ? `${filtered.length} 件（全 ${pages.length} 件中）` : `全 ${pages.length} 件`}
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
