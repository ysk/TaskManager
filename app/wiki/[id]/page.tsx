'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter, useParams } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { MenuIcon, PencilIcon, BookIcon } from '@/components/Icons'
import MarkdownContent from '@/components/MarkdownContent'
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

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

export default function WikiDetailPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [page, setPage]               = useState<WikiPage | null>(null)
  const [loading, setLoading]         = useState(true)
  const [editing, setEditing]         = useState(false)
  const [editTitle, setEditTitle]     = useState('')
  const [editContent, setEditContent] = useState('')
  const [preview, setPreview]         = useState(false)
  const [saving, setSaving]           = useState(false)
  const [deleting, setDeleting]       = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router   = useRouter()
  const params   = useParams<{ id: string }>()
  const supabase = createClient()

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setUser(user)

      const { data } = await supabase
        .from('wiki_pages')
        .select('*')
        .eq('id', params.id)
        .single()

      if (!data) { router.push('/wiki'); return }
      setPage(data)
      setLoading(false)
    }
    init()
  }, [])

  const startEditing = () => {
    if (!page) return
    setEditTitle(page.title)
    setEditContent(page.content ?? '')
    setPreview(false)
    setEditing(true)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!page || !editTitle.trim()) return
    setSaving(true)
    const now = new Date().toISOString()
    const { data, error } = await supabase
      .from('wiki_pages')
      .update({ title: editTitle, content: editContent || null, updated_at: now })
      .eq('id', page.id)
      .select().single()
    if (error) { alert(error.message); setSaving(false); return }
    if (data) { setPage(data); setEditing(false) }
    setSaving(false)
  }

  const handleDelete = async () => {
    if (!page) return
    if (!confirm(`「${page.title}」を削除しますか？この操作は元に戻せません。`)) return
    setDeleting(true)
    const { error } = await supabase.from('wiki_pages').delete().eq('id', page.id)
    if (error) { alert(error.message); setDeleting(false); return }
    router.push('/wiki')
  }

  if (loading || !user) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between gap-2 text-sm">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition flex-shrink-0"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <button onClick={() => router.push('/wiki')} className="text-[#0052CC] hover:underline font-medium flex-shrink-0">
              Wiki
            </button>
            <span className="text-[#A5ADBA] flex-shrink-0">/</span>
            <span className="text-[#5E6C84] truncate">{page!.title}</span>
          </div>
          {user && <NotificationBell user={user} />}
          {user && <UserAvatar user={user} />}
        </header>

        <main className="flex-1 px-4 sm:px-6 py-6 overflow-auto">
          <div className="max-w-4xl">

            {editing ? (
              /* 編集フォーム */
              <form onSubmit={handleUpdate}>
                <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
                  <div className="px-6 py-4 border-b border-[#DFE1E6] bg-[#F4F5F7]">
                    <p className="text-sm font-bold text-[#172B4D]">ページを編集</p>
                  </div>
                  <div className="px-6 py-5 space-y-5">
                    <div>
                      <label className={labelCls}>タイトル <span className="text-[#DE350B]">*</span></label>
                      <input
                        type="text"
                        value={editTitle}
                        onChange={e => setEditTitle(e.target.value)}
                        className={inputCls}
                        required
                        autoFocus
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className={labelCls + ' mb-0'}>本文</label>
                        <div className="flex text-xs border border-[#DFE1E6] rounded overflow-hidden">
                          <button type="button" onClick={() => setPreview(false)}
                            className={`px-2.5 py-1 transition ${!preview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                            編集
                          </button>
                          <button type="button" onClick={() => setPreview(true)}
                            className={`px-2.5 py-1 transition ${preview ? 'bg-[#0052CC] text-white' : 'text-[#5E6C84] hover:bg-[#F4F5F7]'}`}>
                            プレビュー
                          </button>
                        </div>
                      </div>
                      {preview ? (
                        <div className={`${inputCls} min-h-[360px]`}>
                          {editContent
                            ? <MarkdownContent content={editContent} />
                            : <span className="text-[#A5ADBA] italic text-sm">プレビューなし</span>}
                        </div>
                      ) : (
                        <textarea
                          value={editContent}
                          onChange={e => setEditContent(e.target.value)}
                          className={inputCls + ' min-h-[360px] resize-y font-mono text-sm'}
                          placeholder="マークダウンで記述..."
                        />
                      )}
                      <p className="mt-1.5 text-xs text-[#5E6C84]">マークダウン記法が使えます。**太字** *斜体* `コード` ## 見出し</p>
                    </div>
                  </div>
                  <div className="px-6 py-4 border-t border-[#DFE1E6] bg-[#F4F5F7] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleDelete}
                      disabled={deleting}
                      className="text-sm font-semibold text-[#DE350B] hover:bg-[#FFEBE6] px-3 py-1.5 rounded border border-[#DE350B]/30 transition disabled:opacity-50"
                    >
                      {deleting ? '削除中...' : 'ページを削除'}
                    </button>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => setEditing(false)}
                        className="text-sm font-semibold text-[#42526E] hover:bg-[#DFE1E6] px-4 py-2 rounded border border-[#DFE1E6] transition">
                        キャンセル
                      </button>
                      <button type="submit" disabled={saving || !editTitle.trim()}
                        className="text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                        {saving ? '保存中...' : '変更を保存'}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            ) : (
              /* 表示モード */
              <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
                {/* タイトル行 */}
                <div className="px-6 py-4 border-b border-[#DFE1E6] flex items-start justify-between gap-4">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BookIcon size={18} className="text-[#5E6C84] flex-shrink-0" />
                    <h1 className="text-xl font-bold text-[#172B4D] leading-snug">{page!.title}</h1>
                  </div>
                  <button
                    onClick={startEditing}
                    className="flex-shrink-0 flex items-center gap-1.5 text-xs font-semibold text-[#42526E] hover:bg-[#DFE1E6] border border-[#DFE1E6] px-3 py-1.5 rounded transition"
                  >
                    <PencilIcon size={12} />
                    編集
                  </button>
                </div>

                {/* メタ情報 */}
                <div className="px-6 py-2 border-b border-[#F4F5F7] bg-[#FAFBFC] flex items-center gap-4 flex-wrap">
                  <span className="text-xs text-[#5E6C84]">
                    作成: {new Date(page!.created_at).toLocaleDateString('ja-JP')}
                  </span>
                  <span className="text-xs text-[#5E6C84]">
                    更新: {new Date(page!.updated_at).toLocaleDateString('ja-JP')}
                  </span>
                </div>

                {/* 本文 */}
                <div className="px-6 py-6">
                  {page!.content
                    ? <MarkdownContent content={page!.content} />
                    : (
                      <div className="flex flex-col items-center gap-3 py-12 text-center">
                        <p className="text-sm text-[#A5ADBA] italic">本文がありません。</p>
                        <button
                          onClick={startEditing}
                          className="flex items-center gap-1.5 text-sm font-semibold text-[#0052CC] hover:underline"
                        >
                          <PencilIcon size={13} />
                          編集して内容を追加
                        </button>
                      </div>
                    )
                  }
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  )
}
