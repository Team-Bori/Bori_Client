import { useEffect, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { dur, fmtDateTime } from '../shared/format.js'
import { Empty, S, useUi, who } from './ui.jsx'

// 조작 로그 탭은 디자인 로직엔 있었지만 탭 목록에서 빠져 있어 추가했다.
const TABS = [['sessions', '클라우딩 접속 이력'], ['rentals', '대여·반납 이력'], ['logs', '관리자 조작 로그']]
const REASON = { NORMAL: ['정상 종료', 'var(--text)'], IDLE: ['유휴 자동 종료', 'var(--warn)'], FAILED: ['실행 실패', 'var(--err)'], FORCED: ['강제 종료', 'var(--neutral)'] }
const RS = { RENTED: ['대여중', 'var(--info)'], RETURN_REQUESTED: ['반납 신청', 'var(--warn)'], RETURNED: ['반납 완료', 'var(--ok)'] }
const ACT = {
  CREATE: ['등록', 'var(--info)'], UPDATE: ['수정', 'var(--info)'], DELETE: ['삭제', 'var(--err)'], STATUS_CHANGE: ['상태 변경', 'var(--warn)'],
  LIMIT_CHANGE: ['한도 변경', 'var(--warn)'], TOKEN_REISSUE: ['토큰 재발급', 'var(--warn)'], FORCE_END: ['강제 종료', 'var(--err)'], RETURN_APPROVE: ['반납 승인', 'var(--ok)'],
}
const TARGET = { HOST_PI: '릴레이 Pi', CLOUD_BOARD: '클라우딩 보드', AI_MODEL: '검증 모델', BOARD_SESSION: '세션', RENTAL_BOARD: '대여 보드', RENTAL: '대여' }
const SIZE = 20

const th = (label, right) => <th key={label} style={{ ...S.th, textAlign: right ? 'right' : 'left' }}>{label}</th>
const deleted = (name, del) => (del ? `${name} (삭제됨)` : name)

export default function History() {
  const ui = useUi()
  const [tab, setTab] = useState('sessions')
  const [q, setQ] = useState('')
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState(null)

  // 검색어는 입력이 멈춘 뒤 0.3초에 보낸다.
  useEffect(() => {
    const t = setTimeout(() => { setQuery(q.trim()); setPage(0) }, 300)
    return () => clearTimeout(t)
  }, [q])

  useEffect(() => {
    let alive = true
    const p = new URLSearchParams({ page, size: SIZE })
    if (query) p.set('q', query)
    api.get(`/api/admin/history/${tab}?${p}`)
      .then((d) => { if (alive) setData({ tab, ...d }) })
      .catch((e) => ui.toast(errMsg(e), 'err'))
    return () => { alive = false }
  }, [tab, query, page, ui])

  const rows = data?.tab === tab ? data.content : []
  const pageBtn = { height: 30, padding: '0 12px', borderRadius: 'var(--ctl-r)', border: '1px solid var(--border)', background: 'transparent', cursor: 'pointer' }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div><h1 style={{ margin: 0, fontSize: 24, fontWeight: 'var(--h-fw)' }}>이력 조회</h1></div>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap', borderBottom: '1px solid var(--divider)' }}>
        <div style={{ display: 'flex', gap: 4, flex: 1, flexWrap: 'wrap' }}>
          {TABS.map(([id, label]) => {
            const a = tab === id
            return <button key={id} onClick={() => { setTab(id); setPage(0) }} style={{ height: 40, padding: '0 14px', border: 0, borderBottom: `3px solid ${a ? 'var(--accent)' : 'transparent'}`, background: 'transparent', color: a ? 'var(--accent)' : 'var(--muted)', fontWeight: 600, cursor: 'pointer' }}>{label}</button>
          })}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={tab === 'logs' ? '관리자·내용 검색' : '사용자·보드 검색'} style={{ height: 32, width: 220, marginBottom: 6, padding: '0 10px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)' }} />
      </div>
      <div style={{ ...S.card, overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 860 }}>
          {tab === 'sessions' && (
            <>
              <thead><tr>{[th('시작 일시'), th('사용자'), th('보드'), th('모델'), th('사용 시간', true), th('종료 사유')]}</tr></thead>
              <tbody>{rows.map((r) => {
                const rs = r.endReason ? REASON[r.endReason] : ['진행 중', 'var(--info)']
                return (
                  <tr key={r.id}>
                    <td style={{ ...S.tdH, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtDateTime(r.startedAt)}</td>
                    <td style={S.tdH}>{who(r.userName, r.studentNo)}</td>
                    <td style={S.tdH}>{deleted(r.boardName, r.boardDeleted)}</td>
                    <td style={{ ...S.tdH, fontSize: 13, color: 'var(--muted)' }}>{r.modelLabel}</td>
                    <td style={{ ...S.tdH, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{dur(r.durationSec)}</td>
                    <td style={{ ...S.tdH, color: rs[1], fontWeight: 600, fontSize: 13 }}>{rs[0]}</td>
                  </tr>
                )
              })}</tbody>
            </>
          )}
          {tab === 'rentals' && (
            <>
              <thead><tr>{[th('보드'), th('대여자'), th('대여 일시'), th('반납 신청'), th('반납 승인'), th('상태')]}</tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id}>
                  <td style={{ ...S.tdH, fontWeight: 600 }}>{deleted(r.boardName, r.boardDeleted)}</td>
                  <td style={S.tdH}>{who(r.userName, r.studentNo)}</td>
                  <td style={{ ...S.tdH, fontVariantNumeric: 'tabular-nums', fontSize: 13 }}>{fmtDateTime(r.rentedAt)}</td>
                  <td style={{ ...S.tdH, fontVariantNumeric: 'tabular-nums', fontSize: 13, color: 'var(--muted)' }}>{r.returnRequestedAt ? fmtDateTime(r.returnRequestedAt) : '—'}</td>
                  <td style={{ ...S.tdH, fontVariantNumeric: 'tabular-nums', fontSize: 13, color: 'var(--muted)' }}>{r.returnedAt ? fmtDateTime(r.returnedAt) : '—'}</td>
                  <td style={{ ...S.tdH, color: RS[r.status][1], fontWeight: 600, fontSize: 13 }}>{RS[r.status][0]}</td>
                </tr>
              ))}</tbody>
            </>
          )}
          {tab === 'logs' && (
            <>
              <thead><tr>{[th('일시'), th('관리자'), th('작업'), th('대상'), th('내용')]}</tr></thead>
              <tbody>{rows.map((r) => {
                const a = ACT[r.action] || [r.action, 'var(--text)']
                return (
                  <tr key={r.id}>
                    <td style={{ ...S.tdH, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{fmtDateTime(r.createdAt)}</td>
                    <td style={S.tdH}>{r.adminName}</td>
                    <td style={{ ...S.tdH, color: a[1], fontWeight: 600, fontSize: 13, whiteSpace: 'nowrap' }}>{a[0]}</td>
                    <td style={{ ...S.tdH, fontSize: 13, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{TARGET[r.targetType] || r.targetType} #{r.targetId}</td>
                    <td style={{ ...S.tdH, fontSize: 13 }}>{r.detail}</td>
                  </tr>
                )
              })}</tbody>
            </>
          )}
        </table>
        {data?.tab === tab && rows.length === 0 && <Empty>검색 결과가 없습니다.</Empty>}
      </div>
      {data?.tab === tab && data.totalPages > 1 && (
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', alignItems: 'center', fontSize: 13 }}>
          <button disabled={page === 0} className="ba-btn" onClick={() => setPage((p) => p - 1)} style={pageBtn}>이전</button>
          <span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--muted)' }}>{page + 1} / {data.totalPages} · 총 {data.totalElements}건</span>
          <button disabled={page + 1 >= data.totalPages} className="ba-btn" onClick={() => setPage((p) => p + 1)} style={pageBtn}>다음</button>
        </div>
      )}
    </div>
  )
}
