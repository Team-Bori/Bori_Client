import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, errMsg } from '../shared/api.js'
import { fmtDateTime } from '../shared/format.js'
import { rbBadge } from './labels.js'
import { localIso } from './time.js'
import { useStudent } from './StudentContext.js'
import { Badge, Modal, S, css } from './ui.jsx'

const FILTERS = [['all', '전체'], ['AVAILABLE', '대여가능'], ['RENTED', '대여중'], ['RETURN_PENDING', '반납대기'], ['MAINTENANCE', '점검중'], ['BROKEN', '고장']]

export default function RentalsPage() {
  const { user, toast } = useStudent()
  const [boards, setBoards] = useState([])
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(null) // {board, at}
  const [busy, setBusy] = useState(false)
  const [broken, setBroken] = useState({}) // 사진 로드 실패
  const nav = useNavigate()

  const load = useCallback(() => api.get('/api/rental/boards').then(setBoards).catch(() => {}), [])
  // 다른 학생이 먼저 빌려 간 걸 바로 보이게 10초마다 다시 불러온다.
  useEffect(() => {
    load()
    const iv = setInterval(load, 10000)
    return () => clearInterval(iv)
  }, [load])

  const counts = {}
  boards.forEach((b) => { counts[b.status] = (counts[b.status] || 0) + 1 })
  const cards = boards.filter((b) => filter === 'all' || b.status === filter)

  const confirm = async () => {
    if (busy) return
    setBusy(true)
    try {
      await api.post(`/api/rental/boards/${modal.board.id}/rent`)
      setModal(null)
      toast('대여가 확정되었습니다. 보드는 오프라인으로 수령하세요.', 'ok', 5, () => nav('/my'))
      load()
    } catch (e) {
      toast(errMsg(e), 'warn')
      setModal(null)
      load()
    } finally { setBusy(false) }
  }

  return (
    <>
      <div style={css('display:flex;flex-direction:column;gap:20px')}>
        <div>
          <h1 style={S.h1}>대여 보드</h1>
          <p style={S.sub}>신청하면 승인 절차 없이 바로 대여가 확정됩니다. 실물은 오프라인으로 수령하며 대여 기간 제한은 없습니다.</p>
        </div>
        <div style={css('display:flex;gap:6px;flex-wrap:wrap')}>
          {FILTERS.map(([id, label]) => {
            const a = filter === id, n = id === 'all' ? boards.length : counts[id] || 0
            return <button key={id} onClick={() => setFilter(id)} style={css(`height:30px;padding:0 12px;border-radius:999px;border:1px solid ${a ? 'var(--accent)' : 'var(--border)'};background:${a ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent'};color:${a ? 'var(--accent)' : 'var(--text)'};font-size:13px;font-weight:600;cursor:pointer`)}>{label} <span style={{ opacity: 0.7 }}>{n}</span></button>
          })}
        </div>
        <div style={css('display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:16px')}>
          {cards.map((b) => {
            const ok = b.status === 'AVAILABLE'
            return (
              <div key={b.id} style={{ ...S.card, ...css('overflow:hidden;display:flex;flex-direction:column') }}>
                {b.photoUrl && !broken[b.id] ? (
                  <img src={b.photoUrl} alt={b.name} onError={() => setBroken((x) => ({ ...x, [b.id]: true }))} style={css('aspect-ratio:16/10;width:100%;object-fit:cover;display:block;border-bottom:1px solid var(--divider)')} />
                ) : (
                  <div style={css('aspect-ratio:16/10;background:repeating-linear-gradient(135deg,var(--track) 0 8px,transparent 8px 16px);display:grid;place-items:center;border-bottom:1px solid var(--divider)')}><span style={css("font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--muted);background:var(--panel);padding:2px 8px;border-radius:4px")}>보드 사진</span></div>
                )}
                <div style={css('padding:14px 16px;display:flex;flex-direction:column;gap:8px;flex:1')}>
                  <div style={{ fontWeight: 600 }}>{b.name}</div>
                  <div style={css('font-size:13px;color:var(--muted)')}>{b.spec}</div>
                  <div style={css('font-size:12px;color:var(--muted);flex:1')}><span style={css('color:var(--text);font-weight:600')}>구성품</span> {b.accessories || '–'}</div>
                  <div style={css('display:flex;align-items:center;justify-content:space-between;gap:8px')}>
                    <Badge b={rbBadge(b.status)} nowrap={false} />
                    <button onClick={() => ok && setModal({ board: b, at: fmtDateTime(localIso(new Date())) })} disabled={!ok}
                      title={ok ? undefined : '대여가능 상태인 보드만 신청할 수 있습니다.'}
                      style={css(`height:30px;padding:0 14px;border-radius:var(--btn-r);border:0;background:${ok ? 'var(--accent)' : 'var(--track)'};color:${ok ? 'var(--on-accent)' : 'var(--muted)'};font-weight:var(--btn-fw);font-size:13px;cursor:${ok ? 'pointer' : 'not-allowed'}`)}>대여 신청</button>
                  </div>
                </div>
              </div>
            )
          })}
        </div>
        {cards.length === 0 && (
          <div style={css('padding:32px;text-align:center;color:var(--muted)')}>
            {boards.length === 0 ? '등록된 대여 보드가 없습니다.' : `‘${FILTERS.find(([id]) => id === filter)[1]}’ 상태인 보드가 없습니다.`}
            {boards.length > 0 && <button onClick={() => setFilter('all')} style={css('margin-left:8px;border:0;background:transparent;color:var(--accent);font-weight:600;cursor:pointer')}>전체 보기</button>}
          </div>
        )}
      </div>

      {modal && (
        <Modal title="대여 신청" busy={busy} onClose={() => setModal(null)}
          actions={<>
            <button onClick={() => setModal(null)} disabled={busy} style={S.btnNormal}>취소</button>
            <button autoFocus onClick={confirm} disabled={busy} style={{ ...S.btnPrimary, opacity: busy ? 0.6 : 1 }}>{busy ? '처리 중…' : '대여 확정'}</button>
          </>}>
          <div style={css('display:grid;grid-template-columns:80px 1fr;gap:8px;font-size:14px')}>
            <span style={{ color: 'var(--muted)' }}>보드</span><span style={{ fontWeight: 600 }}>{modal.board.name}</span>
            <span style={{ color: 'var(--muted)' }}>구성품</span><span>{modal.board.accessories || '–'}</span>
            <span style={{ color: 'var(--muted)' }}>대여자</span><span>{user.name} · 학번 {user.studentNo}</span>
            <span style={{ color: 'var(--muted)' }}>대여 일시</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{modal.at}</span>
            <span style={{ color: 'var(--muted)' }}>대여 기간</span><span>제한 없음</span>
          </div>
          <div style={css('font-size:13px;color:var(--muted);text-wrap:pretty')}>신청하면 즉시 대여가 확정됩니다. 보드는 오프라인으로 수령하세요.</div>
        </Modal>
      )}
    </>
  )
}
