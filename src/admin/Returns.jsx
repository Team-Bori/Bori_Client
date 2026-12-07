import { useCallback, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { fmtDateTime } from '../shared/format.js'
import { S, usePoll, useUi, who } from './ui.jsx'

export default function Returns({ onChanged }) {
  const ui = useUi()
  const [rows, setRows] = useState(null)
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(() => {
    api.get('/api/admin/rentals/return-requests').then(setRows).catch((e) => ui.toast(errMsg(e), 'err'))
  }, [ui])
  usePoll(load, 10000)

  const approve = async (r) => {
    const u = who(r.userName, r.studentNo)
    const ok = await ui.confirm({ title: '반납 승인', body: `${r.boardName} 실물을 확인했나요? 승인하면 대여가능으로 바뀌고 ${u}에게 알림이 갑니다.`, ok: '반납 승인', danger: false })
    if (!ok) return
    setBusyId(r.id)
    try {
      await api.post(`/api/admin/rentals/${r.id}/approve`)
      ui.toast(`${r.boardName} 반납을 승인했습니다. ${u}에게 알림을 보냈습니다.`)
    } catch (e) { ui.toast(errMsg(e), 'err') }
    setBusyId(null)
    load()
    onChanged?.()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 'var(--h-fw)' }}>반납 승인</h1>
        <p style={{ margin: '4px 0 0', color: 'var(--muted)' }}>승인하면 보드가 대여가능 상태로 바뀌고 학생에게 알림이 갑니다.</p>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(360px,1fr))', gap: 16 }}>
        {(rows || []).map((r) => {
          const busy = busyId === r.id
          return (
            <div key={r.id} style={{ ...S.card, padding: 20, display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div><div style={{ fontSize: 16, fontWeight: 'var(--h-fw)' }}>{r.boardName}{r.boardDeleted && <span style={{ color: 'var(--muted)', fontWeight: 400, fontSize: 13 }}> (삭제된 보드)</span>}</div><div style={{ fontSize: 13, color: 'var(--muted)' }}>{r.spec}</div></div>
              <div style={{ display: 'grid', gridTemplateColumns: '88px 1fr', gap: 6, fontSize: 13 }}>
                <span style={{ color: 'var(--muted)' }}>신청자</span><span style={{ fontWeight: 600 }}>{who(r.userName, r.studentNo)}</span>
                <span style={{ color: 'var(--muted)' }}>대여 일시</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtDateTime(r.rentedAt)}</span>
                <span style={{ color: 'var(--muted)' }}>반납 신청</span><span style={{ fontVariantNumeric: 'tabular-nums' }}>{fmtDateTime(r.returnRequestedAt)}</span>
              </div>
              <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', alignItems: 'center' }}>
                <button onClick={() => approve(r)} disabled={busy} style={{ ...S.btnPrimary, background: busy ? 'var(--track)' : 'var(--accent)', color: busy ? 'var(--muted)' : 'var(--on-accent)' }}>{busy ? '승인 중…' : '반납 승인'}</button>
              </div>
            </div>
          )
        })}
      </div>
      {rows && rows.length === 0 && <div style={{ ...S.card, padding: 48, textAlign: 'center', color: 'var(--muted)' }}>승인 대기 중인 반납이 없습니다.</div>}
    </div>
  )
}
