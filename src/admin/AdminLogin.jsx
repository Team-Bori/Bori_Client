import { useState } from 'react'
import { api, ApiError, errMsg } from '../shared/api.js'

const DENIED = '이메일 또는 비밀번호가 올바르지 않거나 관리자 권한이 없습니다.'

// current: 이미 로그인된 학생 계정이면 안내를 띄운다.
export default function AdminLogin({ current, onLogin }) {
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    if (busy) return
    if (!email.trim() || !pw) { setErr('이메일과 비밀번호를 입력하세요.'); return }
    setBusy(true); setErr('')
    try {
      const u = await api.post('/api/auth/login', { email: email.trim(), password: pw })
      if (u.role !== 'ADMIN') {
        // 학생 계정 세션은 남기지 않는다.
        await api.post('/api/auth/logout').catch(() => {})
        setErr(DENIED)
        return
      }
      setPw('')
      onLogin(u)
    } catch (e) {
      setErr(e instanceof ApiError && e.status === 401 ? DENIED : errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  const onKey = (e) => { if (e.key === 'Enter') submit() }
  const bd = err ? 'var(--err)' : 'var(--input-bd)'
  const input = { height: 38, padding: '0 12px', border: `1px solid ${bd}`, borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)' }

  return (
    <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 400, display: 'flex', flexDirection: 'column', gap: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: 'var(--accent)', color: 'var(--on-accent)', display: 'grid', placeItems: 'center', fontWeight: 700, fontSize: 18 }}>행</div>
          <div><div style={{ fontSize: 22, fontWeight: 'var(--h-fw)' }}>행보관 관리자</div><div style={{ color: 'var(--muted)', fontSize: 13 }}>보드 클라우딩 · 대여 관리</div></div>
        </div>
        <div style={{ background: 'var(--panel)', border: '1px solid var(--card-bd)', borderRadius: 'var(--radius)', boxShadow: 'var(--shadow)', padding: 28, display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ fontSize: 18, fontWeight: 'var(--h-fw)' }}>관리자 로그인</div>
          <p style={{ margin: 0, color: 'var(--muted)', textWrap: 'pretty' }}>관리자 권한이 있는 계정만 들어올 수 있습니다.</p>
          {current && current.role !== 'ADMIN' && (
            <div style={{ fontSize: 13, color: 'var(--warn)' }}>현재 학생 계정({current.email})으로 로그인되어 있습니다. 관리자 계정으로 다시 로그인하세요.</div>
          )}
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontWeight: 600 }}>이메일</span>
            <input value={email} onChange={(e) => { setEmail(e.target.value); setErr('') }} onKeyDown={onKey} placeholder="이메일" autoComplete="username" style={input} />
          </label>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 6 }}><span style={{ fontWeight: 600 }}>비밀번호</span>
            <input type="password" value={pw} onChange={(e) => { setPw(e.target.value); setErr('') }} onKeyDown={onKey} placeholder="비밀번호" autoComplete="current-password" style={input} />
          </label>
          {err && <div style={{ fontSize: 13, color: 'var(--err)' }}>{err}</div>}
          <button onClick={submit} style={{ height: 40, border: 0, borderRadius: 'var(--btn-r)', background: 'var(--accent)', color: 'var(--on-accent)', fontWeight: 'var(--btn-fw)', cursor: 'pointer' }}>{busy ? '로그인 중…' : '로그인'}</button>
        </div>
      </div>
    </div>
  )
}
