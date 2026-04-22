'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { IssueOpenIcon } from '@/components/Icons'

export default function Login() {
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading]   = useState(false)
  const router   = useRouter()
  const supabase = createClient()

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      if (isSignUp) {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${window.location.origin}/` },
        })
        if (error) throw error
        alert('確認メールを送信しました。メールをご確認ください。')
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        router.push('/')
        router.refresh()
      }
    } catch (error: any) {
      alert(error.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7] px-4">
      <div className="w-full max-w-sm">
        {/* ロゴ */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-12 h-12 bg-[#0052CC] rounded mb-3">
            <IssueOpenIcon size={22} className="text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[#172B4D]">TaskManager</h1>
          <p className="text-sm text-[#5E6C84] mt-1">
            {isSignUp ? 'アカウントを作成' : 'ログイン'}
          </p>
        </div>

        {/* フォーム */}
        <div className="bg-white border border-[#DFE1E6] rounded px-8 py-8">
          <form onSubmit={handleAuth} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#172B4D] mb-1.5">
                メールアドレス
              </label>
              <input
                type="email"
                placeholder="user@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/30 transition"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#172B4D] mb-1.5">
                パスワード
              </label>
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/30 transition"
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#0052CC] hover:bg-[#0065FF] text-white text-sm font-semibold py-2 rounded transition disabled:opacity-50"
            >
              {loading ? '処理中...' : (isSignUp ? 'アカウントを作成' : 'ログイン')}
            </button>
          </form>
        </div>

        {/* トグル */}
        <p className="text-center text-sm text-[#5E6C84] mt-5">
          {isSignUp ? 'すでにアカウントをお持ちですか？' : 'アカウントをお持ちでないですか？'}
          {' '}
          <button onClick={() => setIsSignUp(!isSignUp)} className="text-[#0052CC] hover:underline font-medium">
            {isSignUp ? 'ログイン' : '作成する'}
          </button>
        </p>
      </div>
    </div>
  )
}
