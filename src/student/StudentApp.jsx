import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { api, errMsg } from '../shared/api.js'
import { useRealtime } from '../shared/realtime.js'
import { useTheme } from '../shared/useTheme.js'
import { StudentCtx } from './StudentContext.js'
import { HOVER_CSS, css } from './ui.jsx'
import { localIso } from './time.js'
import LoginPage from './LoginPage.jsx'
import Layout from './Layout.jsx'
import BoardsPage from './BoardsPage.jsx'
import DeployPage from './DeployPage.jsx'
import SessionPage from './SessionPage.jsx'
import UsagePage from './UsagePage.jsx'
import RentalsPage from './RentalsPage.jsx'
import MyRentalsPage from './MyRentalsPage.jsx'

const ACTIVITY_GAP = 30_000
const SERIAL_KEEP = 200

export default function StudentApp() {
  const [theme, toggleTheme] = useTheme()
  const [user, setUser] = useState(undefined) // undefined: 확인 중, null: 로그인 안 됨
  const [me, setMe] = useState({ session: null, queue: null })
  const [notis, setNotis] = useState({ unreadCount: 0, notifications: [] })
  const [toast, setToastState] = useState(null)
  const [serial, setSerial] = useState([])
  const [latest, setLatest] = useState(null) // 실시간 마지막 지표 샘플
  const [metricTick, setMetricTick] = useState(0)
  const [ended, setEnded] = useState(null) // 마지막으로 끝난 세션 {sessionId, reason, message}
  const [boardsTick, setBoardsTick] = useState(0)
  const toastTimer = useRef(null)
  const lastActivity = useRef(0)
  const navigate = useNavigate()

  const showToast = useCallback((msg, kind = 'info', sec = 5, action = null) => {
    clearTimeout(toastTimer.current)
    setToastState({ msg, kind, action })
    toastTimer.current = setTimeout(() => setToastState(null), sec * 1000)
  }, [])

  // 로그인 상태 복원
  useEffect(() => {
    api.get('/api/users/me').then(setUser).catch(() => setUser(null))
  }, [])
  useEffect(() => {
    if (user?.role === 'ADMIN') navigate('/admin', { replace: true })
  }, [user, navigate])

  const refreshMe = useCallback(async () => {
    try {
      const r = await api.get('/api/cloud/me')
      setMe({ session: r?.session || null, queue: r?.queue || null })
      return r
    } catch { return null }
  }, [])
  const refreshNotis = useCallback(async () => {
    try { setNotis(await api.get('/api/notifications')) } catch { /* 무시 */ }
  }, [])

  const student = user && user.role !== 'ADMIN'
  useEffect(() => {
    if (!student) return
    refreshMe()
    refreshNotis()
  }, [student, refreshMe, refreshNotis])

  const sessionId = me.session?.id
  useEffect(() => { setSerial([]); setLatest(null) }, [sessionId])

  const systemNotify = useCallback((text) => {
    if (!user?.notifyEnabled || typeof Notification === 'undefined') return
    if (Notification.permission === 'granted') new Notification('행보관', { body: text })
  }, [user])

  const onMessage = useCallback(({ type, data }) => {
    switch (type) {
      case 'deploy_progress':
        setMe((m) => {
          if (!m.session || m.session.id !== data.sessionId) return m
          const steps = m.session.steps.map((s) => (s.step === data.step ? { ...s, state: data.state, message: data.message } : s))
          let phase = m.session.phase
          if (data.step === 'run' && data.state === 'DONE') phase = 'RUNNING'
          else if (phase === 'FETCHING' && data.step !== 'fetch') phase = 'DEPLOYING'
          return { ...m, session: { ...m.session, steps, phase, lastActiveAt: phase === 'RUNNING' && m.session.phase !== 'RUNNING' ? localIso(new Date()) : m.session.lastActiveAt } }
        })
        if (data.step === 'run' && data.state === 'DONE') refreshMe()
        break
      case 'session_ended': {
        setEnded(data)
        setMe((m) => (m.session && m.session.id === data.sessionId ? { ...m, session: null } : m))
        const msg = {
          NORMAL: '세션을 종료하고 보드를 반납했습니다. 기록은 내 사용량에 저장됩니다.',
          IDLE: '15분 동안 조작이 없어 세션을 종료하고 보드를 반납했습니다.',
          FORCED: '관리자가 세션을 강제 종료했습니다.',
          FAILED: `실행에 실패해 세션을 종료했습니다.${data.message ? ` (${data.message})` : ''}`,
        }[data.reason] || '세션이 종료되었습니다.'
        showToast(msg, data.reason === 'FAILED' ? 'warn' : 'info', 8)
        setBoardsTick((t) => t + 1)
        break
      }
      case 'metric':
        if (data.samples?.length) setLatest(data.samples[data.samples.length - 1])
        setMetricTick((t) => t + 1)
        break
      case 'serial_log':
        setSerial((s) => s.concat(data.lines || []).slice(-SERIAL_KEEP))
        break
      case 'queue':
        setMe((m) => {
          const prev = m.queue
          if (data && data.state === 'READY' && prev?.state !== 'READY') {
            showToast(`${data.boardName} 차례가 되었습니다. 5분 안에 접속하세요.`, 'ok', 10, () => navigate(`/boards/${data.boardId}/deploy`))
          } else if (data && data.state === 'EXPIRED') {
            showToast('접속 가능 시간 5분이 지나 대기가 만료되었습니다.', 'warn', 5)
          }
          return { ...m, queue: data && data.state !== 'EXPIRED' ? data : null }
        })
        setBoardsTick((t) => t + 1)
        break
      case 'notification':
        setNotis((n) => ({ unreadCount: n.unreadCount + (data.read ? 0 : 1), notifications: [data, ...n.notifications].slice(0, 30) }))
        if (data.type === 'RETURN_APPROVED') showToast(data.message, 'ok', 5)
        systemNotify(data.message)
        break
      default:
    }
  }, [refreshMe, showToast, navigate, systemNotify])

  const onReconnect = useCallback(() => { refreshMe(); refreshNotis() }, [refreshMe, refreshNotis])
  useRealtime(!!student, onMessage, onReconnect)

  // 15분 유휴 판정용 조작 신호. 30초에 한 번으로 묶는다.
  const onActivity = useCallback(() => {
    const s = me.session
    if (!s || s.phase !== 'RUNNING') return
    const now = Date.now()
    if (now - lastActivity.current < ACTIVITY_GAP) return
    lastActivity.current = now
    api.post(`/api/cloud/sessions/${s.id}/activity`).then(() => {
      setMe((m) => (m.session?.id === s.id ? { ...m, session: { ...m.session, lastActiveAt: localIso(new Date()) } } : m))
    }).catch(() => {})
  }, [me.session])

  const logout = useCallback(async () => {
    try { await api.post('/api/auth/logout') } catch { /* 무시 */ }
    setUser(null)
    setMe({ session: null, queue: null })
    navigate('/', { replace: true })
  }, [navigate])

  const ctx = useMemo(() => ({
    user, setUser, me, setMe, refreshMe, notis, setNotis, refreshNotis, toast: showToast,
    serial, latest, metricTick, ended, setEnded, boardsTick, theme, toggleTheme, logout, errMsg,
  }), [user, me, refreshMe, notis, refreshNotis, showToast, serial, latest, metricTick, ended, boardsTick, theme, toggleTheme, logout])

  const toastC = { ok: 'var(--ok)', info: 'var(--info)', warn: 'var(--warn)' }

  return (
    <StudentCtx.Provider value={ctx}>
      <style>{HOVER_CSS}</style>
      <div data-borya="1" data-theme={theme} onPointerDown={onActivity} onKeyDown={onActivity}
        style={css('min-height:100vh;background:var(--bg);color:var(--text);font-family:var(--font);font-size:14px;line-height:1.5')}>
        {user === undefined ? null : !student ? (
          <LoginPage />
        ) : (
          <Routes>
            <Route element={<Layout />}>
              <Route path="boards" element={<BoardsPage />} />
              <Route path="boards/:boardId/deploy" element={<DeployPage />} />
              <Route path="session" element={<SessionPage />} />
              <Route path="usage" element={<UsagePage />} />
              <Route path="rentals" element={<RentalsPage />} />
              <Route path="my" element={<MyRentalsPage />} />
              <Route path="*" element={<Navigate to="/boards" replace />} />
            </Route>
          </Routes>
        )}
        {toast && (
          <div style={css(`position:fixed;right:24px;bottom:24px;z-index:50;max-width:380px;padding:12px 16px;border-radius:var(--ctl-r);background:var(--panel);border:1px solid var(--border);border-left:4px solid ${toastC[toast.kind] || 'var(--ok)'};box-shadow:0 8px 24px rgba(0,0,0,.18);font-size:14px;display:flex;gap:12px;align-items:center`)}>
            <span style={css('flex:1;text-wrap:pretty')}>{toast.msg}</span>
            {toast.action && (
              <button onClick={() => { setToastState(null); toast.action() }} style={css('height:28px;padding:0 12px;border-radius:var(--btn-r);border:0;background:var(--accent);color:var(--on-accent);font-weight:var(--btn-fw);font-size:13px;cursor:pointer;white-space:nowrap')}>접속하기</button>
            )}
          </div>
        )}
      </div>
    </StudentCtx.Provider>
  )
}
