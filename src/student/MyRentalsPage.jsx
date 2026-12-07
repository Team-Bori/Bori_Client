import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { fmtDateTime } from '../shared/format.js'
import { rentalBadge } from './labels.js'
import { useStudent } from './StudentContext.js'
import { Badge, Modal, S, css } from './ui.jsx'

const th = { ...S.th, padding: '12px 16px' }
const td = css('padding:14px 16px;border-bottom:1px solid var(--divider)')

export default function MyRentalsPage() {
  const { toast, notis } = useStudent()
  const [rows, setRows] = useState([])
  const [ask, setAsk] = useState(null) // 반납 신청 확인 중인 대여
  const [busy, setBusy] = useState(false)
  const load = useCallback(() => api.get('/api/rental/me').then(setRows).catch(() => {}), [])
  // 반납 승인 알림이 오면 다시 불러온다
  useEffect(() => { load() }, [load, notis.notifications.length])

  // 반납 신청은 되돌릴 수 없어서 한 번 묻는다.
  const requestReturn = async () => {
    if (busy) return
    setBusy(true)
    try {
      await api.post(`/api/rental/rentals/${ask.id}/return`)
      toast('반납을 신청했습니다. 보드를 관리자에게 가져다주세요. 실물을 확인하면 알림이 옵니다.', 'info', 5)
    } catch (e) { toast(errMsg(e), 'warn') }
    setBusy(false)
    setAsk(null)
    load()
  }

  return (
    <div style={css('display:flex;flex-direction:column;gap:20px')}>
      <div>
        <h1 style={S.h1}>내 대여</h1>
        <div style={css('display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px;font-size:13px;color:var(--muted)')}>
          <span style={css('color:var(--info);font-weight:600')}>대여중</span><span>→</span><span style={css('color:var(--warn);font-weight:600')}>반납 신청</span><span>→</span><span style={css('color:var(--ok);font-weight:600')}>반납 완료</span><span style={{ marginLeft: 8 }}>관리자가 실물을 확인하면 반납 완료 알림이 옵니다.</span>
        </div>
      </div>
      <div style={{ ...S.card, overflowX: 'auto' }}>
        <table style={css('width:100%;border-collapse:collapse;min-width:760px')}>
          <thead><tr>
            <th style={th}>보드</th><th style={th}>대여 일시</th><th style={th}>반납 신청</th><th style={th}>반납 완료</th><th style={th}>상태</th><th style={css('border-bottom:1px solid var(--divider)')} />
          </tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td style={td}><div style={{ fontWeight: 600 }}>{r.boardName}{r.boardDeleted ? ' (삭제됨)' : ''}</div><div style={css('font-size:12px;color:var(--muted)')}>구성품 {r.accessories || '–'}</div></td>
                <td style={{ ...td, ...css('font-variant-numeric:tabular-nums;font-size:13px') }}>{fmtDateTime(r.rentedAt)}</td>
                <td style={{ ...td, ...css('font-variant-numeric:tabular-nums;font-size:13px;color:var(--muted)') }}>{r.returnRequestedAt ? fmtDateTime(r.returnRequestedAt) : '—'}</td>
                <td style={{ ...td, ...css('font-variant-numeric:tabular-nums;font-size:13px;color:var(--muted)') }}>{r.returnedAt ? fmtDateTime(r.returnedAt) : '—'}</td>
                <td style={td}><Badge b={rentalBadge(r.status)} /></td>
                <td style={{ ...td, textAlign: 'right' }}>
                  {r.status === 'RENTED' && <button onClick={() => setAsk(r)} style={css('height:30px;padding:0 14px;border-radius:var(--btn-r);border:var(--btn-bw) solid var(--btn-bd);background:transparent;color:var(--btn-fg);font-weight:var(--btn-fw);font-size:13px;cursor:pointer')}>반납 신청</button>}
                  {r.status === 'RETURN_REQUESTED' && <span style={css('font-size:13px;color:var(--muted)')}>실물 확인 대기</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 && <div style={css('padding:32px;text-align:center;color:var(--muted)')}>대여 기록이 없습니다.</div>}
      </div>
      {ask && (
        <Modal title="반납 신청" busy={busy} onClose={() => setAsk(null)}
          actions={<>
            <button onClick={() => setAsk(null)} disabled={busy} style={S.btnNormal}>취소</button>
            <button autoFocus onClick={requestReturn} disabled={busy} style={{ ...S.btnPrimary, opacity: busy ? 0.6 : 1 }}>{busy ? '처리 중…' : '반납 신청'}</button>
          </>}>
          <div style={css('font-size:14px;text-wrap:pretty')}><strong>{ask.boardName}</strong> 반납을 신청합니다.</div>
          <div style={css('font-size:13px;color:var(--muted);text-wrap:pretty')}>구성품({ask.accessories || '–'})을 챙겨 관리자에게 가져다주세요. 신청한 뒤에는 취소할 수 없고, 관리자가 실물을 확인하면 반납 완료 알림이 옵니다.</div>
        </Modal>
      )}
    </div>
  )
}
