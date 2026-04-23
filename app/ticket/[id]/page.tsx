'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter, useParams } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import MentionTextarea, { type Member } from '@/components/MentionTextarea'
import MarkdownContent from '@/components/MarkdownContent'
import { type Category } from '@/lib/categories'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'

type Ticket = {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'done'
  due_date: string | null
  category: string | null
  assignee_id: string | null
  created_at: string
  creator_id: string
  project_id: string | null
}

type Comment = {
  id: string
  content: string
  created_at: string
  user_id: string
  user_email?: string  // 手動で取得
}

import { IssueOpenIcon, IssueClosedIcon, PencilIcon, CommentIcon, MenuIcon } from '@/components/Icons'
import { useProject } from '@/lib/project-context'

const STATUS_LABEL: Record<string, string> = {
  todo: '未対応',
  in_progress: '処理中',
  done: '処理済み',
}

const STATUS_COLOR: Record<string, string> = {
  todo:        'bg-[#DFE1E6] text-[#42526E]',
  in_progress: 'bg-[#DEEBFF] text-[#0052CC]',
  done:        'bg-[#E3FCEF] text-[#006644]',
}

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-bold text-[#5E6C84] uppercase tracking-wide mb-1">{label}</dt>
      <dd className="text-sm text-[#172B4D]">{children}</dd>
    </div>
  )
}

export default function TicketDetail() {
  const [user, setUser] = useState<User | null>(null)
  const [ticket, setTicket] = useState<Ticket | null>(null)
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [editTitle, setEditTitle] = useState('')
  const [editDescription, setEditDescription] = useState('')
  const [editStatus, setEditStatus] = useState('')
  const [editDueDate, setEditDueDate] = useState('')
  const [editCategory, setEditCategory] = useState('')
  const [saving, setSaving]             = useState(false)
  const [starredIds, setStarredIds]     = useState<Set<string>>(new Set())
  const [editAssigneeId, setEditAssigneeId] = useState('')
  const [members, setMembers]           = useState<Member[]>([])
  const [categoryList, setCategoryList] = useState<Category[]>([])
  const [commentPreview, setCommentPreview] = useState(false)
  const [descPreview, setDescPreview]       = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router = useRouter()
  const params = useParams<{ id: string }>()
  const supabase = createClient()
  const { currentProject, setCurrentProject, loadProjects } = useProject()

  const displayName = (userId: string, memberList: Member[], currentUser: User) => {
    const m = memberList.find(m => m.id === userId)
    if (m) return m.nickname ?? m.email.split('@')[0]
    if (userId === currentUser.id) return currentUser.email?.split('@')[0] ?? '不明なユーザー'
    return '不明なユーザー'
  }

  const fetchComments = async (ticketId: string, currentUser: User, memberList: Member[]) => {
    const { data: commentData } = await supabase
      .from('comments')
      .select('*')
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true })

    if (commentData) {
      setComments(commentData.map(comment => ({
        ...comment,
        user_email: displayName(comment.user_id, memberList, currentUser),
      })))
    }
  }

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        router.push('/login')
        return
      }
      setUser(user)
      loadProjects(user)

      const { data: ticketData } = await supabase
        .from('tickets')
        .select('*')
        .eq('id', params.id)
        .single()

      if (!ticketData) {
        router.push('/')
        return
      }
      setTicket(ticketData as Ticket)
      setEditTitle(ticketData.title)
      setEditDescription(ticketData.description || '')
      setEditStatus(ticketData.status)
      setEditDueDate(ticketData.due_date || '')
      setEditAssigneeId(ticketData.assignee_id || '')

      const res = await fetch('/api/members')
      const memberList: Member[] = res.ok ? await res.json() : []
      setMembers(memberList)

      if (ticketData.project_id) {
        const [{ data: cats }, projRes] = await Promise.all([
          supabase.from('categories').select('*').eq('project_id', ticketData.project_id).order('sort_order'),
          supabase.from('projects').select('*').eq('id', ticketData.project_id).single(),
        ])
        if (cats) setCategoryList(cats)
        if (projRes.data) setCurrentProject(projRes.data)
      }

      await fetchComments(params.id, user, memberList)
      setLoading(false)
    }
    init()
  }, [])

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim() || !user || !ticket) return
    setSubmitting(true)

    try {
      const { data, error } = await supabase
        .from('comments')
        .insert({ 
          ticket_id: ticket.id, 
          user_id: user.id, 
          content: newComment 
        })
        .select()
        .single()

      if (error) throw error

      if (data) {
        setComments([...comments, {
          ...data,
          user_email: displayName(user.id, members, user)
        }])
        fetch('/api/notify/mention', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: newComment,
            members,
            ticketId: ticket.id,
            ticketTitle: ticket.title,
          }),
        })
        setNewComment('')
      }
    } catch (error: any) {
      console.error('コメント投稿エラー:', error)
      alert('コメントの投稿に失敗しました: ' + error.message)
    } finally {
      setSubmitting(false)
    }
  }

  const handleStar = async (comment: Comment) => {
    if (!ticket || !user || comment.user_id === user.id) return
    setStarredIds(prev => new Set(prev).add(comment.id))
    fetch('/api/notify/star', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        commentId: comment.id,
        commentUserId: comment.user_id,
        commentUserEmail: comment.user_email ?? '',
        ticketId: ticket.id,
        ticketTitle: ticket.title,
      }),
    })
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!ticket) return
    setSaving(true)

    try {
      const { error } = await supabase
        .from('tickets')
        .update({
          title: editTitle,
          description: editDescription || null,
          status: editStatus,
          due_date: editDueDate || null,
          category: editCategory || null,
          assignee_id: editAssigneeId || null,
        })
        .eq('id', ticket.id)

      if (error) throw error

      setTicket({
        ...ticket,
        title: editTitle,
        description: editDescription || null,
        status: editStatus as Ticket['status'],
        due_date: editDueDate || null,
        category: editCategory || null,
        assignee_id: editAssigneeId || null,
      })
      setEditing(false)
      if (editDescription) {
        fetch('/api/notify/mention', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: editDescription,
            members,
            ticketId: ticket.id,
            ticketTitle: ticket.title,
          }),
        })
      }
    } catch (error: any) {
      alert('更新に失敗しました: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const startEditing = () => {
    if (!ticket) return
    setEditTitle(ticket.title)
    setEditDescription(ticket.description || '')
    setEditStatus(ticket.status)
    setEditDueDate(ticket.due_date || '')
    setEditCategory(ticket.category || '')
    setEditAssigneeId(ticket.assignee_id || '')
    setEditing(true)
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
        <span className="text-sm text-[#5E6C84]">読み込み中...</span>
      </div>
    )
  }

  const IssueIcon      = ticket!.status === 'done' ? IssueClosedIcon : IssueOpenIcon
  const issueIconColor = ticket!.status === 'done' ? 'text-[#00875A]' : 'text-[#0052CC]'

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        {/* ヘッダー */}
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition flex-shrink-0"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <button
              onClick={() => router.push(currentProject ? `/projects/${currentProject.id}` : '/')}
              className="text-[#0052CC] hover:underline font-medium flex-shrink-0"
            >
              {currentProject ? currentProject.name : 'ダッシュボード'}
            </button>
            <span className="text-[#A5ADBA] flex-shrink-0">/</span>
            <span className="text-[#5E6C84] truncate">{ticket!.title}</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {user && <NotificationBell user={user} />}
            {user && <UserAvatar user={user} />}
          </div>
        </header>

        <main className="flex-1 px-6 py-6 overflow-auto">
          <div className="max-w-4xl">

            {/* タイトル行 */}
            <div className="mb-3 flex items-start justify-between gap-4">
              <div className="flex items-start gap-2 min-w-0">
                <IssueIcon size={20} className={`${issueIconColor} flex-shrink-0 mt-0.5`} />
                <div className="min-w-0">
                  {ticket!.ticket_number != null && (
                    <p className="text-xs font-mono font-semibold text-[#0052CC] mb-0.5">
                      {currentProject?.key ? `${currentProject.key}-${ticket!.ticket_number}` : `#${ticket!.ticket_number}`}
                    </p>
                  )}
                  <h1 className="text-xl font-bold text-[#172B4D] leading-snug">{ticket!.title}</h1>
                </div>
              </div>
              {!editing && (
                <button
                  onClick={startEditing}
                  className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold text-[#42526E] hover:bg-[#DFE1E6] border border-[#DFE1E6] px-3 py-1.5 rounded transition"
                >
                  <PencilIcon size={12} />
                  編集
                </button>
              )}
            </div>

            {/* 状態バッジ + メタ */}
            {!editing && (
              <div className="flex items-center gap-3 mb-5 flex-wrap">
                <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded ${STATUS_COLOR[ticket!.status]}`}>
                  <IssueIcon size={11} />
                  {STATUS_LABEL[ticket!.status]}
                </span>
                <span className="text-xs text-[#5E6C84]">作成: {new Date(ticket!.created_at).toLocaleDateString('ja-JP')}</span>
                {ticket!.due_date && (
                  <span className="text-xs text-[#5E6C84]">期限: {new Date(ticket!.due_date).toLocaleDateString('ja-JP')}</span>
                )}
                <span className="flex items-center gap-1 text-xs text-[#5E6C84]">
                  <CommentIcon size={11} />
                  {comments.length}
                </span>
              </div>
            )}

            {/* チケット本文 / 編集フォーム */}
            <div className="bg-white border border-[#DFE1E6] rounded mb-4">
              {editing ? (
                <form onSubmit={handleUpdate}>
                  <div className="px-5 py-3 border-b border-[#DFE1E6] bg-[#F4F5F7]">
                    <p className="text-sm font-bold text-[#172B4D]">チケットを編集</p>
                  </div>
                  <div className="px-5 py-5 space-y-4">
                    <div>
                      <label className={labelCls}>件名 <span className="text-[#DE350B] font-normal">*</span></label>
                      <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} required className={inputCls} />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className={labelCls + ' mb-0'}>詳細</label>
                        <div className="flex text-xs border border-[#DFE1E6] rounded overflow-hidden">
                          <button type="button" onClick={() => setDescPreview(false)}
                            className={`px-2.5 py-1 transition ${!descPreview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                            編集
                          </button>
                          <button type="button" onClick={() => setDescPreview(true)}
                            className={`px-2.5 py-1 transition ${descPreview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                            プレビュー
                          </button>
                        </div>
                      </div>
                      {descPreview ? (
                        <div className={`${inputCls} min-h-[120px]`}>
                          {editDescription
                            ? <MarkdownContent content={editDescription} />
                            : <span className="text-[#A5ADBA] italic text-sm">プレビューなし</span>}
                        </div>
                      ) : (
                        <MentionTextarea
                          value={editDescription}
                          onChange={setEditDescription}
                          rows={10}
                          members={members}
                          placeholder="マークダウンで入力... @でメンション"
                          className={inputCls + ' resize-y'}
                        />
                      )}
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className={labelCls}>状態</label>
                        <select value={editStatus} onChange={(e) => setEditStatus(e.target.value)} className={inputCls}>
                          <option value="todo">未対応</option>
                          <option value="in_progress">処理中</option>
                          <option value="done">処理済み</option>
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>カテゴリー</label>
                        <select value={editCategory} onChange={(e) => setEditCategory(e.target.value)} className={inputCls}>
                          <option value="">未選択</option>
                          {categoryList.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>担当者</label>
                        <select value={editAssigneeId} onChange={(e) => setEditAssigneeId(e.target.value)} className={inputCls}>
                          <option value="">未選択</option>
                          {members.map(m => (
                            <option key={m.id} value={m.id}>{m.nickname ?? m.email.split('@')[0]}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className={labelCls}>期限日</label>
                        <input type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} className={inputCls} />
                      </div>
                    </div>
                  </div>
                  <div className="px-5 py-3 border-t border-[#DFE1E6] bg-[#F4F5F7] flex justify-end gap-2">
                    <button type="button" onClick={() => setEditing(false)}
                      className="text-sm font-semibold text-[#42526E] hover:bg-[#DFE1E6] px-4 py-2 rounded border border-[#DFE1E6] transition">
                      キャンセル
                    </button>
                    <button type="submit" disabled={saving}
                      className="text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                      {saving ? '保存中...' : '変更を保存'}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="px-5 py-5">
                  {ticket!.description
                    ? <MarkdownContent content={ticket!.description} />
                    : <p className="text-sm text-[#A5ADBA] italic">詳細は未入力です。</p>
                  }
                  <dl className="grid grid-cols-3 gap-x-8 gap-y-5 mt-6 pt-5 border-t border-[#F4F5F7]">
                    <Field label="状態">
                      <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${STATUS_COLOR[ticket!.status]}`}>
                        {STATUS_LABEL[ticket!.status]}
                      </span>
                    </Field>
                    <Field label="優先度"><span className="text-[#5E6C84]">中</span></Field>
                    <Field label="カテゴリー">
                      {ticket!.category
                        ? <span className="text-[#172B4D]">{ticket!.category}</span>
                        : <span className="text-[#5E6C84]">未選択</span>}
                    </Field>
                    <Field label="担当者">
                      {ticket!.assignee_id
                        ? <span>{(() => { const m = members.find(m => m.id === ticket!.assignee_id); return m ? (m.nickname ?? m.email.split('@')[0]) : '—' })()}</span>
                        : <span className="text-[#5E6C84]">未選択</span>}
                    </Field>
                    <Field label="開始日"><span className="text-[#5E6C84]">—</span></Field>
                    <Field label="期限日">
                      {ticket!.due_date
                        ? new Date(ticket!.due_date).toLocaleDateString('ja-JP')
                        : <span className="text-[#5E6C84]">—</span>}
                    </Field>
                  </dl>
                </div>
              )}
            </div>

            {/* コメント */}
            <div className="bg-white border border-[#DFE1E6] rounded">
              <div className="px-5 py-3 border-b border-[#DFE1E6] bg-[#F4F5F7] flex items-center gap-2">
                <CommentIcon size={14} className="text-[#5E6C84]" />
                <p className="text-sm font-bold text-[#172B4D]">
                  コメント{comments.length > 0 && <span className="font-normal text-[#5E6C84] ml-1">({comments.length})</span>}
                </p>
              </div>

              {comments.length > 0 && (
                <ul className="divide-y divide-[#F4F5F7]">
                  {comments.map((comment) => (
                    <li key={comment.id} className="px-5 py-4">
                      <div className="flex items-center gap-2 mb-2">
                        <div className="w-7 h-7 rounded-full bg-[#0052CC] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                          {comment.user_email?.[0].toUpperCase()}
                        </div>
                        <span className="text-sm font-semibold text-[#172B4D]">{comment.user_email}</span>
                        <span className="text-xs text-[#5E6C84]">{new Date(comment.created_at).toLocaleString('ja-JP')}</span>
                        {comment.user_id !== user?.id && (
                          <button
                            onClick={() => handleStar(comment)}
                            title="スターを送る"
                            className={`ml-auto text-base leading-none transition ${starredIds.has(comment.id) ? 'text-[#F7B731]' : 'text-[#A5ADBA] hover:text-[#F7B731]'}`}
                          >
                            ★
                          </button>
                        )}
                      </div>
                      <div className="pl-9">
                        <MarkdownContent content={comment.content} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleAddComment} className="px-5 py-4 border-t border-[#F4F5F7]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-bold text-[#172B4D]">コメントを追加</span>
                  <div className="flex text-xs border border-[#DFE1E6] rounded overflow-hidden">
                    <button type="button" onClick={() => setCommentPreview(false)}
                      className={`px-2.5 py-1 transition ${!commentPreview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                      編集
                    </button>
                    <button type="button" onClick={() => setCommentPreview(true)}
                      className={`px-2.5 py-1 transition ${commentPreview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                      プレビュー
                    </button>
                  </div>
                </div>
                {commentPreview ? (
                  <div className={`${inputCls} min-h-[80px] mb-3`}>
                    {newComment
                      ? <MarkdownContent content={newComment} />
                      : <span className="text-[#A5ADBA] italic text-sm">プレビューなし</span>}
                  </div>
                ) : (
                  <MentionTextarea
                    value={newComment}
                    onChange={setNewComment}
                    placeholder="マークダウンで入力... @でメンション"
                    rows={5}
                    members={members}
                    className={inputCls + ' resize-y mb-3'}
                  />
                )}
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#5E6C84]">**太字** *斜体* `コード` ## 見出し - リスト</span>
                  <button
                    type="submit"
                    disabled={submitting || !newComment.trim()}
                    className="text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50"
                  >
                    {submitting ? '投稿中...' : 'コメントを追加'}
                  </button>
                </div>
              </form>
            </div>

          </div>
        </main>
      </div>
    </div>
  )
}