'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import { useRouter } from 'next/navigation'
import { IssueOpenIcon } from '@/components/Icons'

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/30 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

export default function Login() {
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [isSignUp, setIsSignUp] = useState(false)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')

  // MFA ステップ
  const [mfaStep, setMfaStep]       = useState(false)
  const [totpCode, setTotpCode]     = useState('')
  const [factorId, setFactorId]     = useState('')
  const [mfaLoading, setMfaLoading] = useState(false)
  const [mfaError, setMfaError]     = useState('')

  const router   = useRouter()
  const supabase = createClient()

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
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

        // MFA が必要か確認
        const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
        if (aal && aal.nextLevel === 'aal2' && aal.nextLevel !== aal.currentLevel) {
          // MFA チャレンジが必要
          const { data: factors } = await supabase.auth.mfa.listFactors()
          const totp = factors?.totp?.[0]
          if (!totp) throw new Error('MFA ファクターが見つかりません')
          setFactorId(totp.id)
          setMfaStep(true)
        } else {
          router.push('/')
          router.refresh()
        }
      }
    } catch (err: any) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const handleMfa = async (e: React.FormEvent) => {
    e.preventDefault()
    setMfaError('')
    setMfaLoading(true)
    try {
      const { error } = await supabase.auth.mfa.challengeAndVerify({
        factorId,
        code: totpCode.trim(),
      })
      if (error) throw error
      router.push('/')
      router.refresh()
    } catch (err: any) {
      setMfaError('コードが正しくありません。再度お試しください。')
      setTotpCode('')
    } finally {
      setMfaLoading(false)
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
            {mfaStep ? '二要素認証' : isSignUp ? 'アカウントを作成' : 'ログイン'}
          </p>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded px-8 py-8">
          {mfaStep ? (
            /* MFA 入力フォーム */
            <form onSubmit={handleMfa} className="space-y-4">
              <p className="text-sm text-[#172B4D]">
                認証アプリに表示されている6桁のコードを入力してください。
              </p>
              <div>
                <label className={labelCls}>ワンタイムパスワード</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={totpCode}
                  onChange={e => { setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setMfaError('') }}
                  placeholder="000000"
                  className={inputCls + ' tracking-widest text-center text-lg'}
                  maxLength={6}
                  autoComplete="one-time-code"
                  autoFocus
                />
              </div>
              {mfaError && <p className="text-xs text-[#DE350B]">{mfaError}</p>}
              <button
                type="submit"
                disabled={mfaLoading || totpCode.length !== 6}
                className="w-full bg-[#0052CC] hover:bg-[#0065FF] text-white text-sm font-semibold py-2 rounded transition disabled:opacity-50"
              >
                {mfaLoading ? '確認中...' : '確認'}
              </button>
              <button
                type="button"
                onClick={() => { setMfaStep(false); setTotpCode(''); setMfaError('') }}
                className="w-full text-sm text-[#5E6C84] hover:underline"
              >
                ← ログイン画面に戻る
              </button>
            </form>
          ) : (
            /* 通常ログイン / サインアップフォーム */
            <form onSubmit={handleAuth} className="space-y-4">
              <div>
                <label className={labelCls}>メールアドレス</label>
                <input
                  type="email"
                  placeholder="user@example.com"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError('') }}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>パスワード</label>
                <input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  className={inputCls}
                  required
                />
              </div>
              {error && <p className="text-xs text-[#DE350B]">{error}</p>}
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-[#0052CC] hover:bg-[#0065FF] text-white text-sm font-semibold py-2 rounded transition disabled:opacity-50"
              >
                {loading ? '処理中...' : isSignUp ? 'アカウントを作成' : 'ログイン'}
              </button>
            </form>
          )}
        </div>

        {!mfaStep && (
          <p className="text-center text-sm text-[#5E6C84] mt-5">
            {isSignUp ? 'すでにアカウントをお持ちですか？' : 'アカウントをお持ちでないですか？'}
            {' '}
            <button onClick={() => setIsSignUp(!isSignUp)} className="text-[#0052CC] hover:underline font-medium">
              {isSignUp ? 'ログイン' : '作成する'}
            </button>
          </p>
        )}
      </div>
    </div>
  )
}
