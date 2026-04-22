import { SupabaseClient } from '@supabase/supabase-js'

type Member = { id: string; email: string }

export async function insertMentionNotifications(
  supabase: SupabaseClient,
  text: string,
  members: Member[],
  actorId: string,
  ticketId: string,
) {
  const handles = [...new Set((text.match(/@(\w+)/g) ?? []).map(m => m.slice(1)))]
  if (handles.length === 0) return

  const targets = members.filter(m => {
    const handle = m.email.split('@')[0]
    return handles.includes(handle) && m.id !== actorId
  })
  if (targets.length === 0) return

  await supabase.from('notifications').insert(
    targets.map(t => ({
      user_id: t.id,
      actor_id: actorId,
      ticket_id: ticketId,
      read: false,
    }))
  )
}
