'use client'

import { useRouter } from 'next/navigation'
import { User } from '@supabase/supabase-js'
import { useProfile } from '@/lib/profile-context'
import { useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import { SignOutIcon } from '@/components/Icons'

export default function UserAvatar({ user }: { user: User }) {
  const router = useRouter()
  const { displayName, loadProfile, profile } = useProfile()
  const supabase = createClient()

  useEffect(() => {
    if (!profile) loadProfile(user.id)
  }, [user.id])

  const initial = displayName?.[0]?.toUpperCase() ?? '?'

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[#5E6C84] hidden sm:block">
        {displayName} さん
      </span>
      <button
        onClick={() => router.push('/profile')}
        title="個人設定"
        className="w-7 h-7 rounded-full bg-[#0052CC] hover:bg-[#0065FF] flex items-center justify-center text-white text-xs font-bold transition flex-shrink-0"
      >
        {initial}
      </button>
      <button
        onClick={handleSignOut}
        title="ログアウト"
        className="p-1.5 text-[#5E6C84] hover:text-[#DE350B] hover:bg-[#FFEBE6] rounded transition flex-shrink-0"
      >
        <SignOutIcon size={15} />
      </button>
    </div>
  )
}
