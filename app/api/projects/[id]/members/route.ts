import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/supabase-server'

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

async function isProjectMember(supabase: ReturnType<typeof serviceClient>, projectId: string, userId: string) {
  const { data } = await supabase
    .from('project_members')
    .select('id')
    .eq('project_id', projectId)
    .eq('user_id', userId)
    .maybeSingle()
  return !!data
}

// プロジェクトメンバー一覧
export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = serviceClient()
  if (!await isProjectMember(admin, projectId, user.id)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  }

  const { data, error } = await admin
    .from('project_members')
    .select('user_id, role')
    .eq('project_id', projectId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // profiles を別途取得してマージ
  const userIds = (data ?? []).map(r => r.user_id)
  const { data: profiles } = await admin
    .from('profiles')
    .select('id, email, nickname')
    .in('id', userIds)

  const profileMap = new Map((profiles ?? []).map(p => [p.id, p]))
  const result = (data ?? []).map(row => ({
    ...row,
    profile: profileMap.get(row.user_id) ?? { id: row.user_id, email: '', nickname: null },
  }))

  return NextResponse.json(result)
}

// メンバー追加（他ユーザーの project_members を操作するためサービスロール使用）
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = serviceClient()

  const { data: membership } = await admin
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership || membership.role !== 'owner') {
    return NextResponse.json({ error: 'プロジェクトオーナーのみメンバーを招待できます' }, { status: 403 })
  }

  const body = await request.json()
  let userIds: string[] = []

  if (Array.isArray(body.userIds) && body.userIds.length > 0) {
    userIds = body.userIds
  } else if (body.email?.trim()) {
    const { data: profile } = await admin
      .from('profiles')
      .select('id')
      .eq('email', body.email.trim().toLowerCase())
      .maybeSingle()
    if (!profile) return NextResponse.json({ error: 'そのメールアドレスのユーザーが見つかりません' }, { status: 404 })
    userIds = [profile.id]
  } else {
    return NextResponse.json({ error: 'userIds または email は必須です' }, { status: 400 })
  }

  const newIds: string[] = []
  for (const uid of userIds) {
    if (!await isProjectMember(admin, projectId, uid)) newIds.push(uid)
  }
  if (newIds.length === 0) return NextResponse.json({ added: 0 })

  const { error: mErr } = await admin
    .from('project_members')
    .insert(newIds.map(uid => ({ project_id: projectId, user_id: uid, role: 'member' })))

  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 })
  return NextResponse.json({ added: newIds.length }, { status: 201 })
}

// メンバー除名（他ユーザーの project_members を操作するためサービスロール使用）
export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: projectId } = await params
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = serviceClient()

  const { data: membership } = await admin
    .from('project_members')
    .select('role')
    .eq('project_id', projectId)
    .eq('user_id', user.id)
    .maybeSingle()

  if (!membership || membership.role !== 'owner') {
    return NextResponse.json({ error: 'プロジェクトオーナーのみメンバーを削除できます' }, { status: 403 })
  }

  const { userId } = await request.json()
  if (userId === user.id) {
    return NextResponse.json({ error: 'オーナー自身は削除できません' }, { status: 400 })
  }

  const { error } = await admin
    .from('project_members')
    .delete()
    .eq('project_id', projectId)
    .eq('user_id', userId)

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
