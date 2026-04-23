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

  const { text, members, ticketId, ticketTitle } = await request.json() as {
    text: string
    members: { id: string; email: string; nickname?: string | null }[]
    ticketId: string
    ticketTitle: string
  }

  const handles = [...new Set((text.match(/@(\S+)/g) ?? []).map((m: string) => m.slice(1)))]
  if (handles.length === 0) return NextResponse.json({ sent: 0 })

  const targets = members.filter(m => {
    const handle = (m.nickname ?? m.email.split('@')[0]).toLowerCase()
    return handles.map(h => h.toLowerCase()).includes(handle) && m.id !== actor.id
  })
  if (targets.length === 0) return NextResponse.json({ sent: 0 })

  const admin = serviceClient()

  // DB 通知を INSERT
  await admin.from('notifications').insert(
    targets.map(t => ({
      user_id: t.id,
      actor_id: actor.id,
      ticket_id: ticketId,
      read: false,
    }))
  )

  // メール送信
  const actorName = actor.email?.split('@')[0] ?? actor.email
  const ticketUrl = `${APP_URL}/ticket/${ticketId}`

  await Promise.all(
    targets.map(t =>
      resend.emails.send({
        from: 'TaskManager <onboarding@resend.dev>',
        to: t.email,
        subject: `${actorName} さんがチケット「${ticketTitle}」であなたをメンションしました`,
        html: `
<p>${actorName} さんがチケット「<strong>${ticketTitle}</strong>」のコメントであなたをメンションしました。</p>
<p><a href="${ticketUrl}">チケットを確認する</a></p>
<hr>
<p style="color:#888;font-size:12px;">このメールは TaskManager から自動送信されています。</p>
        `.trim(),
      })
    )
  )

  return NextResponse.json({ sent: targets.length })
}
