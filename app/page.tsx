'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { IssueOpenIcon, IssueClosedIcon, PlusIcon, AlertIcon, SignOutIcon, MenuIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import { getCategoryBadgeCls, type Category } from '@/lib/categories'

type Ticket = {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'done'
  assignee_id: string | null
  due_date: string | null
  created_at: string
  creator_id: string
  category: string | null
}

type Profile = { id: string; email: string }

const STATUS: Record<string, { label: string; cls: string }> = {
  todo:        { label: '未対応', cls: 'bg-[#DFE1E6] text-[#42526E]' },
  in_progress: { label: '処理中', cls: 'bg-[#DEEBFF] text-[#0052CC]' },
  done:        { label: '処理済み', cls: 'bg-[#E3FCEF] text-[#006644]' },
}

function fmt(d: string | null) {
  if (!d) return '—'
  const dt = new Date(d)
  return `${dt.getFullYear()}/${String(dt.getMonth() + 1).padStart(2, '0')}/${String(dt.getDate()).padStart(2, '0')}`
}

function isOverdue(due: string | null, status: string) {
  return !!due && status !== 'done' && new Date(due) < new Date()
}

export default function Home() {
  const [user, setUser]               = useState<User | null>(null)
  const [tickets, setTickets]         = useState<Ticket[]>([])
  const [profiles, setProfiles]       = useState<Profile[]>([])
  const [loading, setLoading]         = useState(true)
  const [newTitle, setNewTitle]       = useState('')
  const [showInput, setShowInput]     = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [query, setQuery]             = useState('')
  const [categories, setCategories]   = useState<Category[]>([])
  const router   = useRouter()
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
    })
  }, [])

  useEffect(() => {
    if (!user) return
    Promise.all([
      supabase.from('tickets').select('*').order('created_at', { ascending: false }),
      fetch('/api/members').then(r => r.ok ? r.json() : []),
      supabase.from('categories').select('*').order('created_at'),
    ]).then(([{ data }, members, { data: cats }]) => {
      if (data) setTickets(data)
      setProfiles(members)
      if (cats) setCategories(cats)
      setLoading(false)
    })
  }, [user])

  const createTicket = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !user) return
    const { data } = await supabase.from('tickets')
      .insert({ title: newTitle, creator_id: user.id, status: 'todo' })
      .select().single()
    if (data) { setTickets([data, ...tickets]); setNewTitle(''); setShowInput(false) }
  }

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  const profileName = (id: string | null) => {
    if (!id) return null
    const p = profiles.find(p => p.id === id)
    return p ? p.email.split('@')[0] : null
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return tickets
    return tickets.filter(t =>
      t.title.toLowerCase().includes(q) ||
      (t.category ?? '').toLowerCase().includes(q) ||
      (t.description ?? '').toLowerCase().includes(q)
    )
  }, [tickets, query])

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  const openCount   = filtered.filter(t => t.status !== 'done').length
  const closedCount = filtered.filter(t => t.status === 'done').length

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* ヘッダー */}
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <h1 className="text-sm font-bold text-[#172B4D]">チケット一覧</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowInput(v => !v)}
              className="flex items-center gap-1.5 text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition"
            >
              <PlusIcon size={14} />
              <span className="hidden sm:inline">チケットを作成</span>
              <span className="sm:hidden">作成</span>
            </button>
            {user && <NotificationBell user={user} />}
            <button
              onClick={handleLogout}
              title="ログアウト"
              className="p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
            >
              <SignOutIcon size={16} />
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-5 overflow-auto">
          <div className="max-w-6xl">

            {/* クイック追加 */}
            {showInput && (
              <form onSubmit={createTicket} className="mb-4 flex gap-2">
                <input
                  autoFocus
                  type="text"
                  placeholder="チケットのタイトルを入力..."
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="flex-1 px-3 py-2 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
                />
                <button type="submit" className="bg-[#0052CC] hover:bg-[#0065FF] text-white text-sm font-semibold px-4 py-2 rounded transition">
                  追加
                </button>
                <button type="button" onClick={() => setShowInput(false)} className="text-sm text-[#42526E] hover:bg-[#DFE1E6] px-3 py-2 rounded border border-[#DFE1E6] transition">
                  キャンセル
                </button>
              </form>
            )}

            {/* 検索窓 */}
            <div className="mb-3">
              <input
                type="search"
                placeholder="チケットを検索（件名・カテゴリー・詳細）..."
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="w-full sm:w-80 px-3 py-2 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
              />
            </div>

            {/* テーブル */}
            <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              {/* テーブルヘッダー行 */}
              <div className="flex items-center gap-4 px-4 py-2.5 border-b border-[#DFE1E6] bg-[#F4F5F7]">
                <span className="flex items-center gap-1.5 text-sm font-semibold text-[#172B4D]">
                  <IssueOpenIcon size={14} className="text-[#0052CC]" />
                  {openCount} 件 未完了
                </span>
                <span className="flex items-center gap-1.5 text-sm text-[#5E6C84]">
                  <IssueClosedIcon size={14} className="text-[#00875A]" />
                  {closedCount} 件 完了
                </span>
              </div>

              {/* カラムヘッダー（md以上） */}
              <div className="hidden md:grid grid-cols-[1fr_100px_100px_90px_90px] gap-3 px-4 py-2 border-b border-[#F4F5F7] bg-[#FAFBFC]">
                <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">件名</span>
                <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">カテゴリー</span>
                <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">担当者</span>
                <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">登録日</span>
                <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">期限日</span>
              </div>

              {filtered.length === 0 ? (
                <div className="py-14 text-center text-sm text-[#5E6C84]">
                  {query ? '該当するチケットはありません' : 'チケットはありません'}
                </div>
              ) : (
                <ul className="divide-y divide-[#F4F5F7]">
                  {filtered.map((ticket) => {
                    const done    = ticket.status === 'done'
                    const overdue = isOverdue(ticket.due_date, ticket.status)
                    const assignee = profileName(ticket.assignee_id)
                    return (
                      <li
                        key={ticket.id}
                        onClick={() => router.push(`/ticket/${ticket.id}`)}
                        className="cursor-pointer hover:bg-[#F4F5F7] transition-colors"
                      >
                        {/* デスクトップ: グリッドレイアウト */}
                        <div className="hidden md:grid grid-cols-[1fr_100px_100px_90px_90px] gap-3 items-center px-4 py-3">
                          {/* 件名 */}
                          <div className="flex items-center gap-2.5 min-w-0">
                            {done
                              ? <IssueClosedIcon size={15} className="text-[#00875A] flex-shrink-0" />
                              : <IssueOpenIcon   size={15} className="text-[#0052CC] flex-shrink-0" />
                            }
                            <div className="min-w-0">
                              <p className={['text-sm font-medium truncate', done ? 'text-[#A5ADBA] line-through' : 'text-[#172B4D]'].join(' ')}>
                                {ticket.title}
                              </p>
                              <span className={`inline-block text-xs font-semibold px-1.5 py-px rounded mt-0.5 ${STATUS[ticket.status].cls}`}>
                                {STATUS[ticket.status].label}
                              </span>
                            </div>
                          </div>
                          {/* カテゴリー */}
                          <span className="truncate">
                            {ticket.category
                              ? <span className={`text-xs font-semibold px-1.5 py-px rounded ${getCategoryBadgeCls(categories.find(c => c.name === ticket.category)?.color ?? '')}`}>{ticket.category}</span>
                              : <span className="text-xs text-[#A5ADBA]">—</span>
                            }
                          </span>
                          {/* 担当者 */}
                          <span className="text-xs text-[#5E6C84] truncate">
                            {assignee ?? <span className="text-[#A5ADBA]">未選択</span>}
                          </span>
                          {/* 登録日 */}
                          <span className="text-xs text-[#5E6C84]">{fmt(ticket.created_at)}</span>
                          {/* 期限日 */}
                          <span className={['text-xs font-medium', overdue ? 'text-[#DE350B]' : 'text-[#5E6C84]'].join(' ')}>
                            {overdue && <AlertIcon size={10} className="inline mr-0.5 mb-px" />}
                            {fmt(ticket.due_date)}
                          </span>
                        </div>

                        {/* モバイル: カード風レイアウト */}
                        <div className="md:hidden flex items-start gap-2.5 px-4 py-3">
                          {done
                            ? <IssueClosedIcon size={15} className="text-[#00875A] flex-shrink-0 mt-0.5" />
                            : <IssueOpenIcon   size={15} className="text-[#0052CC] flex-shrink-0 mt-0.5" />
                          }
                          <div className="flex-1 min-w-0">
                            <p className={['text-sm font-medium', done ? 'text-[#A5ADBA] line-through' : 'text-[#172B4D]'].join(' ')}>
                              {ticket.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 mt-1">
                              <span className={`text-xs font-semibold px-1.5 py-px rounded ${STATUS[ticket.status].cls}`}>
                                {STATUS[ticket.status].label}
                              </span>
                              {ticket.category && (
                                <span className={`text-xs font-semibold px-1.5 py-px rounded ${getCategoryBadgeCls(categories.find(c => c.name === ticket.category)?.color ?? '')}`}>
                                  {ticket.category}
                                </span>
                              )}
                              {assignee && (
                                <span className="text-xs text-[#5E6C84]">{assignee}</span>
                              )}
                              <span className="text-xs text-[#5E6C84]">登録: {fmt(ticket.created_at)}</span>
                              {ticket.due_date && (
                                <span className={['text-xs font-medium', overdue ? 'text-[#DE350B]' : 'text-[#5E6C84]'].join(' ')}>
                                  {overdue && <AlertIcon size={10} className="inline mr-0.5 mb-px" />}
                                  期限: {fmt(ticket.due_date)}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>

            <p className="mt-3 text-xs text-[#5E6C84]">
              {query ? `${filtered.length} 件（全 ${tickets.length} 件中）` : `全 ${tickets.length} 件`}
            </p>
          </div>
        </main>
      </div>
    </div>
  )
}
