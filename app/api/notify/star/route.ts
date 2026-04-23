import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/supabase-server'
import { Resend } from 'resend'

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

const resend = new Resend(process.env.RESEND_API_KEY)
const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000'

export async function POST(request: NextRequest) {
  const actor = await getSessionUser()
  if (!actor) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { commentId, commentUserId, commentUserEmail, ticketId, ticketTitle } = await request.json() as {
    commentId: string
    commentUserId: string
    commentUserEmail: string
    ticketId: string
    ticketTitle: string
  }

  // 自分のコメントには送らない
  if (commentUserId === actor.id) return NextResponse.json({ sent: 0 })

  const admin = serviceClient()

  // 同じコメントへの星通知が既にあれば重複送信しない
  const { data: existing } = await admin
    .from('notifications')
    .select('id')
    .eq('user_id', commentUserId)
    .eq('actor_id', actor.id)
    .eq('comment_id', commentId)
    .eq('type', 'star')
    .maybeSingle()

  if (existing) return NextResponse.json({ sent: 0, duplicate: true })

  await admin.from('notifications').insert({
    user_id: commentUserId,
    actor_id: actor.id,
    ticket_id: ticketId,
    comment_id: commentId,
    type: 'star',
    read: false,
  })

  // メール送信
  const actorName = actor.email?.split('@')[0] ?? actor.email
  const ticketUrl = `${APP_URL}/ticket/${ticketId}`

  await resend.emails.send({
    from: 'TaskManager <onboarding@resend.dev>',
    to: commentUserEmail,
    subject: `${actorName} さんがチケット「${ticketTitle}」のコメントにスターを付けました`,
    html: `
<p>${actorName} さんがチケット「<strong>${ticketTitle}</strong>」のあなたのコメントを確認しました ⭐</p>
<p><a href="${ticketUrl}">チケットを確認する</a></p>
<hr>
<p style="color:#888;font-size:12px;">このメールは TaskManager から自動送信されています。</p>
    `.trim(),
  })

  return NextResponse.json({ sent: 1 })
}
