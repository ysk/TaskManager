'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { MenuIcon } from '@/components/Icons'
import MarkdownContent from '@/components/MarkdownContent'
import { type Category } from '@/lib/categories'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { useProject } from '@/lib/project-context'

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

export default function NewTicket() {
  const [user, setUser]               = useState<User | null>(null)
  const [title, setTitle]             = useState('')
  const [description, setDescription] = useState('')
  const [status, setStatus]           = useState('todo')
  const [dueDate, setDueDate]         = useState('')
  const [category, setCategory]         = useState('')
  const [assigneeId, setAssigneeId]     = useState('')
  const [members, setMembers]           = useState<{id:string;email:string;nickname?:string|null}[]>([])
  const [categoryList, setCategoryList] = useState<Category[]>([])
  const [descPreview, setDescPreview]   = useState(false)
  const [sidebarOpen, setSidebarOpen]   = useState(false)
  const router   = useRouter()
  const supabase = createClient()
  const { currentProject, loadProjects } = useProject()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      loadProjects(user)
      fetch('/api/members').then(r => r.ok ? r.json() : []).then(setMembers)
    })
  }, [])

  useEffect(() => {
    if (!currentProject) { setCategoryList([]); return }
    supabase.from('categories').select('*').eq('project_id', currentProject.id).order('sort_order').then(({ data }) => { if (data) setCategoryList(data) })
  }, [currentProject])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !user || !currentProject) return
    const { data, error } = await supabase.from('tickets')
      .insert({
        title,
        description: description || null,
        status,
        due_date: dueDate || null,
        creator_id: user.id,
        category: category || null,
        assignee_id: assigneeId || null,
        project_id: currentProject.id,
      })
      .select().single()
    if (data) router.push(currentProject ? `/projects/${currentProject.id}` : '/')
    else if (error) alert(error.message)
  }

  if (!user) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col">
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
            <span className="font-semibold text-[#172B4D]">チケットを作成</span>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
            {user && <NotificationBell user={user} />}
            {user && <UserAvatar user={user} />}
          </div>
        </header>

        <main className="flex-1 px-6 py-6 overflow-auto">
          {!currentProject ? (
            <div className="max-w-3xl py-20 text-center">
              <p className="text-sm text-[#5E6C84] mb-2">プロジェクトを選択してください</p>
              <p className="text-xs text-[#A5ADBA]">サイドバーのプロジェクトセレクターから選択または作成できます</p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="max-w-3xl">
              <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
                {/* フォームヘッダー */}
                <div className="px-6 py-4 border-b border-[#DFE1E6]">
                  <h2 className="text-base font-bold text-[#172B4D]">チケットを作成</h2>
                  <p className="text-xs text-[#5E6C84] mt-0.5">プロジェクト: {currentProject.name}</p>
                </div>

                <div className="px-6 py-5 space-y-5">
                  {/* 件名 */}
                  <div>
                    <label className={labelCls}>
                      件名 <span className="text-[#DE350B]">*</span>
                    </label>
                    <input type="text" value={title} onChange={(e) => setTitle(e.target.value)}
                      className={inputCls} placeholder="チケットのタイトルを入力" required />
                  </div>

                  {/* 詳細 */}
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
                        {description
                          ? <MarkdownContent content={description} />
                          : <span className="text-[#A5ADBA] italic text-sm">プレビューなし</span>}
                      </div>
                    ) : (
                      <textarea value={description} onChange={(e) => setDescription(e.target.value)}
                        className={inputCls + ' min-h-[120px] resize-y'} placeholder="マークダウンで入力... **太字** *斜体* ## 見出し" />
                    )}
                  </div>

                  {/* 2カラム */}
                  <div className="grid grid-cols-2 gap-5">
                    <div>
                      <label className={labelCls}>状態</label>
                      <select value={status} onChange={(e) => setStatus(e.target.value)} className={inputCls}>
                        <option value="todo">未対応</option>
                        <option value="in_progress">処理中</option>
                        <option value="done">処理済み</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>優先度</label>
                      <select className={inputCls}>
                        <option>中</option>
                        <option>高</option>
                        <option>低</option>
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>カテゴリー</label>
                      <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
                        <option value="">未選択</option>
                        {categoryList.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>担当者</label>
                      <select value={assigneeId} onChange={(e) => setAssigneeId(e.target.value)} className={inputCls}>
                        <option value="">未選択</option>
                        {members.map(m => (
                          <option key={m.id} value={m.id}>{m.nickname ?? m.email.split('@')[0]}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={labelCls}>期限日</label>
                      <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
                    </div>
                  </div>
                </div>

                {/* フッター */}
                <div className="px-6 py-4 border-t border-[#DFE1E6] bg-[#F4F5F7] flex justify-end gap-2">
                  <button type="button" onClick={() => router.push(currentProject ? `/projects/${currentProject.id}` : '/')}
                    className="text-sm font-semibold text-[#42526E] hover:bg-[#DFE1E6] px-4 py-2 rounded border border-[#DFE1E6] transition">
                    キャンセル
                  </button>
                  <button type="submit"
                    className="text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition">
                    チケットを作成
                  </button>
                </div>
              </div>
            </form>
          )}
        </main>
      </div>
    </div>
  )
}
