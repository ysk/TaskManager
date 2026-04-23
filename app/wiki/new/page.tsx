'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { MenuIcon } from '@/components/Icons'
import MarkdownContent from '@/components/MarkdownContent'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

export default function NewWikiPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [title, setTitle]             = useState('')
  const [content, setContent]         = useState('')
  const [preview, setPreview]         = useState(false)
  const [saving, setSaving]           = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const router   = useRouter()
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
    })
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!title.trim() || !user) return
    setSaving(true)
    const now = new Date().toISOString()
    const { data, error } = await supabase
      .from('wiki_pages')
      .insert({ title, content: content || null, creator_id: user.id, created_at: now, updated_at: now })
      .select().single()
    if (data) router.push(`/wiki/${data.id}`)
    else { alert(error?.message); setSaving(false) }
  }

  if (!user) return (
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
            <span className="font-semibold text-[#172B4D]">新しいページを作成</span>
          </div>
          {user && <NotificationBell user={user} />}
          {user && <UserAvatar user={user} />}
        </header>

        <main className="flex-1 px-6 py-6 overflow-auto">
          <form onSubmit={handleSubmit} className="max-w-4xl">
            <div className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-6 py-4 border-b border-[#DFE1E6]">
                <h2 className="text-base font-bold text-[#172B4D]">新しいページを作成</h2>
              </div>

              <div className="px-6 py-5 space-y-5">
                <div>
                  <label className={labelCls}>タイトル <span className="text-[#DE350B]">*</span></label>
                  <input
                    type="text"
                    value={title}
                    onChange={e => setTitle(e.target.value)}
                    className={inputCls}
                    placeholder="ページタイトルを入力"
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
                      {content
                        ? <MarkdownContent content={content} />
                        : <span className="text-[#A5ADBA] italic text-sm">プレビューなし</span>}
                    </div>
                  ) : (
                    <textarea
                      value={content}
                      onChange={e => setContent(e.target.value)}
                      className={inputCls + ' min-h-[360px] resize-y font-mono text-sm'}
                      placeholder={'# 見出し\n\n本文をマークダウンで記述します。\n\n## セクション\n\n- リスト項目\n- **太字** *斜体* `コード`\n\n```\nコードブロック\n```'}
                    />
                  )}
                  <p className="mt-1.5 text-xs text-[#5E6C84]">マークダウン記法が使えます。**太字** *斜体* `コード` ## 見出し</p>
                </div>
              </div>

              <div className="px-6 py-4 border-t border-[#DFE1E6] bg-[#F4F5F7] flex justify-end gap-2">
                <button type="button" onClick={() => router.push('/wiki')}
                  className="text-sm font-semibold text-[#42526E] hover:bg-[#DFE1E6] px-4 py-2 rounded border border-[#DFE1E6] transition">
                  キャンセル
                </button>
                <button type="submit" disabled={saving || !title.trim()}
                  className="text-sm font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                  {saving ? '保存中...' : 'ページを作成'}
                </button>
              </div>
            </div>
          </form>
        </main>
      </div>
    </div>
  )
}
