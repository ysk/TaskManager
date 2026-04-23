'use client'

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react'

type ProfileData = {
  id: string
  email: string
  nickname: string | null
}

type ProfileContextValue = {
  profile: ProfileData | null
  displayName: string
  loadProfile: (userId: string) => Promise<void>
  setProfile: (p: ProfileData) => void
}

const ProfileContext = createContext<ProfileContextValue | null>(null)

export function ProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<ProfileData | null>(null)

  const loadProfile = useCallback(async (_userId: string) => {
    const res = await fetch('/api/profile')
    if (res.ok) setProfile(await res.json())
  }, [])

  const displayName = profile?.nickname || profile?.email?.split('@')[0] || ''

  return (
    <ProfileContext.Provider value={{ profile, displayName, loadProfile, setProfile }}>
      {children}
    </ProfileContext.Provider>
  )
}

export function useProfile() {
  const ctx = useContext(ProfileContext)
  if (!ctx) throw new Error('useProfile must be used within ProfileProvider')
  return ctx
}
