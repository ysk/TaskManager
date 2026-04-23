import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'

export async function createUserClient() {
  const cookieStore = await cookies()
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { cookies: { getAll: () => cookieStore.getAll() } },
  )
}

export async function getSessionUser() {
  const supabase = await createUserClient()
  const { data: { user } } = await supabase.auth.getUser()
  return user
}
