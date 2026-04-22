'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { GearIcon, MenuIcon, PlusIcon, TrashIcon, PencilIcon, XIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import { COLOR_OPTIONS, type Category, type ColorKey } from '@/lib/categories'

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'

function ColorDot({ colorKey }: { colorKey: string }) {
  const opt = COLOR_OPTIONS.find(c => c.key === colorKey)
  return <span className={`inline-block w-3 h-3 rounded-full flex-shrink-0 ${opt?.dot ?? 'bg-[#5E6C84]'}`} />
}

function BadgePreview({ name, colorKey }: { name: string; colorKey: string }) {
  const opt = COLOR_OPTIONS.find(c => c.key === colorKey)
  return (
    <span className={`inline-block text-xs font-semibold px-2 py-0.5 rounded ${opt?.badge ?? 'bg-[#F4F5F7] text-[#5E6C84]'}`}>
      {name || 'プレビュー'}
    </span>
  )
}

export default function SettingsPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [categories, setCategories]   = useState<Category[]>([])
  const [loading, setLoading]         = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // 新規追加フォーム
  const [adding, setAdding]           = useState(false)
  const [newName, setNewName]         = useState('')
  const [newColor, setNewColor]       = useState<ColorKey>('blue')

  // 編集
  const [editingId, setEditingId]     = useState<string | null>(null)
  const [editName, setEditName]       = useState('')
  const [editColor, setEditColor]     = useState<ColorKey>('blue')

  const [saving, setSaving]           = useState(false)

  const router   = useRouter()
  const supabase = createClient()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      loadCategories()
    })
  }, [])

  const loadCategories = async () => {
    const { data } = await supabase
      .from('categories')
      .select('*')
      .order('created_at', { ascending: true })
    if (data) setCategories(data)
    setLoading(false)
  }

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim()) return
    setSaving(true)
    const { data, error } = await supabase
      .from('categories')
      .insert({ name: newName.trim(), color: newColor })
      .select().single()
    if (error) { alert(error.message); setSaving(false); return }
    if (data) setCategories(prev => [...prev, data])
    setNewName(''); setAdding(false)
    setSaving(false)
  }

  const startEdit = (cat: Category) => {
    setEditingId(cat.id)
    setEditName(cat.name)
    setEditColor(cat.color)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId || !editName.trim()) return
    setSaving(true)
    const { data, error } = await supabase
      .from('categories')
      .update({ name: editName.trim(), color: editColor })
      .eq('id', editingId)
      .select().single()
    if (error) { alert(error.message); setSaving(false); return }
    if (data) setCategories(prev => prev.map(c => c.id === editingId ? data : c))
    setEditingId(null)
    setSaving(false)
  }

  const handleDelete = async (cat: Category) => {
    if (!confirm(`「${cat.name}」を削除しますか？`)) return
    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (error) { alert(error.message); return }
    setCategories(prev => prev.filter(c => c.id !== cat.id))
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
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
              aria-label="メニューを開く"
            >
              <MenuIcon size={18} />
            </button>
            <GearIcon size={15} className="text-[#5E6C84]" />
            <h1 className="text-sm font-bold text-[#172B4D]">設定</h1>
          </div>
          {user && <NotificationBell user={user} />}
        </header>

        <main className="flex-1 px-4 sm:px-6 py-6 overflow-auto">
          <div className="max-w-2xl space-y-6">

            {/* カテゴリー設定 */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">カテゴリー</h2>
                  <p className="text-xs text-[#5E6C84] mt-0.5">チケットに設定できるカテゴリーを管理します。</p>
                </div>
                {!adding && (
                  <button
                    onClick={() => { setAdding(true); setNewName(''); setNewColor('blue') }}
                    className="flex items-center gap-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition"
                  >
                    <PlusIcon size={12} />
                    追加
                  </button>
                )}
              </div>

              <ul className="divide-y divide-[#F4F5F7]">
                {categories.map(cat => (
                  <li key={cat.id} className="px-5 py-3">
                    {editingId === cat.id ? (
                      <form onSubmit={handleUpdate} className="flex items-center gap-2.5 flex-wrap">
                        <input
                          autoFocus
                          type="text"
                          value={editName}
                          onChange={e => setEditName(e.target.value)}
                          className="px-2.5 py-1.5 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition w-40"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          {COLOR_OPTIONS.map(opt => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => setEditColor(opt.key as ColorKey)}
                              title={opt.label}
                              className={`w-5 h-5 rounded-full ${opt.dot} transition ring-offset-1 ${editColor === opt.key ? 'ring-2 ring-[#4C9AFF]' : 'hover:ring-2 hover:ring-[#DFE1E6]'}`}
                            />
                          ))}
                        </div>
                        <BadgePreview name={editName} colorKey={editColor} />
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button type="submit" disabled={saving}
                            className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50">
                            保存
                          </button>
                          <button type="button" onClick={() => setEditingId(null)}
                            className="p-1.5 text-[#5E6C84] hover:bg-[#F4F5F7] rounded transition">
                            <XIcon size={14} />
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-center gap-3">
                        <ColorDot colorKey={cat.color} />
                        <BadgePreview name={cat.name} colorKey={cat.color} />
                        <span className="text-sm text-[#172B4D] flex-1">{cat.name}</span>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => startEdit(cat)}
                            className="p-1.5 text-[#A5ADBA] hover:text-[#5E6C84] hover:bg-[#F4F5F7] rounded transition"
                            title="編集"
                          >
                            <PencilIcon size={13} />
                          </button>
                          <button
                            onClick={() => handleDelete(cat)}
                            className="p-1.5 text-[#A5ADBA] hover:text-[#DE350B] hover:bg-[#FFEBE6] rounded transition"
                            title="削除"
                          >
                            <TrashIcon size={13} />
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}

                {categories.length === 0 && !adding && (
                  <li className="px-5 py-8 text-center text-sm text-[#5E6C84]">
                    カテゴリーがありません。「追加」ボタンから作成してください。
                  </li>
                )}

                {/* 新規追加フォーム */}
                {adding && (
                  <li className="px-5 py-3 bg-[#F8F9FF] border-t border-[#DFE1E6]">
                    <form onSubmit={handleAdd} className="flex items-center gap-2.5 flex-wrap">
                      <input
                        autoFocus
                        type="text"
                        value={newName}
                        onChange={e => setNewName(e.target.value)}
                        placeholder="カテゴリー名"
                        className="px-2.5 py-1.5 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition w-40"
                        required
                      />
                      <div className="flex items-center gap-1.5">
                        {COLOR_OPTIONS.map(opt => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setNewColor(opt.key as ColorKey)}
                            title={opt.label}
                            className={`w-5 h-5 rounded-full ${opt.dot} transition ring-offset-1 ${newColor === opt.key ? 'ring-2 ring-[#4C9AFF]' : 'hover:ring-2 hover:ring-[#DFE1E6]'}`}
                          />
                        ))}
                      </div>
                      <BadgePreview name={newName} colorKey={newColor} />
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button type="submit" disabled={saving || !newName.trim()}
                          className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50">
                          追加
                        </button>
                        <button type="button" onClick={() => setAdding(false)}
                          className="p-1.5 text-[#5E6C84] hover:bg-[#DFE1E6] rounded transition">
                          <XIcon size={14} />
                        </button>
                      </div>
                    </form>
                  </li>
                )}
              </ul>
            </section>

          </div>
        </main>
      </div>
    </div>
  )
}
