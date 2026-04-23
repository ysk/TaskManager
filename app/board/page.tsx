'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { IssueOpenIcon, IssueClosedIcon, PlusIcon, AlertIcon, MenuIcon, XIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { useProject } from '@/lib/project-context'

type Status = 'todo' | 'in_progress' | 'done'

type Ticket = {
  id: string
  title: string
  description: string | null
  status: Status
  assignee_id: string | null
  due_date: string | null
  created_at: string
  creator_id: string
  category: string | null
  project_id: string | null
  ticket_number: number | null
}

type Profile = { id: string; email: string; nickname?: string | null }

const COLUMNS: { key: Status; label: string; color: string; headerCls: string }[] = [
  { key: 'todo',        label: '未対応', color: '#42526E', headerCls: 'bg-[#DFE1E6]' },
  { key: 'in_progress', label: '処理中', color: '#0052CC', headerCls: 'bg-[#DEEBFF]' },
  { key: 'done',        label: '処理済み', color: '#006644', headerCls: 'bg-[#E3FCEF]' },
]

const CATEGORY_COLOR: Record<string, string> = {
  バグ:  'bg-[#FFEBE6] text-[#BF2600]',
  機能:  'bg-[#DEEBFF] text-[#0052CC]',
  改善:  'bg-[#E3FCEF] text-[#006644]',
}

function isOverdue(due: string | null, status: string) {
  return !!due && status !== 'done' && new Date(due) < new Date()
}

function fmt(d: string | null) {
  if (!d) return null
  const dt = new Date(d)
  return `${dt.getMonth() + 1}/${dt.getDate()}`
}

export default function BoardPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [tickets, setTickets]         = useState<Ticket[]>([])
  const [profiles, setProfiles]       = useState<Profile[]>([])
  const [loading, setLoading]         = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [dragging, setDragging]       = useState<string | null>(null)
  const [dragOver, setDragOver]       = useState<Status | null>(null)
  const [addingIn, setAddingIn]       = useState<Status | null>(null)
  const [newTitle, setNewTitle]       = useState('')
  const newInputRef = useRef<HTMLInputElement>(null)
  const router   = useRouter()
  const supabase = createClient()
  const { currentProject, loadProjects } = useProject()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      loadProjects(user)
    })
  }, [])

  useEffect(() => {
    if (!user) return
    const memberPromise = currentProject
      ? fetch(`/api/projects/${currentProject.id}/members`)
          .then(r => r.ok ? r.json() : [])
          .then((data: any[]) => data.map(d => d.profile).filter(Boolean))
      : fetch('/api/members').then(r => r.ok ? r.json() : [])

    setLoading(true)
    const ticketQuery = supabase.from('tickets').select('*').order('ticket_number', { ascending: true })
    if (currentProject) ticketQuery.eq('project_id', currentProject.id)

    Promise.all([ticketQuery, memberPromise]).then(([{ data }, members]) => {
      if (data) setTickets(data)
      setProfiles(members)
      setLoading(false)
    })
  }, [user, currentProject])

  useEffect(() => {
    if (addingIn) newInputRef.current?.focus()
  }, [addingIn])

  const profileName = (id: string | null) => {
    if (!id) return null
    const p = profiles.find(p => p.id === id)
    return p ? (p.nickname ?? p.email.split('@')[0]) : null
  }

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDragging(id)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDrop = async (e: React.DragEvent, status: Status) => {
    e.preventDefault()
    setDragOver(null)
    if (!dragging) return
    const ticket = tickets.find(t => t.id === dragging)
    if (!ticket || ticket.status === status) { setDragging(null); return }

    setTickets(prev => prev.map(t => t.id === dragging ? { ...t, status } : t))
    await supabase.from('tickets').update({ status }).eq('id', dragging)
    setDragging(null)
  }

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newTitle.trim() || !user || !addingIn || !currentProject) return
    const { data } = await supabase
      .from('tickets')
      .insert({ title: newTitle, creator_id: user.id, status: addingIn, project_id: currentProject.id })
      .select().single()
    if (data) {
      setTickets(prev => [data, ...prev])
      setNewTitle('')
      setAddingIn(null)
    }
  }

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* ヘッダー */}
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <h1 className="text-sm font-bold text-[#172B4D]">
              ボード
              {currentProject && (
                <span className="ml-2 text-[#5E6C84] font-normal">— {currentProject.name}</span>
              )}
            </h1>
          </div>
          {user && <NotificationBell user={user} />}
          {user && <UserAvatar user={user} />}
        </header>

        {/* ボードエリア */}
        <main className="flex-1 px-4 py-5 overflow-auto">
          {!currentProject ? (
            <div className="py-20 text-center">
              <p className="text-sm text-[#5E6C84] mb-2">プロジェクトを選択してください</p>
              <p className="text-xs text-[#A5ADBA]">サイドバーのプロジェクトセレクターから選択または作成できます</p>
            </div>
          ) : (
            <div className="flex gap-4 items-start min-w-max">
              {COLUMNS.map(col => {
                const colTickets = tickets.filter(t => t.status === col.key)
                const isDragTarget = dragOver === col.key
                return (
                  <div
                    key={col.key}
                    className="w-72 flex flex-col"
                    onDragOver={e => { e.preventDefault(); setDragOver(col.key) }}
                    onDragLeave={() => setDragOver(null)}
                    onDrop={e => handleDrop(e, col.key)}
                  >
                    {/* カラムヘッダー */}
                    <div className={`flex items-center justify-between px-3 py-2.5 rounded-t ${col.headerCls}`}>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold" style={{ color: col.color }}>{col.label}</span>
                        <span className="text-xs font-semibold text-[#5E6C84] bg-white/60 px-1.5 py-px rounded-full">{colTickets.length}</span>
                      </div>
                      <button
                        onClick={() => { setAddingIn(col.key); setNewTitle('') }}
                        className="p-0.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-white/60 rounded transition"
                        title="カードを追加"
                      >
                        <PlusIcon size={14} />
                      </button>
                    </div>

                    {/* カードリスト */}
                    <div className={[
                      'flex-1 flex flex-col gap-2 p-2 rounded-b min-h-[120px] transition-colors',
                      isDragTarget ? 'bg-[#DEEBFF]/60' : 'bg-[#EBECF0]',
                    ].join(' ')}>

                      {colTickets.map(ticket => {
                        const overdue  = isOverdue(ticket.due_date, ticket.status)
                        const assignee = profileName(ticket.assignee_id)
                        const done     = ticket.status === 'done'
                        return (
                          <div
                            key={ticket.id}
                            draggable
                            onDragStart={e => handleDragStart(e, ticket.id)}
                            onDragEnd={() => setDragging(null)}
                            onClick={() => router.push(`/ticket/${ticket.id}`)}
                            className={[
                              'bg-white rounded shadow-sm border border-[#DFE1E6] px-3 py-2.5 cursor-pointer',
                              'hover:border-[#4C9AFF] hover:shadow-md transition-all select-none',
                              dragging === ticket.id ? 'opacity-40' : 'opacity-100',
                            ].join(' ')}
                          >
                            {/* チケット番号 + カテゴリータグ */}
                            <div className="flex items-center gap-1.5 mb-1.5 flex-wrap">
                              {ticket.ticket_number != null && (
                                <span className="text-xs font-mono text-[#0052CC] font-semibold">
                                  {currentProject?.key ? `${currentProject.key}-${ticket.ticket_number}` : `#${ticket.ticket_number}`}
                                </span>
                              )}
                              {ticket.category && (
                                <span className={`text-xs font-semibold px-1.5 py-px rounded ${CATEGORY_COLOR[ticket.category] ?? 'bg-[#F4F5F7] text-[#5E6C84]'}`}>
                                  {ticket.category}
                                </span>
                              )}
                            </div>

                            {/* タイトル */}
                            <p className={['text-sm font-medium leading-snug', done ? 'text-[#A5ADBA] line-through' : 'text-[#172B4D]'].join(' ')}>
                              {ticket.title}
                            </p>

                            {/* フッター */}
                            <div className="flex items-center justify-between mt-2 gap-2">
                              <div className="flex items-center gap-1">
                                {done
                                  ? <IssueClosedIcon size={12} className="text-[#00875A]" />
                                  : <IssueOpenIcon   size={12} className="text-[#0052CC]" />
                                }
                              </div>
                              <div className="flex items-center gap-2 ml-auto">
                                {ticket.due_date && (
                                  <span className={['text-xs font-medium flex items-center gap-0.5', overdue ? 'text-[#DE350B]' : 'text-[#5E6C84]'].join(' ')}>
                                    {overdue && <AlertIcon size={10} />}
                                    {fmt(ticket.due_date)}
                                  </span>
                                )}
                                {assignee && (
                                  <div className="w-5 h-5 rounded-full bg-[#0052CC] flex items-center justify-center text-white text-[9px] font-bold flex-shrink-0" title={assignee}>
                                    {assignee[0].toUpperCase()}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )
                      })}

                      {/* クイック追加フォーム */}
                      {addingIn === col.key ? (
                        <form onSubmit={handleQuickAdd} className="bg-white rounded shadow-sm border border-[#4C9AFF] p-2">
                          <input
                            ref={newInputRef}
                            type="text"
                            value={newTitle}
                            onChange={e => setNewTitle(e.target.value)}
                            placeholder="カードのタイトル..."
                            className="w-full text-sm text-[#172B4D] placeholder-[#A5ADBA] outline-none mb-2"
                          />
                          <div className="flex items-center gap-1.5">
                            <button type="submit" className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-2.5 py-1 rounded transition">
                              追加
                            </button>
                            <button
                              type="button"
                              onClick={() => setAddingIn(null)}
                              className="p-1 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
                            >
                              <XIcon size={14} />
                            </button>
                          </div>
                        </form>
                      ) : (
                        <button
                          onClick={() => { setAddingIn(col.key); setNewTitle('') }}
                          className="flex items-center gap-1.5 text-xs text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#DFE1E6] px-2 py-1.5 rounded transition w-full"
                        >
                          <PlusIcon size={12} />
                          カードを追加
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
