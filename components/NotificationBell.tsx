'use client'

import { useEffect, useState, useRef } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'

type Notification = {
  id: string
  ticket_id: string
  actor_id: string
  read: boolean
  created_at: string
  type?: string
  ticket_title?: string
  actor_email?: string
}

function BellIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" className={className} aria-hidden="true">
      <path d="M8 16a2 2 0 0 0 1.985-1.75c.017-.137-.097-.25-.235-.25h-3.5c-.138 0-.252.113-.235.25A2 2 0 0 0 8 16ZM3 5a5 5 0 0 1 10 0v2.947c0 .346.102.683.294.97l1.703 2.556a1.519 1.519 0 0 1-1.253 2.344l-9.488-.001a1.519 1.519 0 0 1-1.253-2.343l1.703-2.556A1.75 1.75 0 0 0 5 7.947V5Z" />
    </svg>
  )
}

export default function NotificationBell({ user }: { user: User }) {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [open, setOpen]                   = useState(false)
  const dropdownRef                       = useRef<HTMLDivElement>(null)
  const supabaseRef                       = useRef(createClient())
  const router   = useRouter()
  const supabase = supabaseRef.current

  const unreadCount = notifications.filter(n => !n.read).length

  const load = async () => {
    // ジョインなしで通知本体だけ取得
    const { data, error } = await supabase
      .from('notifications')
      .select('id, ticket_id, actor_id, read, created_at, type')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(30)

    if (!data) return
    if (data.length === 0) { setNotifications([]); return }

    // チケットタイトルを別途取得
    const ticketIds = [...new Set(data.map((n: any) => n.ticket_id).filter(Boolean))]
    let ticketMap: Record<string, string> = {}
    if (ticketIds.length > 0) {
      const { data: tickets } = await supabase
        .from('tickets')
        .select('id, title')
        .in('id', ticketIds)
      if (tickets) {
        ticketMap = Object.fromEntries(tickets.map((t: any) => [t.id, t.title]))
      }
    }

    // actor のメールを profiles から別途取得
    const actorIds = [...new Set(data.map((n: any) => n.actor_id).filter(Boolean))]
    let actorMap: Record<string, string> = {}
    if (actorIds.length > 0) {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, email')
        .in('id', actorIds)
      if (profiles) {
        actorMap = Object.fromEntries(profiles.map((p: any) => [p.id, p.email]))
      }
    }

    setNotifications(data.map((n: any) => ({
      ...n,
      ticket_title: ticketMap[n.ticket_id] ?? '削除済みチケット',
      actor_email:  actorMap[n.actor_id] ?? '',
    })))
  }

  useEffect(() => {
    load()

    // Realtime で新規通知をリッスン
    const channel = supabase
      .channel('notifications')
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${user.id}`,
      }, () => load())
      .subscribe()

    return () => { supabase.removeChannel(channel) }
  }, [])

  // ドロップダウン外クリックで閉じる
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  const markAllRead = async () => {
    const unreadIds = notifications.filter(n => !n.read).map(n => n.id)
    if (unreadIds.length === 0) return
    await supabase.from('notifications').update({ read: true }).in('id', unreadIds)
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
  }

  const handleClick = async (n: Notification) => {
    if (!n.read) {
      await supabase.from('notifications').update({ read: true }).eq('id', n.id)
      setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x))
    }
    setOpen(false)
    router.push(`/ticket/${n.ticket_id}`)
  }

  const fmt = (d: string) => {
    const diff = Date.now() - new Date(d).getTime()
    const m = Math.floor(diff / 60000)
    if (m < 1) return 'たった今'
    if (m < 60) return `${m}分前`
    const h = Math.floor(m / 60)
    if (h < 24) return `${h}時間前`
    return `${Math.floor(h / 24)}日前`
  }

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => { setOpen(v => !v); if (!open) load() }}
        className="relative p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition"
        aria-label="通知"
      >
        <BellIcon size={16} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 bg-[#DE350B] text-white text-[9px] font-bold rounded-full flex items-center justify-center px-0.5 leading-none">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-80 bg-white border border-[#DFE1E6] rounded shadow-lg z-50 overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2.5 border-b border-[#DFE1E6] bg-[#FAFBFC]">
            <span className="text-xs font-bold text-[#172B4D]">
              通知
              {unreadCount > 0 && (
                <span className="ml-1.5 bg-[#DE350B] text-white text-[9px] font-bold px-1.5 py-px rounded-full">
                  {unreadCount}
                </span>
              )}
            </span>
            {unreadCount > 0 && (
              <button
                onClick={markAllRead}
                className="text-xs text-[#0052CC] hover:underline"
              >
                すべて既読
              </button>
            )}
          </div>

          {notifications.length === 0 ? (
            <div className="py-10 text-center text-sm text-[#5E6C84]">通知はありません</div>
          ) : (
            <ul className="max-h-80 overflow-y-auto divide-y divide-[#F4F5F7]">
              {notifications.map(n => (
                <li key={n.id}>
                  <button
                    onClick={() => handleClick(n)}
                    className={`w-full text-left px-4 py-3 hover:bg-[#F4F5F7] transition-colors flex gap-3 items-start ${!n.read ? 'bg-[#F0F5FF]' : ''}`}
                  >
                    {/* 未読ドット */}
                    <span className={`mt-1.5 w-2 h-2 rounded-full flex-shrink-0 ${!n.read ? 'bg-[#0052CC]' : 'bg-transparent'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-[#172B4D] leading-snug">
                        <span className="font-semibold">{n.actor_email?.split('@')[0]}</span>
                        {n.type === 'star'
                          ? <>{' さんがチケット '}<span className="font-semibold">「{n.ticket_title}」</span>{' のあなたのコメントを確認しました ⭐'}</>
                          : <>{' さんがチケット '}<span className="font-semibold">「{n.ticket_title}」</span>{' であなたをメンションしました'}</>
                        }
                      </p>
                      <span className="text-[10px] text-[#5E6C84] mt-0.5 block">{fmt(n.created_at)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
