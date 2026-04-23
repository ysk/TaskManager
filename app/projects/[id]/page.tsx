'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter, useParams } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { IssueOpenIcon, IssueClosedIcon, AlertIcon, MenuIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { getCategoryBadgeCls, type Category } from '@/lib/categories'
import { useProject, type Project } from '@/lib/project-context'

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
  project_id: string | null
  ticket_number: number | null
}

type Profile = { id: string; email: string; nickname?: string | null }

const STATUS: Record<string, { label: string; cls: string }> = {
  todo:        { label: '未対応',   cls: 'bg-[#DFE1E6] text-[#42526E]' },
  in_progress: { label: '処理中',   cls: 'bg-[#DEEBFF] text-[#0052CC]' },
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

export default function ProjectTickets() {
  const [user, setUser]               = useState<User | null>(null)
  const [project, setProject]         = useState<Project | null>(null)
  const [tickets, setTickets]         = useState<Ticket[]>([])
  const [profiles, setProfiles]       = useState<Profile[]>([])
  const [categories, setCategories]   = useState<Category[]>([])
  const [loading, setLoading]         = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [query, setQuery]             = useState('')
  const router   = useRouter()
  const params   = useParams<{ id: string }>()
  const supabase = createClient()
  const { projects, setCurrentProject, loadProjects } = useProject()

  useEffect(() => {
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)

      // プロジェクト一覧がまだ空なら取得
      let projectList = projects
      if (projectList.length === 0) {
        await loadProjects(user)
        projectList = projects
      }

      const { data: proj } = await supabase
        .from('projects')
        .select('*')
        .eq('id', params.id)
        .single()

      if (!proj) { router.push('/'); return }
      setProject(proj)
      setCurrentProject(proj)

      const [{ data: ticketData }, members, { data: cats }] = await Promise.all([
        supabase.from('tickets').select('*').eq('project_id', params.id).order('ticket_number', { ascending: true }),
        fetch('/api/members').then(r => r.ok ? r.json() : []),
        supabase.from('categories').select('*').eq('project_id', params.id).order('sort_order'),
      ])
      if (ticketData) setTickets(ticketData)
      setProfiles(members)
      if (cats) setCategories(cats)
      setLoading(false)
    })
  }, [params.id])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return tickets
    return tickets.filter(t =>
      t.title.toLowerCase().includes(q) ||
      (t.category ?? '').toLowerCase().includes(q) ||
      (t.description ?? '').toLowerCase().includes(q)
    )
  }, [tickets, query])

  const openCount   = filtered.filter(t => t.status !== 'done').length
  const closedCount = filtered.filter(t => t.status === 'done').length

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition">
              <MenuIcon size={18} />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <button onClick={() => { setCurrentProject(null); router.push('/') }} className="text-[#0052CC] hover:underline font-medium">
                ダッシュボード
              </button>
              <span className="text-[#A5ADBA]">/</span>
              <span className="font-bold text-[#172B4D]">{project?.name}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <div className="hidden sm:block">
              <input
                type="search"
                placeholder="チケットを検索..."
                value={query}
                onChange={e => setQuery(e.target.value)}
                className="px-3 py-1.5 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition w-52"
              />
            </div>
            {user && <NotificationBell user={user} />}
            {user && <UserAvatar user={user} />}
          </div>
        </header>

        {/* モバイル検索 */}
        <div className="sm:hidden px-4 py-2 border-b border-[#DFE1E6] bg-white flex-shrink-0">
          <input
            type="search"
            placeholder="チケットを検索..."
            value={query}
            onChange={e => setQuery(e.target.value)}
            className="w-full px-3 py-1.5 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
          />
        </div>

        <main className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <div className="flex-1 bg-white border-t border-[#DFE1E6] flex flex-col min-h-0">

            {/* 件数バー */}
            <div className="flex items-center gap-4 px-4 py-2.5 border-b border-[#DFE1E6] bg-[#F4F5F7] flex-shrink-0">
              <span className="flex items-center gap-1.5 text-sm font-semibold text-[#172B4D]">
                <IssueOpenIcon size={14} className="text-[#0052CC]" />
                {openCount} 件未完了
              </span>
              <span className="flex items-center gap-1.5 text-sm text-[#5E6C84]">
                <IssueClosedIcon size={14} className="text-[#00875A]" />
                {closedCount} 件完了
              </span>
            </div>

            {/* カラムヘッダー */}
            <div className="hidden md:grid grid-cols-[60px_1fr_110px_100px_100px_90px_90px] gap-3 px-4 py-2 border-b border-[#F4F5F7] bg-[#FAFBFC] flex-shrink-0">
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">No.</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">件名</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">カテゴリー</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">登録者</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">担当者</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">登録日</span>
              <span className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide">期限日</span>
            </div>

            {filtered.length === 0 ? (
              <div className="flex-1 flex items-center justify-center">
                <span className="text-sm text-[#5E6C84]">{query ? '該当するチケットはありません' : 'チケットはありません'}</span>
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto divide-y divide-[#F4F5F7]">
                {filtered.map(ticket => {
                  const done    = ticket.status === 'done'
                  const overdue = isOverdue(ticket.due_date, ticket.status)
                  const ap = profiles.find(p => p.id === ticket.assignee_id)
                  const assignee = ap ? (ap.nickname ?? ap.email.split('@')[0]) : undefined
                  const cp = profiles.find(p => p.id === ticket.creator_id)
                  const creator = cp ? (cp.nickname ?? cp.email.split('@')[0]) : undefined
                  return (
                    <li
                      key={ticket.id}
                      onClick={() => router.push(`/ticket/${ticket.id}`)}
                      className="cursor-pointer hover:bg-[#F4F5F7] transition-colors"
                    >
                      {/* デスクトップ */}
                      <div className="hidden md:grid grid-cols-[60px_1fr_110px_100px_100px_90px_90px] gap-3 items-center px-4 py-3">
                        <span className="text-xs font-mono text-[#0052CC] font-semibold">
                          {ticket.ticket_number != null
                            ? project?.key ? `${project.key}-${ticket.ticket_number}` : `#${ticket.ticket_number}`
                            : '—'}
                        </span>
                        <div className="flex items-center gap-2.5 min-w-0">
                          {done ? <IssueClosedIcon size={15} className="text-[#00875A] flex-shrink-0" />
                                 : <IssueOpenIcon   size={15} className="text-[#0052CC] flex-shrink-0" />}
                          <div className="min-w-0">
                            <p className={['text-sm font-medium truncate', done ? 'text-[#A5ADBA] line-through' : 'text-[#172B4D]'].join(' ')}>
                              {ticket.title}
                            </p>
                            <span className={`inline-block text-xs font-semibold px-1.5 py-px rounded mt-0.5 ${STATUS[ticket.status].cls}`}>
                              {STATUS[ticket.status].label}
                            </span>
                          </div>
                        </div>
                        <span className="truncate">
                          {ticket.category
                            ? <span className={`text-xs font-semibold px-1.5 py-px rounded ${getCategoryBadgeCls(categories.find(c => c.name === ticket.category)?.color ?? '')}`}>{ticket.category}</span>
                            : <span className="text-xs text-[#A5ADBA]">—</span>}
                        </span>
                        <span className="text-xs text-[#5E6C84] truncate">{creator ?? <span className="text-[#A5ADBA]">—</span>}</span>
                        <span className="text-xs text-[#5E6C84] truncate">{assignee ?? <span className="text-[#A5ADBA]">未選択</span>}</span>
                        <span className="text-xs text-[#5E6C84]">{fmt(ticket.created_at)}</span>
                        <span className={['text-xs font-medium', overdue ? 'text-[#DE350B]' : 'text-[#5E6C84]'].join(' ')}>
                          {overdue && <AlertIcon size={10} className="inline mr-0.5 mb-px" />}
                          {fmt(ticket.due_date)}
                        </span>
                      </div>
                      {/* モバイル */}
                      <div className="md:hidden flex items-start gap-2.5 px-4 py-3">
                        {done ? <IssueClosedIcon size={15} className="text-[#00875A] flex-shrink-0 mt-0.5" />
                               : <IssueOpenIcon   size={15} className="text-[#0052CC] flex-shrink-0 mt-0.5" />}
                        <div className="flex-1 min-w-0">
                          <p className={['text-sm font-medium', done ? 'text-[#A5ADBA] line-through' : 'text-[#172B4D]'].join(' ')}>
                            {ticket.ticket_number != null && (
                              <span className="text-xs font-mono text-[#0052CC] font-semibold mr-1">
                                {project?.key ? `${project.key}-${ticket.ticket_number}` : `#${ticket.ticket_number}`}
                              </span>
                            )}
                            {ticket.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1">
                            <span className={`text-xs font-semibold px-1.5 py-px rounded ${STATUS[ticket.status].cls}`}>{STATUS[ticket.status].label}</span>
                            {ticket.category && (
                              <span className={`text-xs font-semibold px-1.5 py-px rounded ${getCategoryBadgeCls(categories.find(c => c.name === ticket.category)?.color ?? '')}`}>{ticket.category}</span>
                            )}
                            {creator && <span className="text-xs text-[#5E6C84]">登録: {creator}</span>}
                            {assignee && <span className="text-xs text-[#5E6C84]">担当: {assignee}</span>}
                            {ticket.due_date && (
                              <span className={['text-xs font-medium', overdue ? 'text-[#DE350B]' : 'text-[#5E6C84]'].join(' ')}>
                                {overdue && <AlertIcon size={10} className="inline mr-0.5" />}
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
        </main>
      </div>
    </div>
  )
}
