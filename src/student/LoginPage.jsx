import { useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { useStudent } from './StudentContext.js'
import { css } from './ui.jsx'

const input = (bd) => css(`height:38px;padding:0 12px;border:1px solid ${bd};border-radius:var(--ctl-r);background:var(--input-bg)`)

export default function LoginPage() {
  const { setUser } = useStudent()
  const [mode, setMode] = useState('login') // login | signup
  const [f, setF] = useState({ email: '', password: '', name: '', studentNo: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setErr('') }
  const bd = err ? 'var(--err)' : 'var(--input-bd)'
  const signup = mode === 'signup'

  const submit = async () => {
    if (busy) return
    const email = f.email.trim()
    if (!email || !f.password) { setErr('이메일과 비밀번호를 입력하세요.'); return }
    if (signup) {
      if (!f.name.trim()) { setErr('이름을 입력하세요.'); return }
      if (!/^\d{4}$/.test(f.studentNo)) { setErr('학번은 숫자 4자리입니다.'); return }
      if (f.password.length < 8 || f.password.length > 50) { setErr('비밀번호는 8~50자입니다.'); return }
    }
    setBusy(true)
    try {
      if (signup) await api.post('/api/auth/signup', { email, password: f.password, name: f.name.trim(), studentNo: f.studentNo })
      const u = await api.post('/api/auth/login', { email, password: f.password })
      setUser(u)
    } catch (e) {
      setErr(e.status === 401 ? '이메일 또는 비밀번호가 올바르지 않습니다.' : errMsg(e))
    } finally {
      setBusy(false)
    }
  }
  const onKey = (e) => { if (e.key === 'Enter') submit() }

  return (
    <div style={css('min-height:100vh;display:grid;place-items:center;padding:24px')}>
      <div style={css('width:100%;max-width:400px;display:flex;flex-direction:column;gap:24px')}>
        <div style={css('display:flex;align-items:center;gap:12px')}>
          <div style={css('width:40px;height:40px;border-radius:10px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-weight:700;font-size:18px')}>행</div>
          <div><div style={css('font-size:22px;font-weight:var(--h-fw)')}>행보관</div><div style={css('color:var(--muted);font-size:13px')}>보드 클라우딩 · 대여</div></div>
        </div>
        <div style={css('background:var(--panel);border:1px solid var(--card-bd);border-radius:var(--radius);box-shadow:var(--shadow);padding:28px;display:flex;flex-direction:column;gap:16px')}>
          <div style={css('font-size:18px;font-weight:var(--h-fw)')}>{signup ? '회원가입' : '로그인'}</div>
          <label style={css('display:flex;flex-direction:column;gap:6px')}><span style={css('font-weight:600')}>이메일</span>
            <input value={f.email} onChange={set('email')} onKeyDown={onKey} placeholder="이메일" autoComplete="username" style={input(bd)} /></label>
          {signup && (
            <div style={css('display:grid;grid-template-columns:1fr 120px;gap:12px')}>
              <label style={css('display:flex;flex-direction:column;gap:6px')}><span style={css('font-weight:600')}>이름</span>
                <input value={f.name} onChange={set('name')} onKeyDown={onKey} placeholder="이름" style={input(bd)} /></label>
              <label style={css('display:flex;flex-direction:column;gap:6px')}><span style={css('font-weight:600')}>학번</span>
                <input value={f.studentNo} onChange={set('studentNo')} onKeyDown={onKey} placeholder="2417" maxLength={4} inputMode="numeric" style={input(bd)} /></label>
            </div>
          )}
          <label style={css('display:flex;flex-direction:column;gap:6px')}><span style={css('font-weight:600')}>비밀번호</span>
            <input type="password" value={f.password} onChange={set('password')} onKeyDown={onKey} placeholder={signup ? '8~50자' : '비밀번호'} autoComplete={signup ? 'new-password' : 'current-password'} style={input(bd)} /></label>
          {err && <div style={css('font-size:13px;color:var(--err)')}>{err}</div>}
          <button onClick={submit} style={css('height:40px;border:0;border-radius:var(--btn-r);background:var(--accent);color:var(--on-accent);font-weight:var(--btn-fw);cursor:pointer')}>
            {busy ? (signup ? '가입 중…' : '로그인 중…') : signup ? '가입하고 로그인' : '로그인'}
          </button>
          <div style={css('font-size:13px;color:var(--muted)')}>
            {signup ? '이미 계정이 있나요? ' : '계정이 없나요? '}
            <a href="#" onClick={(e) => { e.preventDefault(); setMode(signup ? 'login' : 'signup'); setErr('') }}>{signup ? '로그인' : '회원가입'}</a>
          </div>
        </div>
      </div>
    </div>
  )
}
