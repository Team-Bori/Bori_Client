import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../shared/api.js'
import { useTheme } from '../shared/useTheme.js'
import AdminLogin from './AdminLogin.jsx'
import CloudBoards from './CloudBoards.jsx'
import RentalBoards from './RentalBoards.jsx'
import Returns from './Returns.jsx'
import History from './History.jsx'
import Pis from './Pis.jsx'
import Models from './Models.jsx'
import { HoverCss, UiProvider, usePoll } from './ui.jsx'

// 디자인의 네 메뉴 + 디자인에 없던 릴레이 Pi·검증 모델(보드 등록에 필요해서 추가)
const NAV = [
  ['cloud', '클라우딩 보드'], ['rent', '대여 보드'], ['ret', '반납 승인'], ['history', '이력 조회'],
  ['pis', '릴레이 Pi'], ['models', '검증 모델'],
]

export default function AdminApp() {
  const [theme, toggleTheme] = useTheme()
  // undefined: 확인 중, null: 비로그인, {…}: 사용자
  const [me, setMe] = useState(undefined)

  useEffect(() => {
    api.get('/api/users/me').then(setMe).catch(() => setMe(null))
  }, [])

  const isAdmin = me?.role === 'ADMIN'
  return (
    <div data-borya="1" data-theme={theme} style={{ minHeight: '100vh', background: 'var(--bg)', color: 'var(--text)', fontFamily: 'var(--font)', fontSize: 14, lineHeight: 1.5 }}>
      <HoverCss />
      <UiProvider>
        {me === undefined ? null : isAdmin
          ? <Shell me={me} theme={theme} onTheme={toggleTheme} onLogout={() => setMe(null)} />
          : <AdminLogin current={me} onLogin={setMe} />}
      </UiProvider>
    </div>
  )
}

function Shell({ me, theme, onTheme, onLogout }) {
  const nav = useNavigate()
  const loc = useLocation()
  const screen = loc.pathname.replace(/^\/admin\/?/, '').split('/')[0] || 'cloud'
  const [pending, setPending] = useState(0)

  const loadPending = useCallback(() => {
    api.get('/api/admin/rentals/return-requests').then((l) => setPending(l.length)).catch(() => {})
  }, [])
  usePoll(loadPending, 10000)

  const logout = async () => {
    try { await api.post('/api/auth/logout') } catch { /* 이미 끊김 */ }
    onLogout()
  }

  return (
    <>
      <header style={{ height: 52, display: 'flex', alignItems: 'center', gap: 14, padding: '0 20px', background: 'var(--hdr)', color: 'var(--hdr-fg)', borderBottom: '1px solid var(--hdr-bd)', position: 'sticky', top: 0, zIndex: 30 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 16, whiteSpace: 'nowrap' }}>
          <div style={{ width: 26, height: 26, borderRadius: 7, background: 'var(--accent)', color: 'var(--on-accent)', display: 'grid', placeItems: 'center', fontSize: 13 }}>행</div>행보관
          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 999, border: '1px solid var(--hdr-muted)', color: 'var(--hdr-muted)' }}>관리자</span>
        </div>
        <div style={{ flex: 1 }} />
        <button onClick={onTheme} style={{ height: 30, padding: '0 12px', borderRadius: 8, border: 0, background: 'var(--hdr-ctl)', color: 'var(--hdr-fg)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>{theme === 'light' ? '다크 모드' : '라이트 모드'}</button>
        <div style={{ fontSize: 13, whiteSpace: 'nowrap' }}>{me.name}</div>
        <button onClick={logout} style={{ height: 30, padding: '0 12px', borderRadius: 8, border: 0, background: 'transparent', color: 'var(--hdr-muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>로그아웃</button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: '216px minmax(0,1fr)', minHeight: 'calc(100vh - 52px)' }}>
        <aside style={{ background: 'var(--side)', borderRight: '1px solid var(--divider)', padding: '16px 12px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(([id, label]) => {
            const a = screen === id, badge = id === 'ret' ? pending : 0
            return (
              <button key={id} className="ba-hov" onClick={() => nav(`/admin/${id}`)} style={{ display: 'flex', alignItems: 'center', gap: 8, textAlign: 'left', height: 34, padding: '0 10px', border: 0, borderRadius: 'var(--ctl-r)', background: a ? 'var(--nav-a-bg)' : 'transparent', color: a ? 'var(--nav-a-fg)' : 'var(--text)', fontWeight: a ? 'var(--nav-a-fw)' : 400, cursor: 'pointer' }}>
                <span style={{ flex: 1 }}>{label}</span>
                {badge > 0 && <span style={{ minWidth: 20, height: 20, padding: '0 6px', borderRadius: 10, background: 'var(--warn)', color: 'var(--panel)', fontSize: 11, fontWeight: 700, display: 'grid', placeItems: 'center' }}>{badge}</span>}
              </button>
            )
          })}
        </aside>

        <main style={{ padding: '28px 32px 64px', minWidth: 0 }}>
          <div style={{ maxWidth: 1280, margin: '0 auto' }}>
            <Routes>
              <Route path="cloud" element={<CloudBoards />} />
              <Route path="rent" element={<RentalBoards onChanged={loadPending} />} />
              <Route path="ret" element={<Returns onChanged={loadPending} />} />
              <Route path="history" element={<History />} />
              <Route path="pis" element={<Pis />} />
              <Route path="models" element={<Models />} />
              <Route path="*" element={<Navigate to="/admin/cloud" replace />} />
            </Routes>
          </div>
        </main>
      </div>
    </>
  )
}
