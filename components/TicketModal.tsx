'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'

type Ticket = {
  id: string
  title: string
  description: string | null
  status: 'todo' | 'in_progress' | 'done'
  assignee_id: string | null
  due_date: string | null
  created_at: string
  creator_id: string
}

type Comment = {
  id: string
  content: string
  created_at: string
  user_id: string
  users: {
    email: string
  }
}

type TicketModalProps = {
  ticket: Ticket
  user: User
  onClose: () => void
  onUpdate: (updatedTicket: Ticket) => void
}

export default function TicketModal({ ticket, user, onClose, onUpdate }: TicketModalProps) {
  const [comments, setComments] = useState<Comment[]>([])
  const [newComment, setNewComment] = useState('')
  const [description, setDescription] = useState(ticket.description || '')
  const [dueDate, setDueDate] = useState(ticket.due_date || '')
  const [status, setStatus] = useState(ticket.status)
  const [isEditing, setIsEditing] = useState(false)
  const supabase = createClient()

  // コメント取得
  useEffect(() => {
    fetchComments()
  }, [])

  const fetchComments = async () => {
    const { data } = await supabase
      .from('comments')
      .select(`
        *,
        users:user_id (email)
      `)
      .eq('ticket_id', ticket.id)
      .order('created_at', { ascending: true })
    
    if (data) setComments(data as any)
  }

  // コメント追加
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newComment.trim()) return

    const { data, error } = await supabase
      .from('comments')
      .insert({
        ticket_id: ticket.id,
        user_id: user.id,
        content: newComment
      })
      .select(`
        *,
        users:user_id (email)
      `)
      .single()

    if (data) {
      setComments([...comments, data as any])
      setNewComment('')
    }
  }

  // チケット更新
  const handleUpdate = async () => {
    const { data } = await supabase
      .from('tickets')
      .update({
        description,
        due_date: dueDate || null,
        status
      })
      .eq('id', ticket.id)
      .select()
      .single()

    if (data) {
      onUpdate(data as Ticket)
      setIsEditing(false)
    }
  }

  // 背景クリックで閉じる
  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose()
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
      onClick={handleBackdropClick}
    >
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        {/* ヘッダー */}
        <div className="sticky top-0 bg-white border-b px-6 py-4 flex justify-between items-center">
          <h2 className="text-2xl font-bold text-gray-900">{ticket.title}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        {/* コンテンツ */}
        <div className="p-6 space-y-6">
          {/* ステータスと期日 */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                ステータス
              </label>
              <select
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as any)
                  setIsEditing(true)
                }}
                className="w-full p-2 border border-gray-300 rounded-lg"
              >
                <option value="todo">TODO</option>
                <option value="in_progress">進行中</option>
                <option value="done">完了</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                期日
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => {
                  setDueDate(e.target.value)
                  setIsEditing(true)
                }}
                className="w-full p-2 border border-gray-300 rounded-lg"
              />
            </div>
          </div>

          {/* 説明文 */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              説明
            </label>
            <textarea
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                setIsEditing(true)
              }}
              placeholder="チケットの説明を入力..."
              className="w-full p-3 border border-gray-300 rounded-lg min-h-[120px] focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          {/* 保存ボタン */}
          {isEditing && (
            <button
              onClick={handleUpdate}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition"
            >
              💾 保存
            </button>
          )}

          {/* コメントセクション */}
          <div className="border-t pt-6">
            <h3 className="text-lg font-semibold mb-4">
              💬 コメント ({comments.length})
            </h3>

            {/* コメント一覧 */}
            <div className="space-y-4 mb-4">
              {comments.map((comment) => (
                <div key={comment.id} className="bg-gray-50 rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-sm text-gray-700">
                      {comment.users?.email || '不明なユーザー'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {new Date(comment.created_at).toLocaleString('ja-JP')}
                    </span>
                  </div>
                  <p className="text-gray-900 whitespace-pre-wrap">{comment.content}</p>
                </div>
              ))}
            </div>

            {/* コメント入力 */}
            <form onSubmit={handleAddComment} className="space-y-2">
              <textarea
                value={newComment}
                onChange={(e) => setNewComment(e.target.value)}
                placeholder="コメントを入力..."
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={3}
              />
              <button
                type="submit"
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition"
              >
                ✉️ コメント追加
              </button>
            </form>
          </div>

          {/* メタ情報 */}
          <div className="border-t pt-4 text-sm text-gray-500">
            作成日時: {new Date(ticket.created_at).toLocaleString('ja-JP')}
          </div>
        </div>
      </div>
    </div>
  )
}