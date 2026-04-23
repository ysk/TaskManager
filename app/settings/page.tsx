'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { GearIcon, MenuIcon, PlusIcon, TrashIcon, PencilIcon, XIcon, UsersIcon, FolderIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { COLOR_OPTIONS, type Category, type ColorKey } from '@/lib/categories'
import { useProject, type Project } from '@/lib/project-context'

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

type ProjectMember = {
  user_id: string
  role: string
  profile: { id: string; email: string } | null
}

export default function SettingsPage() {
  const [user, setUser]               = useState<User | null>(null)
  const [categories, setCategories]   = useState<Category[]>([])
  const [loading, setLoading]         = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  // カテゴリー追加
  const [adding, setAdding]           = useState(false)
  const [newName, setNewName]         = useState('')
  const [newColor, setNewColor]       = useState<ColorKey>('blue')

  // カテゴリー編集
  const [editingId, setEditingId]     = useState<string | null>(null)
  const [editName, setEditName]       = useState('')
  const [editColor, setEditColor]     = useState<ColorKey>('blue')
  const [saving, setSaving]           = useState(false)

  // カテゴリー並び替え
  const [dragOverId, setDragOverId]   = useState<string | null>(null)

  // プロジェクト作成
  const [newProjectName, setNewProjectName] = useState('')
  const [newProjectKey, setNewProjectKey]   = useState('')
  const [creatingProject, setCreatingProject] = useState(false)
  const [showProjectForm, setShowProjectForm] = useState(false)
  const [deletingId, setDeletingId]   = useState<string | null>(null)
  // キー編集
  const [editingKeyId, setEditingKeyId] = useState<string | null>(null)
  const [editingKeyVal, setEditingKeyVal] = useState('')
  const [savingKey, setSavingKey]       = useState(false)

  // メンバー管理（プロジェクト選択中のみ）
  const [members, setMembers]         = useState<ProjectMember[]>([])
  const [allUsers, setAllUsers]       = useState<{ id: string; email: string }[]>([])
  const [checkedIds, setCheckedIds]   = useState<Set<string>>(new Set())
  const [inviting, setInviting]       = useState(false)
  const [membersLoading, setMembersLoading] = useState(false)

  const router   = useRouter()
  const supabase = createClient()
  const { projects, currentProject, setCurrentProject, loadProjects } = useProject()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      loadProjects()
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (!currentProject) { setMembers([]); setCategories([]); return }
    loadMembers()
    loadCategories(currentProject.id)
  }, [currentProject])

  const loadCategories = async (projectId?: string) => {
    if (!projectId) { setCategories([]); setLoading(false); return }
    const { data } = await supabase.from('categories').select('*').eq('project_id', projectId).order('sort_order', { ascending: true })
    if (data) setCategories(data)
    setLoading(false)
  }

  const loadMembers = async () => {
    if (!currentProject) return
    setMembersLoading(true)
    const [membersRes, usersRes] = await Promise.all([
      fetch(`/api/projects/${currentProject.id}/members`),
      fetch('/api/members'),
    ])
    if (membersRes.ok) {
      setMembers(await membersRes.json())
    } else {
      const err = await membersRes.json().catch(() => ({}))
      console.error('members fetch error', membersRes.status, err)
    }
    if (usersRes.ok) {
      setAllUsers(await usersRes.json())
    } else {
      const err = await usersRes.json().catch(() => ({}))
      console.error('allUsers fetch error', usersRes.status, err)
    }
    setCheckedIds(new Set())
    setMembersLoading(false)
  }

  // ── カテゴリー ──────────────────────────────────────────────────────────

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newName.trim() || !currentProject) return
    setSaving(true)
    const nextOrder = categories.length > 0 ? Math.max(...categories.map(c => c.sort_order)) + 1 : 0
    const { data, error } = await supabase.from('categories').insert({ name: newName.trim(), color: newColor, project_id: currentProject.id, sort_order: nextOrder }).select().single()
    if (error) { alert(error.message); setSaving(false); return }
    if (data) setCategories(prev => [...prev, data])
    setNewName(''); setAdding(false); setSaving(false)
  }

  const startEdit = (cat: Category) => {
    setEditingId(cat.id); setEditName(cat.name); setEditColor(cat.color)
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingId || !editName.trim()) return
    setSaving(true)
    const { data, error } = await supabase.from('categories').update({ name: editName.trim(), color: editColor }).eq('id', editingId).select().single()
    if (error) { alert(error.message); setSaving(false); return }
    if (data) setCategories(prev => prev.map(c => c.id === editingId ? data : c))
    setEditingId(null); setSaving(false)
  }

  const handleDeleteCategory = async (cat: Category) => {
    if (!confirm(`「${cat.name}」を削除しますか？`)) return
    const { error } = await supabase.from('categories').delete().eq('id', cat.id)
    if (error) { alert(error.message); return }
    setCategories(prev => prev.filter(c => c.id !== cat.id))
  }

  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', id)
  }

  const handleDragOver = (e: React.DragEvent, id: string) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
    setDragOverId(id)
  }

  const handleDrop = async (e: React.DragEvent, targetId: string) => {
    e.preventDefault()
    setDragOverId(null)
    const draggedId = e.dataTransfer.getData('text/plain')
    if (!draggedId || draggedId === targetId) return

    const reordered = [...categories]
    const fromIdx = reordered.findIndex(c => c.id === draggedId)
    const toIdx   = reordered.findIndex(c => c.id === targetId)
    if (fromIdx === -1 || toIdx === -1) return

    reordered.splice(toIdx, 0, reordered.splice(fromIdx, 1)[0])
    const updated = reordered.map((c, i) => ({ ...c, sort_order: i }))
    setCategories(updated)

    await Promise.all(
      updated.map(c => supabase.from('categories').update({ sort_order: c.sort_order }).eq('id', c.id))
    )
  }

  // ── プロジェクト ────────────────────────────────────────────────────────

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newProjectName.trim() || !user) return
    setCreatingProject(true)
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newProjectName.trim(), key: newProjectKey.trim() }),
    })
    if (!res.ok) {
      const err = await res.json()
      alert(err.error ?? '作成に失敗しました')
      setCreatingProject(false)
      return
    }
    const created: Project = await res.json()
    await loadProjects(user)
    setCurrentProject(created)
    setNewProjectName(''); setNewProjectKey(''); setShowProjectForm(false); setCreatingProject(false)
  }

  const handleSaveKey = async (projectId: string) => {
    setSavingKey(true)
    const res = await fetch(`/api/projects/${projectId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: editingKeyVal }),
    })
    if (!res.ok) {
      const err = await res.json()
      alert(err.error ?? '保存に失敗しました')
      setSavingKey(false)
      return
    }
    await loadProjects(user ?? undefined)
    setEditingKeyId(null); setSavingKey(false)
  }

  const handleDeleteProject = async (p: Project) => {
    if (!confirm(`「${p.name}」を削除しますか？\nチケットもすべて削除されます。`)) return
    setDeletingId(p.id)
    const res = await fetch(`/api/projects/${p.id}`, { method: 'DELETE' })
    if (!res.ok) {
      const err = await res.json()
      alert(err.error ?? '削除に失敗しました')
      setDeletingId(null)
      return
    }
    if (currentProject?.id === p.id) setCurrentProject(null)
    if (user) await loadProjects(user)
    setDeletingId(null)
  }

  // ── メンバー ────────────────────────────────────────────────────────────

  const handleInvite = async () => {
    if (checkedIds.size === 0 || !currentProject) return
    setInviting(true)
    const res = await fetch(`/api/projects/${currentProject.id}/members`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userIds: [...checkedIds] }),
    })
    if (!res.ok) {
      const err = await res.json()
      alert(err.error ?? '招待に失敗しました')
    }
    await loadMembers()
    setInviting(false)
  }

  const toggleCheck = (id: string) => {
    setCheckedIds(prev => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  }

  const handleRemoveMember = async (userId: string) => {
    if (!currentProject) return
    if (!confirm('このメンバーを削除しますか？')) return
    const res = await fetch(`/api/projects/${currentProject.id}/members`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    })
    if (!res.ok) { const err = await res.json(); alert(err.error ?? '削除に失敗しました'); return }
    setMembers(prev => prev.filter(m => m.user_id !== userId))
  }

  const isOwner = (p: Project) => {
    if (currentProject?.id === p.id) {
      return members.find(m => m.user_id === user?.id)?.role === 'owner'
    }
    return p.owner_id === user?.id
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
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition">
              <MenuIcon size={18} />
            </button>
            <GearIcon size={15} className="text-[#5E6C84]" />
            <h1 className="text-sm font-bold text-[#172B4D]">設定</h1>
          </div>
          {user && <NotificationBell user={user} />}
          {user && <UserAvatar user={user} />}
        </header>

        <main className="flex-1 px-4 sm:px-6 py-6 overflow-auto">
          <div className="max-w-2xl space-y-6">

            {/* ── プロジェクト管理 ────────────────────────────────── */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FolderIcon size={14} className="text-[#5E6C84]" />
                  <div>
                    <h2 className="text-sm font-bold text-[#172B4D]">プロジェクト</h2>
                    <p className="text-xs text-[#5E6C84] mt-0.5">プロジェクトの作成・削除を行います。</p>
                  </div>
                </div>
                {!showProjectForm && (
                  <button
                    onClick={() => setShowProjectForm(true)}
                    className="flex items-center gap-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition"
                  >
                    <PlusIcon size={12} />
                    新規作成
                  </button>
                )}
              </div>

              {/* 新規作成フォーム */}
              {showProjectForm && (
                <div className="px-5 py-3.5 bg-[#F8F9FF] border-b border-[#DFE1E6]">
                  <form onSubmit={handleCreateProject} className="space-y-2">
                    <div className="flex items-center gap-2">
                      <input
                        autoFocus
                        type="text"
                        value={newProjectName}
                        onChange={e => setNewProjectName(e.target.value)}
                        placeholder="プロジェクト名"
                        className="flex-1 px-2.5 py-1.5 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
                        required
                      />
                      <input
                        type="text"
                        value={newProjectKey}
                        onChange={e => setNewProjectKey(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                        placeholder="キー (例: CCOE)"
                        className="w-32 px-2.5 py-1.5 bg-white border border-[#DFE1E6] rounded text-sm font-mono text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition"
                      />
                      <button
                        type="submit"
                        disabled={creatingProject || !newProjectName.trim()}
                        className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50"
                      >
                        {creatingProject ? '作成中...' : '作成'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { setShowProjectForm(false); setNewProjectName(''); setNewProjectKey('') }}
                        className="p-1.5 text-[#5E6C84] hover:bg-[#DFE1E6] rounded transition"
                      >
                        <XIcon size={14} />
                      </button>
                    </div>
                    <p className="text-xs text-[#5E6C84]">キーはチケット番号のプレフィックスになります（例: CCOE-1）。英数字のみ、後から変更可能です。</p>
                  </form>
                </div>
              )}

              {/* プロジェクト一覧 */}
              {projects.length === 0 && !showProjectForm ? (
                <div className="px-5 py-8 text-center text-sm text-[#5E6C84]">
                  プロジェクトがありません。「新規作成」ボタンから作成してください。
                </div>
              ) : (
                <ul className="divide-y divide-[#F4F5F7]">
                  {projects.map(p => (
                    <li key={p.id} className="px-5 py-3 flex items-center gap-3">
                      <div className="w-8 h-8 rounded bg-[#0052CC]/10 flex items-center justify-center flex-shrink-0">
                        <FolderIcon size={14} className="text-[#0052CC]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#172B4D] truncate">{p.name}</p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-xs text-[#5E6C84]">{p.owner_id === user.id ? 'オーナー' : 'メンバー'}</p>
                          {editingKeyId === p.id ? (
                            <form onSubmit={e => { e.preventDefault(); handleSaveKey(p.id) }} className="flex items-center gap-1">
                              <input
                                autoFocus
                                type="text"
                                value={editingKeyVal}
                                onChange={e => setEditingKeyVal(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10))}
                                placeholder="キー"
                                className="w-24 px-1.5 py-0.5 bg-white border border-[#4C9AFF] rounded text-xs font-mono text-[#172B4D] focus:outline-none"
                              />
                              <button type="submit" disabled={savingKey} className="text-[10px] font-semibold bg-[#0052CC] text-white px-2 py-0.5 rounded disabled:opacity-50">保存</button>
                              <button type="button" onClick={() => setEditingKeyId(null)} className="text-[10px] text-[#5E6C84] hover:underline">取消</button>
                            </form>
                          ) : (
                            <button
                              onClick={() => p.owner_id === user.id ? (setEditingKeyId(p.id), setEditingKeyVal(p.key ?? '')) : undefined}
                              className={`text-xs font-mono px-1.5 py-0.5 rounded ${p.key ? 'bg-[#DEEBFF] text-[#0052CC]' : 'bg-[#F4F5F7] text-[#A5ADBA]'} ${p.owner_id === user.id ? 'hover:opacity-70 cursor-pointer' : 'cursor-default'}`}
                              title={p.owner_id === user.id ? 'クリックで編集' : undefined}
                            >
                              {p.key ?? 'キー未設定'}
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => { setCurrentProject(p); router.push('/') }}
                        className="text-xs text-[#0052CC] hover:underline px-2 py-1 rounded hover:bg-[#F4F5F7] transition flex-shrink-0"
                      >
                        開く
                      </button>
                      {p.owner_id === user.id && (
                        <button
                          onClick={() => handleDeleteProject(p)}
                          disabled={deletingId === p.id}
                          className="p-1.5 text-[#A5ADBA] hover:text-[#DE350B] hover:bg-[#FFEBE6] rounded transition flex-shrink-0 disabled:opacity-30"
                          title="削除"
                        >
                          <TrashIcon size={13} />
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* ── プロジェクトメンバー管理 ────────────────────────── */}
            {currentProject && (
              <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#DFE1E6]">
                  <div className="flex items-center gap-2">
                    <UsersIcon size={14} className="text-[#5E6C84]" />
                    <h2 className="text-sm font-bold text-[#172B4D]">メンバー管理</h2>
                  </div>
                  <p className="text-xs text-[#5E6C84] mt-0.5">「{currentProject.name}」のメンバーを管理します。</p>
                </div>

                {membersLoading ? (
                  <div className="px-5 py-4 text-sm text-[#5E6C84]">読み込み中...</div>
                ) : (
                  <ul className="divide-y divide-[#F4F5F7]">
                    {allUsers.map(u => {
                      const member = members.find(m => m.user_id === u.id)
                      const isMember = !!member
                      const owner = member?.role === 'owner'
                      const canRemove = isOwner(currentProject) && isMember && !owner
                      const canCheck = isOwner(currentProject) && !isMember
                      return (
                        <li key={u.id} className="px-5 py-3 flex items-center gap-3">
                          {isOwner(currentProject) ? (
                            <input
                              type="checkbox"
                              checked={isMember || checkedIds.has(u.id)}
                              disabled={isMember}
                              onChange={() => canCheck && toggleCheck(u.id)}
                              className="w-4 h-4 accent-[#0052CC] flex-shrink-0 disabled:opacity-50"
                            />
                          ) : (
                            <div className="w-4 flex-shrink-0" />
                          )}
                          <div className="w-7 h-7 rounded-full bg-[#0052CC] flex items-center justify-center text-white text-xs font-bold flex-shrink-0">
                            {u.email[0]?.toUpperCase() ?? '?'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-[#172B4D] truncate">{u.email}</p>
                            <p className="text-xs text-[#5E6C84]">
                              {owner ? 'オーナー' : isMember ? 'メンバー' : '未参加'}
                            </p>
                          </div>
                          {canRemove && (
                            <button
                              onClick={() => handleRemoveMember(u.id)}
                              className="p-1.5 text-[#A5ADBA] hover:text-[#DE350B] hover:bg-[#FFEBE6] rounded transition flex-shrink-0"
                              title="メンバーを削除"
                            >
                              <TrashIcon size={13} />
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}

                {isOwner(currentProject) && (
                  <div className="px-5 py-3 border-t border-[#DFE1E6] bg-[#F8F9FF] flex items-center justify-between">
                    <p className="text-xs text-[#5E6C84]">
                      {checkedIds.size > 0 ? `${checkedIds.size}人を選択中` : 'チェックしてメンバーを追加'}
                    </p>
                    <button
                      onClick={handleInvite}
                      disabled={inviting || checkedIds.size === 0}
                      className="flex items-center gap-1.5 text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50"
                    >
                      <PlusIcon size={12} />
                      {inviting ? '追加中...' : 'メンバーに追加'}
                    </button>
                  </div>
                )}
              </section>
            )}

            {/* ── カテゴリー設定 ──────────────────────────────────── */}
            {currentProject && <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-[#172B4D]">カテゴリー</h2>
                  <p className="text-xs text-[#5E6C84] mt-0.5">「{currentProject.name}」のカテゴリーを管理します。</p>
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
                  <li
                    key={cat.id}
                    draggable={editingId !== cat.id}
                    onDragStart={e => handleDragStart(e, cat.id)}
                    onDragOver={e => handleDragOver(e, cat.id)}
                    onDragLeave={() => setDragOverId(null)}
                    onDrop={e => handleDrop(e, cat.id)}
                    className={`px-5 py-3 transition-colors ${dragOverId === cat.id ? 'bg-[#DEEBFF]' : ''}`}
                  >
                    {editingId === cat.id ? (
                      <form onSubmit={handleUpdate} className="flex items-center gap-2.5 flex-wrap">
                        <input
                          autoFocus type="text" value={editName} onChange={e => setEditName(e.target.value)}
                          className="px-2.5 py-1.5 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition w-40"
                          required
                        />
                        <div className="flex items-center gap-1.5">
                          {COLOR_OPTIONS.map(opt => (
                            <button key={opt.key} type="button" onClick={() => setEditColor(opt.key as ColorKey)} title={opt.label}
                              className={`w-5 h-5 rounded-full ${opt.dot} transition ring-offset-1 ${editColor === opt.key ? 'ring-2 ring-[#4C9AFF]' : 'hover:ring-2 hover:ring-[#DFE1E6]'}`}
                            />
                          ))}
                        </div>
                        <BadgePreview name={editName} colorKey={editColor} />
                        <div className="flex items-center gap-1.5 ml-auto">
                          <button type="submit" disabled={saving} className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50">保存</button>
                          <button type="button" onClick={() => setEditingId(null)} className="p-1.5 text-[#5E6C84] hover:bg-[#F4F5F7] rounded transition"><XIcon size={14} /></button>
                        </div>
                      </form>
                    ) : (
                      <div className="flex items-center gap-3">
                        <span className="text-[#A5ADBA] cursor-grab active:cursor-grabbing flex-shrink-0" title="ドラッグで並び替え">⠿</span>
                        <ColorDot colorKey={cat.color} />
                        <BadgePreview name={cat.name} colorKey={cat.color} />
                        <span className="text-sm text-[#172B4D] flex-1">{cat.name}</span>
                        <div className="flex items-center gap-1">
                          <button onClick={() => startEdit(cat)} className="p-1.5 text-[#A5ADBA] hover:text-[#5E6C84] hover:bg-[#F4F5F7] rounded transition" title="編集"><PencilIcon size={13} /></button>
                          <button onClick={() => handleDeleteCategory(cat)} className="p-1.5 text-[#A5ADBA] hover:text-[#DE350B] hover:bg-[#FFEBE6] rounded transition" title="削除"><TrashIcon size={13} /></button>
                        </div>
                      </div>
                    )}
                  </li>
                ))}

                {categories.length === 0 && !adding && (
                  <li className="px-5 py-8 text-center text-sm text-[#5E6C84]">カテゴリーがありません。「追加」ボタンから作成してください。</li>
                )}

                {adding && (
                  <li className="px-5 py-3 bg-[#F8F9FF] border-t border-[#DFE1E6]">
                    <form onSubmit={handleAdd} className="flex items-center gap-2.5 flex-wrap">
                      <input
                        autoFocus type="text" value={newName} onChange={e => setNewName(e.target.value)}
                        placeholder="カテゴリー名"
                        className="px-2.5 py-1.5 bg-white border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition w-40"
                        required
                      />
                      <div className="flex items-center gap-1.5">
                        {COLOR_OPTIONS.map(opt => (
                          <button key={opt.key} type="button" onClick={() => setNewColor(opt.key as ColorKey)} title={opt.label}
                            className={`w-5 h-5 rounded-full ${opt.dot} transition ring-offset-1 ${newColor === opt.key ? 'ring-2 ring-[#4C9AFF]' : 'hover:ring-2 hover:ring-[#DFE1E6]'}`}
                          />
                        ))}
                      </div>
                      <BadgePreview name={newName} colorKey={newColor} />
                      <div className="flex items-center gap-1.5 ml-auto">
                        <button type="submit" disabled={saving || !newName.trim()} className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-3 py-1.5 rounded transition disabled:opacity-50">追加</button>
                        <button type="button" onClick={() => setAdding(false)} className="p-1.5 text-[#5E6C84] hover:bg-[#DFE1E6] rounded transition"><XIcon size={14} /></button>
                      </div>
                    </form>
                  </li>
                )}
              </ul>
            </section>}

          </div>
        </main>
      </div>
    </div>
  )
}
