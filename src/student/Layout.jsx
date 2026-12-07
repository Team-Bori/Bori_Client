import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { api } from '../shared/api.js'
import { fmtShort, mmss } from '../shared/format.js'
import { useStudent } from './StudentContext.js'
import { ldt, useNow } from './time.js'
import { css } from './ui.jsx'

const NAV = [
  ['클라우딩', [['/boards', '보드 목록'], ['/session', '실행 중 세션'], ['/usage', '내 사용량']]],
  ['대여', [['/rentals', '대여 보드'], ['/my', '내 대여']]],
]

export default function Layout() {
  const { user, setUser, me, notis, setNotis, theme, toggleTheme, logout } = useStudent()
  const [bellOpen, setBellOpen] = useState(false)
  const nav = useNavigate()
  const { pathname } = useLocation()
  const now = useNow()
  const q = me.queue

  let queueText = ''
  if (q) {
    queueText = q.state === 'READY'
      ? `${q.boardName} 접속 가능 · ${mmss((ldt(q.expiresAt) - now) / 1000)}`
      : `${q.boardName} 대기 중 · 순번 ${q.position}/${q.capacity}`
  }
  const queueC = q?.state === 'READY' ? 'var(--ok)' : 'var(--hdr-fg)'
  const onQueueClick = () => q && nav(q.state === 'READY' ? `/boards/${q.boardId}/deploy` : `/boards?sel=${q.boardId}`)

  const readAll = async (e) => {
    e.preventDefault()
    try {
      await api.post('/api/notifications/read-all')
      setNotis((n) => ({ unreadCount: 0, notifications: n.notifications.map((x) => ({ ...x, read: true })) }))
    } catch { /* 무시 */ }
  }
  const toggleNotify = async (e) => {
    const enabled = e.target.checked
    if (enabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission() } catch { /* 무시 */ }
    }
    try {
      await api.patch('/api/users/me/notify', { enabled })
      setUser({ ...user, notifyEnabled: enabled })
    } catch { /* 무시 */ }
  }

  const hdrBtn = css('height:30px;padding:0 12px;border-radius:8px;border:0;background:var(--hdr-ctl);color:var(--hdr-fg);font-size:12px;font-weight:600;cursor:pointer')
  const active = pathname.startsWith('/boards') ? '/boards' : pathname

  return (
    <>
      <header style={css('height:52px;display:flex;align-items:center;gap:14px;padding:0 20px;background:var(--hdr);color:var(--hdr-fg);border-bottom:1px solid var(--hdr-bd);position:sticky;top:0;z-index:30')}>
        <div style={css('display:flex;align-items:center;gap:10px;font-weight:700;font-size:16px;white-space:nowrap')}>
          <div style={css('width:26px;height:26px;border-radius:7px;background:var(--accent);color:var(--on-accent);display:grid;place-items:center;font-size:13px')}>행</div>행보관
        </div>
        <div style={{ flex: 1 }} />
        {q && (
          <button onClick={onQueueClick} style={css(`height:30px;padding:0 12px;border-radius:999px;border:1px solid ${queueC};background:transparent;color:${queueC};font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap`)}>{queueText}</button>
        )}
        <button onClick={toggleTheme} style={hdrBtn}>{theme === 'light' ? '다크 모드' : '라이트 모드'}</button>
        <div style={{ position: 'relative' }}>
          <button onClick={() => setBellOpen(!bellOpen)} style={css('height:30px;padding:0 12px;border-radius:8px;border:0;background:var(--hdr-ctl);color:var(--hdr-fg);font-size:12px;font-weight:600;cursor:pointer;display:flex;gap:6px;align-items:center')}>
            알림
            {notis.unreadCount > 0 && <span style={css('min-width:18px;height:18px;padding:0 5px;border-radius:9px;background:var(--err);color:#fff;font-size:11px;display:grid;place-items:center')}>{notis.unreadCount}</span>}
          </button>
          {bellOpen && (
            <div style={css('position:absolute;right:0;top:38px;width:340px;background:var(--panel);color:var(--text);border:1px solid var(--border);border-radius:var(--ctl-r);box-shadow:0 12px 32px rgba(0,0,0,.18);overflow:hidden')}>
              <div style={css('display:flex;align-items:center;padding:12px 16px;border-bottom:1px solid var(--divider)')}><span style={css('flex:1;font-weight:var(--h-fw)')}>알림</span><a href="#" onClick={readAll} style={{ fontSize: 12 }}>모두 읽음</a></div>
              <div style={css('max-height:320px;overflow-y:auto')}>
                {notis.notifications.length === 0 && <div style={css('padding:16px;font-size:13px;color:var(--muted)')}>알림이 없습니다.</div>}
                {notis.notifications.map((n) => (
                  <div key={n.id} style={css(`padding:12px 16px;border-bottom:1px solid var(--divider);display:grid;grid-template-columns:8px 1fr;gap:10px;background:${n.read ? 'transparent' : 'color-mix(in srgb, var(--accent) 6%, transparent)'}`)}>
                    <span style={css(`width:8px;height:8px;margin-top:6px;border-radius:50%;background:${n.read ? 'transparent' : 'var(--accent)'}`)} />
                    <div><div style={css('font-size:12px;color:var(--muted)')}>{n.type === 'QUEUE_READY' ? '대기 차례' : '반납 승인'} · {fmtShort(n.createdAt)}</div><div style={css('font-size:13px;text-wrap:pretty')}>{n.message}</div></div>
                  </div>
                ))}
              </div>
              <label style={css('display:flex;gap:10px;align-items:center;padding:12px 16px;font-size:13px;cursor:pointer;border-top:1px solid var(--divider)')}>
                <input type="checkbox" checked={!!user.notifyEnabled} onChange={toggleNotify} />
                <span>브라우저 시스템 알림 받기 <span style={{ color: 'var(--muted)' }}>(대기 차례, 반납 승인)</span></span>
              </label>
            </div>
          )}
        </div>
        <div style={css('font-size:13px;white-space:nowrap')}>{user.name} · {user.studentNo}</div>
        <button onClick={logout} style={hdrBtn}>로그아웃</button>
      </header>

      <div style={css('display:grid;grid-template-columns:216px minmax(0,1fr);min-height:calc(100vh - 52px)')}>
        <aside style={css('background:var(--side);border-right:1px solid var(--divider);padding:16px 12px;display:flex;flex-direction:column;gap:18px')}>
          {NAV.map(([title, items]) => (
            <div key={title} style={css('display:flex;flex-direction:column;gap:2px')}>
              <div style={css('font-size:15px;color:var(--text);font-weight:700;padding:4px 10px 6px')}>{title}</div>
              {items.map(([path, label]) => {
                const a = active === path
                return (
                  <button key={path} className="bs-hov" onClick={() => { setBellOpen(false); nav(path) }}
                    style={css(`display:flex;align-items:center;gap:8px;text-align:left;height:34px;padding:0 10px;border:0;border-radius:var(--ctl-r);background:${a ? 'var(--nav-a-bg)' : 'transparent'};color:${a ? 'var(--nav-a-fg)' : 'var(--text)'};font-weight:${a ? 'var(--nav-a-fw)' : '400'};cursor:pointer`)}>
                    <span style={{ flex: 1 }}>{label}</span>
                    {path === '/session' && me.session && <span style={css('width:7px;height:7px;border-radius:50%;background:var(--ok)')} />}
                  </button>
                )
              })}
            </div>
          ))}
        </aside>
        <main style={css('padding:28px 32px 64px;min-width:0')}>
          <div style={css('max-width:1240px;margin:0 auto')}>
            <Outlet />
          </div>
        </main>
      </div>
    </>
  )
}
