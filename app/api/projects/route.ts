import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { getSessionUser } from '@/lib/supabase-server'
import { DEFAULT_CATEGORIES } from '@/lib/categories'

function serviceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
  )
}

export async function GET() {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const admin = serviceClient()
  const { data, error } = await admin
    .from('project_members')
    .select('project:projects(*)')
    .eq('user_id', user.id)
    .order('created_at', { referencedTable: 'projects', ascending: false })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  const projects = (data ?? []).map((r: any) => r.project).filter(Boolean)
  return NextResponse.json(projects)
}

export async function POST(request: NextRequest) {
  const user = await getSessionUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const { name, key } = await request.json()
  if (!name?.trim()) return NextResponse.json({ error: 'プロジェクト名は必須です' }, { status: 400 })

  const projectKey = key?.trim().toUpperCase().replace(/[^A-Z0-9]/g, '') || null

  // project INSERT → project_members INSERT → categories INSERT は
  // 複数テーブルへの連鎖書き込みのためサービスロールを使用
  const admin = serviceClient()

  const { data: project, error: pErr } = await admin
    .from('projects')
    .insert({ name: name.trim(), key: projectKey, owner_id: user.id })
    .select()
    .single()

  if (pErr) return NextResponse.json({ error: pErr.message }, { status: 500 })

  const { error: mErr } = await admin
    .from('project_members')
    .insert({ project_id: project.id, user_id: user.id, role: 'owner' })

  if (mErr) return NextResponse.json({ error: mErr.message }, { status: 500 })

  await admin.from('categories').insert(
    DEFAULT_CATEGORIES.map(c => ({ ...c, project_id: project.id }))
  )

  return NextResponse.json(project, { status: 201 })
}
