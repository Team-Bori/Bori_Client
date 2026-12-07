import { useCallback, useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { api, errMsg } from '../shared/api.js'
import { fpsL, mmss } from '../shared/format.js'
import { availBadge, measureL, typeL } from './labels.js'
import { useStudent } from './StudentContext.js'
import { ldt, useNow } from './time.js'
import { Badge, S, css, segOn } from './ui.jsx'

const FILTERS = [['all', '전체'], ['JETSON', 'Jetson'], ['SBC', 'SBC'], ['MCU', 'MCU']]
const accL = (m) => (m.runCount ? `${m.avgAccuracy.toFixed(1)}%` : '–')
const fpsOrDash = (m) => (m.runCount ? fpsL(m.avgFps) : '–')

export default function BoardsPage() {
  const { me, setMe, toast, boardsTick, refreshMe } = useStudent()
  const [boards, setBoards] = useState([])
  const [filter, setFilter] = useState('all')
  const [q, setQ] = useState('')
  const [params, setParams] = useSearchParams()
  const selId = Number(params.get('sel')) || null
  const nav = useNavigate()
  const now = useNow()

  const load = useCallback(() => api.get('/api/cloud/boards').then(setBoards).catch(() => {}), [])
  useEffect(() => {
    load()
    const t = setInterval(load, 10000)
    return () => clearInterval(t)
  }, [load, boardsTick, me.session?.id, me.queue?.state])

  const qq = q.trim().toLowerCase()
  const list = boards.filter((b) => (filter === 'all' || b.boardType === filter) && (!qq || b.name.toLowerCase().includes(qq)))
  const select = (id) => setParams(id ? { sel: String(id) } : {})

  const joinQueue = async (b) => {
    try {
      const r = await api.post(`/api/cloud/boards/${b.id}/queue`)
      setMe((m) => ({ ...m, queue: r }))
      toast(`대기열에 등록했습니다. 현재 순번 ${r.position}/${r.capacity}`, 'info', 4)
      load()
    } catch (e) { toast(errMsg(e), 'warn') }
  }
  const leaveQueue = async () => {
    try {
      await api.del('/api/cloud/queue')
      setMe((m) => ({ ...m, queue: null }))
      toast('대기를 취소했습니다.', 'info', 3)
      load(); refreshMe()
    } catch (e) { toast(errMsg(e), 'warn') }
  }

  const sb = selId && boards.find((b) => b.id === selId)
  let sel = null
  if (sb) {
    const qm = me.queue, queuedHere = qm && qm.boardId === sb.id, a = sb.availability
    let note, label, act, dis = false
    if (a === 'MY_SESSION' || me.session?.boardId === sb.id) { note = '이 보드에서 내 세션이 실행 중입니다.'; label = '세션으로 이동'; act = () => nav('/session') }
    else if (a === 'OFFLINE') { note = '보드가 릴레이 Pi와 연결되어 있지 않습니다. 잠시 후 다시 확인하세요.'; label = '접속 불가'; dis = true }
    else if (a === 'MAINTENANCE' || a === 'BROKEN' || a === 'NOT_EXECUTABLE') { note = '점검중이거나 고장 상태인 보드는 접속할 수 없습니다.'; label = '접속 불가'; dis = true }
    else if (queuedHere && qm.state === 'READY') { note = `차례가 되었습니다. ${mmss((ldt(qm.expiresAt) - now) / 1000)} 안에 접속하지 않으면 대기가 만료됩니다.`; label = '지금 접속'; act = () => nav(`/boards/${sb.id}/deploy`) }
    else if (queuedHere) { note = `대기 중입니다. 현재 순번 ${qm.position}/${qm.capacity} · 차례가 되면 알림을 보냅니다.`; label = `대기 중 ${qm.position}/${qm.capacity}`; dis = true }
    else if (me.session) { note = '이미 실행 중인 세션이 있습니다. 한 번에 하나의 보드만 사용할 수 있습니다.'; label = '접속하기'; dis = true }
    else if (a === 'FREE') { note = '접속 후 검증 모델이나 자체 학습 모델을 선택해 실행합니다.'; label = '접속하기'; act = () => nav(`/boards/${sb.id}/deploy`) }
    else if (qm) { note = '다른 보드 대기열에 등록되어 있습니다. 대기는 한 번에 하나만 가능합니다.'; label = '대기열 등록'; dis = true }
    else if (sb.queueCount >= sb.queueCapacity) { note = `다른 사용자가 사용 중이며 대기열이 가득 찼습니다 (${sb.queueCount}/${sb.queueCapacity}).`; label = '대기열 가득 참'; dis = true }
    else { note = `다른 사용자가 사용 중입니다. 현재 대기 ${sb.queueCount}/${sb.queueCapacity} · 등록하면 순번 ${sb.queueCount + 1}/${sb.queueCapacity}가 됩니다.`; label = '대기열 등록'; act = () => joinQueue(sb) }
    sel = { note, label, act, dis, queuedHere }
  }

  return (
    <>
      <div style={css('display:flex;flex-direction:column;gap:20px')}>
        <div>
          <h1 style={S.h1}>클라우딩 보드</h1>
          <p style={S.sub}>원격으로 접속해 AI 모델을 실행할 수 있는 보드입니다. 사용 중인 보드는 보드당 2명까지 대기열에 등록할 수 있습니다.</p>
        </div>
        <div style={{ ...S.card, overflow: 'hidden' }}>
          <div style={css('display:flex;gap:12px;align-items:center;padding:14px 16px;flex-wrap:wrap;border-bottom:1px solid var(--divider)')}>
            <div style={css('font-size:16px;font-weight:var(--h-fw)')}>보드 <span style={css('color:var(--muted);font-weight:400')}>({list.length})</span></div>
            <div style={{ flex: 1 }} />
            <div style={css('display:flex;gap:2px;padding:2px;border-radius:var(--ctl-r);background:var(--seg-bg);border:1px solid var(--seg-bd)')}>
              {FILTERS.map(([id, label]) => {
                const o = segOn(filter === id)
                return <button key={id} onClick={() => setFilter(id)} style={css(`height:28px;padding:0 12px;border:0;border-radius:var(--ctl-r);background:${o.bg};color:${o.fg};font-size:13px;font-weight:600;cursor:pointer`)}>{label}</button>
              })}
            </div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="보드 이름 검색" style={css('height:32px;width:200px;padding:0 10px;border:1px solid var(--input-bd);border-radius:var(--ctl-r);background:var(--input-bg)')} />
          </div>
          <div style={{ overflowX: 'auto' }}>
            <table style={css('width:100%;border-collapse:collapse;min-width:900px')}>
              <thead><tr>
                <th style={S.th}>보드</th><th style={S.th}>사양</th><th style={S.th}>지원 모델 · 평균 FPS / 정확도</th><th style={S.th}>상태</th><th style={S.th}>대기열</th>
              </tr></thead>
              <tbody>
                {list.map((b) => {
                  const busy = b.availability === 'BUSY' || b.availability === 'MY_SESSION' || b.availability === 'RESERVED'
                  return (
                    <tr key={b.id} className="bs-hov" onClick={() => select(b.id)} style={css(`cursor:pointer;background:${selId === b.id ? 'var(--hover)' : 'transparent'}`)}>
                      <td style={S.td}>
                        <div style={css('font-weight:600;color:var(--accent)')}>{b.name}</div>
                        <div style={css('display:flex;gap:6px;align-items:center;margin-top:2px;font-size:12px;color:var(--muted)')}><span>{typeL(b.boardType)}</span><span>·</span><span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{b.host}</span></div>
                      </td>
                      <td style={{ ...S.td, ...css('font-size:13px;max-width:280px;text-wrap:pretty') }}>{b.spec}</td>
                      <td style={S.td}>
                        <div style={css('display:flex;flex-direction:column;gap:3px')}>
                          {b.models.map((m) => (
                            <div key={m.id} style={css('display:flex;gap:8px;font-size:13px')}><span style={{ minWidth: 140 }}>{m.name}</span><span style={css('color:var(--muted);font-variant-numeric:tabular-nums')}>{fpsOrDash(m)} · {accL(m)}</span></div>
                          ))}
                          {b.models.length === 0 && <span style={css('font-size:13px;color:var(--muted)')}>–</span>}
                        </div>
                      </td>
                      <td style={S.td}><Badge b={availBadge(b.availability)} /></td>
                      <td style={{ ...S.td, ...css(`font-variant-numeric:tabular-nums;color:${b.queueCount >= b.queueCapacity ? 'var(--err)' : 'var(--text)'}`) }}>{busy || b.queueCount ? `${b.queueCount}/${b.queueCapacity}` : '–'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {list.length === 0 && <div style={css('padding:32px;text-align:center;color:var(--muted)')}>보드가 없습니다.</div>}
          </div>
        </div>
      </div>

      {sb && sel && (
        <div style={S.drawer}>
          <div style={css('padding:20px 24px;border-bottom:1px solid var(--divider);display:flex;gap:12px;align-items:flex-start')}>
            <div style={{ flex: 1 }}>
              <div style={css('font-size:18px;font-weight:var(--h-fw)')}>{sb.name}</div>
              <div style={css('display:flex;gap:8px;align-items:center;margin-top:6px')}>
                <Badge b={availBadge(sb.availability)} nowrap={false} />
                <span style={css("font-family:'JetBrains Mono',monospace;font-size:12px;color:var(--muted)")}>{sb.host}</span>
              </div>
            </div>
            <button className="bs-hov" onClick={() => select(null)} style={S.close}>×</button>
          </div>
          <div style={css('padding:20px 24px;display:flex;flex-direction:column;gap:24px;flex:1')}>
            <div style={css('display:flex;flex-direction:column;gap:4px')}><div style={css('font-size:12px;color:var(--muted)')}>사양</div><div style={{ textWrap: 'pretty' }}>{sb.spec}</div></div>
            <div style={css('display:grid;grid-template-columns:1fr 1fr;gap:14px 20px')}>
              {[['보드 종류', typeL(sb.boardType)], ['측정 항목', measureL(sb.boardType)], ['릴레이 Pi', sb.piName || '–'], ['USB 슬롯', sb.usbSlot || '–'], ['업로드 한도', `${sb.uploadLimitMb} MB`], ['연결', sb.online ? '온라인' : '오프라인']].map(([k, v]) => (
                <div key={k}><div style={css('font-size:12px;color:var(--muted)')}>{k}</div><div style={{ fontWeight: 600 }}>{v}</div></div>
              ))}
            </div>
            <div style={css('display:flex;flex-direction:column;gap:8px')}>
              <div style={{ fontWeight: 'var(--h-fw)' }}>모델별 성능 통계</div>
              <div style={css('font-size:12px;color:var(--muted)')}>누적 실행 {sb.totalRuns.toLocaleString()}회 기준</div>
              <table style={css('width:100%;border-collapse:collapse;font-size:13px')}>
                <thead><tr>
                  {[['모델', 'left'], ['평균 FPS', 'right'], ['정확도', 'right'], ['실행', 'right']].map(([h, al]) => (
                    <th key={h} style={css(`text-align:${al};padding:8px 0;font-size:var(--th-size);font-weight:var(--th-fw);color:var(--th-fg);border-bottom:1px solid var(--divider)`)}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {sb.models.map((m) => (
                    <tr key={m.id}>
                      <td style={css('padding:9px 0;border-bottom:1px solid var(--divider)')}><div style={{ fontWeight: 600 }}>{m.name}</div><div style={css('font-size:12px;color:var(--muted)')}>{m.format}</div></td>
                      <td style={css('padding:9px 0;border-bottom:1px solid var(--divider);text-align:right;font-variant-numeric:tabular-nums')}>{fpsOrDash(m)}</td>
                      <td style={css('padding:9px 0;border-bottom:1px solid var(--divider);text-align:right;font-variant-numeric:tabular-nums')}>{accL(m)}</td>
                      <td style={css('padding:9px 0;border-bottom:1px solid var(--divider);text-align:right;font-variant-numeric:tabular-nums;color:var(--muted)')}>{m.runCount.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div style={css('margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-top:16px;border-top:1px solid var(--divider)')}>
              <div style={css('font-size:13px;color:var(--muted);text-wrap:pretty')}>{sel.note}</div>
              <div style={css('display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap')}>
                {sel.queuedHere && <button onClick={leaveQueue} style={S.btnNormal}>대기 취소</button>}
                <button onClick={sel.act || undefined} disabled={sel.dis}
                  style={css(`height:34px;padding:0 18px;border-radius:var(--btn-r);border:0;background:${sel.dis ? 'var(--track)' : 'var(--accent)'};color:${sel.dis ? 'var(--muted)' : 'var(--on-accent)'};font-weight:var(--btn-fw);cursor:pointer`)}>{sel.label}</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
