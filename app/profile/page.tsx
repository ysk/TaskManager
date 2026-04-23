'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase'
import { User } from '@supabase/supabase-js'
import { useRouter } from 'next/navigation'
import Sidebar from '@/components/Sidebar'
import { MenuIcon, GearIcon } from '@/components/Icons'
import NotificationBell from '@/components/NotificationBell'
import UserAvatar from '@/components/UserAvatar'
import { useProfile } from '@/lib/profile-context'

const inputCls = 'w-full px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded text-sm text-[#172B4D] placeholder-[#A5ADBA] focus:outline-none focus:bg-white focus:border-[#4C9AFF] focus:ring-2 focus:ring-[#4C9AFF]/20 transition'
const labelCls = 'block text-xs font-bold text-[#172B4D] mb-1.5'

type MfaFactor = { id: string; friendly_name?: string; status: string }
type EnrollState = { factorId: string; qrCode: string; secret: string } | null

export default function ProfilePage() {
  const [user, setUser]               = useState<User | null>(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading]         = useState(true)

  // ニックネーム
  const [nickname, setNickname]       = useState('')
  const [savingNick, setSavingNick]   = useState(false)
  const [nickSaved, setNickSaved]     = useState(false)

  // パスワード変更
  const [newPassword, setNewPassword]         = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [savingPass, setSavingPass]           = useState(false)
  const [passError, setPassError]             = useState('')
  const [passSaved, setPassSaved]             = useState(false)

  // MFA
  const [mfaFactors, setMfaFactors]   = useState<MfaFactor[]>([])
  const [enrollState, setEnrollState] = useState<EnrollState>(null)
  const [totpCode, setTotpCode]       = useState('')
  const [mfaLoading, setMfaLoading]   = useState(false)
  const [mfaError, setMfaError]       = useState('')
  const [mfaSaved, setMfaSaved]       = useState(false)

  const router   = useRouter()
  const supabase = createClient()
  const { profile, loadProfile, setProfile, displayName } = useProfile()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) { router.push('/login'); return }
      setUser(user)
      loadProfile(user.id)
      loadMfaFactors()
      setLoading(false)
    })
  }, [])

  useEffect(() => {
    if (profile) setNickname(profile.nickname ?? '')
  }, [profile])

  const loadMfaFactors = async () => {
    const { data, error } = await supabase.auth.mfa.listFactors()
    if (error || !data) return
    setMfaFactors(data.totp)
  }

  const handleSaveNickname = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) return
    setSavingNick(true)
    const res = await fetch('/api/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nickname }),
    })
    if (!res.ok) { const e = await res.json(); alert(e.error ?? '保存に失敗しました'); setSavingNick(false); return }
    setProfile(await res.json())
    setSavingNick(false)
    setNickSaved(true)
    setTimeout(() => setNickSaved(false), 2000)
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPassError('')
    if (newPassword.length < 6) { setPassError('パスワードは6文字以上で入力してください'); return }
    if (newPassword !== confirmPassword) { setPassError('パスワードが一致しません'); return }
    setSavingPass(true)
    const { error } = await supabase.auth.updateUser({ password: newPassword })
    if (error) { setPassError(error.message); setSavingPass(false); return }
    setNewPassword(''); setConfirmPassword('')
    setSavingPass(false)
    setPassSaved(true)
    setTimeout(() => setPassSaved(false), 2000)
  }

  // MFA 有効化開始: QRコードを表示
  const handleStartEnroll = async () => {
    setMfaLoading(true)
    setMfaError('')
    const { data, error } = await supabase.auth.mfa.enroll({ factorType: 'totp' })
    setMfaLoading(false)
    if (error || !data) { setMfaError(error?.message ?? '失敗しました'); return }
    setEnrollState({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    })
  }

  // MFA 有効化確認: コードを検証
  const handleVerifyEnroll = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!enrollState) return
    setMfaLoading(true)
    setMfaError('')
    const { error } = await supabase.auth.mfa.challengeAndVerify({
      factorId: enrollState.factorId,
      code: totpCode.trim(),
    })
    setMfaLoading(false)
    if (error) { setMfaError('コードが正しくありません。再度お試しください。'); return }
    setEnrollState(null)
    setTotpCode('')
    setMfaSaved(true)
    setTimeout(() => setMfaSaved(false), 3000)
    await loadMfaFactors()
  }

  // MFA 無効化
  const handleUnenroll = async (factorId: string) => {
    if (!confirm('MFAを無効にしますか？')) return
    setMfaLoading(true)
    setMfaError('')
    const { error } = await supabase.auth.mfa.unenroll({ factorId })
    setMfaLoading(false)
    if (error) { setMfaError(error.message); return }
    await loadMfaFactors()
  }

  // 登録途中のキャンセル（未確認のファクターを削除）
  const handleCancelEnroll = async () => {
    if (enrollState) {
      await supabase.auth.mfa.unenroll({ factorId: enrollState.factorId })
    }
    setEnrollState(null)
    setTotpCode('')
    setMfaError('')
  }

  const isEnabled = mfaFactors.some(f => f.status === 'verified')

  if (loading || !user) return (
    <div className="min-h-screen flex items-center justify-center bg-[#F4F5F7]">
      <span className="text-sm text-[#5E6C84]">読み込み中...</span>
    </div>
  )

  return (
    <div className="min-h-screen bg-[#F4F5F7] flex">
      <Sidebar user={user} open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-white border-b border-[#DFE1E6] px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="md:hidden p-1.5 text-[#5E6C84] hover:text-[#172B4D] hover:bg-[#F4F5F7] rounded transition">
              <MenuIcon size={18} />
            </button>
            <GearIcon size={15} className="text-[#5E6C84]" />
            <h1 className="text-sm font-bold text-[#172B4D]">個人設定</h1>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell user={user} />
            <UserAvatar user={user} />
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 py-6 overflow-auto">
          <div className="max-w-lg space-y-6">

            {/* アカウント情報 */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6]">
                <h2 className="text-sm font-bold text-[#172B4D]">アカウント情報</h2>
              </div>
              <div className="px-5 py-4 space-y-4">
                <div>
                  <p className={labelCls}>メールアドレス</p>
                  <p className="text-sm text-[#172B4D] px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded">{user.email}</p>
                </div>
                <div>
                  <p className={labelCls}>表示名</p>
                  <p className="text-sm text-[#5E6C84] px-3 py-2 bg-[#F4F5F7] border border-[#DFE1E6] rounded">{displayName}</p>
                </div>
              </div>
            </section>

            {/* ニックネーム */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6]">
                <h2 className="text-sm font-bold text-[#172B4D]">ニックネーム</h2>
                <p className="text-xs text-[#5E6C84] mt-0.5">設定すると、メールアドレスの代わりに各画面に表示されます。</p>
              </div>
              <form onSubmit={handleSaveNickname} className="px-5 py-4 space-y-3">
                <div>
                  <label className={labelCls}>ニックネーム</label>
                  <input type="text" value={nickname} onChange={e => setNickname(e.target.value)}
                    placeholder="例: たろう" maxLength={30} className={inputCls} />
                </div>
                <div className="flex items-center gap-3">
                  <button type="submit" disabled={savingNick}
                    className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                    {savingNick ? '保存中...' : '保存'}
                  </button>
                  {nickSaved && <span className="text-xs text-[#006644]">保存しました</span>}
                </div>
              </form>
            </section>

            {/* パスワード変更 */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6]">
                <h2 className="text-sm font-bold text-[#172B4D]">パスワード変更</h2>
              </div>
              <form onSubmit={handleChangePassword} className="px-5 py-4 space-y-3">
                <div>
                  <label className={labelCls}>新しいパスワード</label>
                  <input type="password" value={newPassword}
                    onChange={e => { setNewPassword(e.target.value); setPassError('') }}
                    placeholder="6文字以上" className={inputCls} autoComplete="new-password" />
                </div>
                <div>
                  <label className={labelCls}>新しいパスワード（確認）</label>
                  <input type="password" value={confirmPassword}
                    onChange={e => { setConfirmPassword(e.target.value); setPassError('') }}
                    placeholder="もう一度入力" className={inputCls} autoComplete="new-password" />
                </div>
                {passError && <p className="text-xs text-[#DE350B]">{passError}</p>}
                <div className="flex items-center gap-3">
                  <button type="submit" disabled={savingPass || !newPassword || !confirmPassword}
                    className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                    {savingPass ? '変更中...' : 'パスワードを変更'}
                  </button>
                  {passSaved && <span className="text-xs text-[#006644]">変更しました</span>}
                </div>
              </form>
            </section>

            {/* 二要素認証 (MFA) */}
            <section className="bg-white border border-[#DFE1E6] rounded overflow-hidden">
              <div className="px-5 py-3.5 border-b border-[#DFE1E6]">
                <h2 className="text-sm font-bold text-[#172B4D]">二要素認証 (MFA)</h2>
                <p className="text-xs text-[#5E6C84] mt-0.5">認証アプリを使った2段階認証でアカウントを保護します。</p>
              </div>

              <div className="px-5 py-4 space-y-4">

                {/* 現在の状態 */}
                <div className="flex items-center gap-2">
                  <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-1 rounded-full ${isEnabled ? 'bg-[#E3FCEF] text-[#006644]' : 'bg-[#F4F5F7] text-[#5E6C84]'}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${isEnabled ? 'bg-[#006644]' : 'bg-[#A5ADBA]'}`} />
                    {isEnabled ? '有効' : '無効'}
                  </span>
                </div>

                {mfaError && <p className="text-xs text-[#DE350B]">{mfaError}</p>}
                {mfaSaved && <p className="text-xs text-[#006644]">MFAを有効にしました</p>}

                {/* QRコード表示（登録フロー） */}
                {enrollState ? (
                  <div className="space-y-4">
                    <p className="text-xs text-[#172B4D]">
                      Google Authenticator や Authy などの認証アプリでQRコードをスキャンしてください。
                    </p>
                    <div className="flex justify-center">
                      <img
                        src={enrollState.qrCode}
                        alt="MFA QR コード"
                        className="w-40 h-40 border border-[#DFE1E6] rounded p-1 bg-white"
                      />
                    </div>
                    <div>
                      <p className="text-xs text-[#5E6C84] mb-1">スキャンできない場合はこのコードを手動入力:</p>
                      <p className="text-xs font-mono bg-[#F4F5F7] border border-[#DFE1E6] rounded px-3 py-2 break-all select-all">
                        {enrollState.secret}
                      </p>
                    </div>
                    <form onSubmit={handleVerifyEnroll} className="space-y-3">
                      <div>
                        <label className={labelCls}>認証アプリの6桁コードを入力</label>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={totpCode}
                          onChange={e => { setTotpCode(e.target.value.replace(/\D/g, '').slice(0, 6)); setMfaError('') }}
                          placeholder="000000"
                          className={inputCls + ' tracking-widest text-center text-lg'}
                          maxLength={6}
                          autoComplete="one-time-code"
                        />
                      </div>
                      <div className="flex gap-2">
                        <button type="submit" disabled={mfaLoading || totpCode.length !== 6}
                          className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                          {mfaLoading ? '確認中...' : '確認して有効化'}
                        </button>
                        <button type="button" onClick={handleCancelEnroll} disabled={mfaLoading}
                          className="text-xs font-semibold text-[#42526E] hover:bg-[#DFE1E6] border border-[#DFE1E6] px-4 py-2 rounded transition disabled:opacity-50">
                          キャンセル
                        </button>
                      </div>
                    </form>
                  </div>
                ) : isEnabled ? (
                  // 有効時: 無効化ボタン
                  <div className="space-y-2">
                    {mfaFactors.filter(f => f.status === 'verified').map(f => (
                      <div key={f.id} className="flex items-center justify-between bg-[#F4F5F7] rounded px-3 py-2">
                        <div>
                          <p className="text-xs font-medium text-[#172B4D]">認証アプリ (TOTP)</p>
                          {f.friendly_name && <p className="text-xs text-[#5E6C84]">{f.friendly_name}</p>}
                        </div>
                        <button onClick={() => handleUnenroll(f.id)} disabled={mfaLoading}
                          className="text-xs font-semibold text-[#DE350B] hover:bg-[#FFEBE6] border border-[#FFBDAD] px-3 py-1.5 rounded transition disabled:opacity-50">
                          {mfaLoading ? '処理中...' : '無効にする'}
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  // 無効時: 有効化ボタン
                  <button onClick={handleStartEnroll} disabled={mfaLoading}
                    className="text-xs font-semibold bg-[#0052CC] hover:bg-[#0065FF] text-white px-4 py-2 rounded transition disabled:opacity-50">
                    {mfaLoading ? '準備中...' : 'MFAを有効にする'}
                  </button>
                )}
              </div>
            </section>

          </div>
        </main>
      </div>
    </div>
  )
}
