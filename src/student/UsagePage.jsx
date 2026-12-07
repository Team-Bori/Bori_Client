import { useEffect, useState } from 'react'
import { api } from '../shared/api.js'
import { dur, fmtDateTime, fpsL } from '../shared/format.js'
import { METRIC_DEFS, hasMetric, reasonL } from './labels.js'
import { useStudent } from './StudentContext.js'
import { S, css, pathOf, segOn } from './ui.jsx'

const thR = { ...S.th, padding: '10px 20px' }
const tdR = css('padding:11px 20px;border-bottom:1px solid var(--divider)')

export default function UsagePage() {
  const { me } = useStudent()
  const [period, setPeriod] = useState('30')
  const [sessions, setSessions] = useState([])
  const [uploads, setUploads] = useState([])
  const [sdId, setSdId] = useState(null)

  useEffect(() => {
    api.get(`/api/cloud/me/sessions?days=${period}`).then(setSessions).catch(() => {})
  }, [period, me.session?.id])
  useEffect(() => {
    api.get('/api/cloud/me/uploads').then(setUploads).catch(() => {})
  }, [me.session?.id])

  const totalSec = sessions.reduce((a, x) => a + x.durationSec, 0)
  const kpis = [
    { label: '세션', value: String(sessions.length), sub: `최근 ${period}일` },
    { label: '총 사용 시간', value: dur(totalSec), sub: `세션당 평균 ${sessions.length ? dur(Math.round(totalSec / sessions.length)) : '—'}` },
  ]
  const agg = {}
  sessions.forEach((x) => {
    const k = x.boardId
    agg[k] = agg[k] || { name: x.boardDeleted ? `${x.boardName} (삭제됨)` : x.boardName, sec: 0, n: 0 }
    agg[k].sec += x.durationSec; agg[k].n++
  })
  const maxSec = Math.max(1, ...Object.values(agg).map((a) => a.sec))
  const byBoard = Object.entries(agg).sort((a, b) => b[1].sec - a[1].sec).map(([id, a]) => ({ id, name: a.name, n: a.n, label: dur(a.sec), w: ((a.sec / maxSec) * 100).toFixed(1) }))
  const endedS = sessions.filter((x) => x.endReason)
  const reasons = ['NORMAL', 'IDLE', 'FAILED', 'FORCED'].map((r, i) => {
    const n = endedS.filter((x) => x.endReason === r).length
    return { r, label: reasonL(r)[0], n, w: endedS.length ? ((n / endedS.length) * 100).toFixed(1) : 0, c: ['var(--c1)', 'var(--c4)', 'var(--c2)', 'var(--neutral)'][i] }
  })
  const sx = sessions.find((x) => x.id === sdId)

  return (
    <>
      <div style={css('display:flex;flex-direction:column;gap:20px')}>
        <div style={css('display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap')}>
          <div style={css('flex:1;min-width:240px')}>
            <h1 style={S.h1}>내 사용량</h1>
            <p style={css('margin:4px 0 0;color:var(--muted)')}>내가 사용한 보드 세션과 세션별 측정 기록입니다.</p>
          </div>
          <div style={css('display:flex;gap:2px;padding:2px;border-radius:var(--ctl-r);background:var(--seg-bg);border:1px solid var(--seg-bd)')}>
            {[['7', '최근 7일'], ['30', '최근 30일']].map(([id, label]) => {
              const o = segOn(period === id)
              return <button key={id} onClick={() => setPeriod(id)} style={css(`height:28px;padding:0 14px;border:0;border-radius:var(--ctl-r);background:${o.bg};color:${o.fg};font-size:13px;font-weight:600;cursor:pointer`)}>{label}</button>
            })}
          </div>
        </div>

        <div style={css('display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:16px')}>
          {kpis.map((k) => (
            <div key={k.label} style={{ ...S.card, ...css('padding:18px;display:flex;flex-direction:column;gap:6px') }}>
              <span style={css('font-size:13px;color:var(--muted)')}>{k.label}</span>
              <div style={css('font-size:28px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:-0.01em')}>{k.value}</div>
              <div style={css('font-size:12px;color:var(--muted)')}>{k.sub}</div>
            </div>
          ))}
        </div>

        <div style={css('display:grid;grid-template-columns:repeat(auto-fit,minmax(360px,1fr));gap:16px')}>
          <div style={{ ...S.card, ...css('padding:20px;display:flex;flex-direction:column;gap:14px') }}>
            <div style={css('font-weight:var(--h-fw);font-size:16px')}>보드별 사용 시간</div>
            {byBoard.map((u) => (
              <div key={u.id} style={css('display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 12px;align-items:center')}>
                <div style={css('font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap')}>{u.name} <span style={{ color: 'var(--muted)' }}>· {u.n}회</span></div>
                <div style={css('font-size:13px;text-align:right;font-variant-numeric:tabular-nums;font-weight:600')}>{u.label}</div>
                <div style={css('grid-column:1/-1;height:6px;border-radius:3px;background:var(--track);overflow:hidden')}><div style={css(`height:100%;width:${u.w}%;background:var(--c1);border-radius:3px`)} /></div>
              </div>
            ))}
            {byBoard.length === 0 && <div style={css('color:var(--muted);font-size:13px')}>이 기간에 사용한 세션이 없습니다.</div>}
          </div>
          <div style={{ ...S.card, ...css('padding:20px;display:flex;flex-direction:column;gap:12px') }}>
            <div style={css('font-weight:var(--h-fw);font-size:16px')}>종료 사유</div>
            <div style={css('display:flex;height:10px;border-radius:5px;overflow:hidden;gap:2px;background:var(--track)')}>
              {reasons.map((r) => <div key={r.r} style={css(`width:${r.w}%;background:${r.c}`)} />)}
            </div>
            <div style={css('display:flex;gap:16px;flex-wrap:wrap;font-size:13px')}>
              {reasons.map((r) => <span key={r.r} style={css('display:flex;gap:6px;align-items:center')}><span style={css(`width:10px;height:10px;border-radius:2px;background:${r.c}`)} />{r.label} <strong style={{ fontVariantNumeric: 'tabular-nums' }}>{r.n}</strong></span>)}
            </div>
            <div style={css('font-size:12px;color:var(--muted);text-wrap:pretty')}>15분 동안 조작이 없으면 세션이 유휴 종료되고 보드가 반납됩니다.</div>
          </div>
        </div>

        <div style={{ ...S.card, overflowX: 'auto' }}>
          <div style={css('padding:16px 20px;display:flex;align-items:baseline;gap:10px')}><span style={css('font-weight:var(--h-fw);font-size:16px')}>세션 기록</span><span style={css('font-size:13px;color:var(--muted)')}>행을 누르면 측정 기록을 볼 수 있습니다</span></div>
          <table style={css('width:100%;border-collapse:collapse;min-width:820px')}>
            <thead><tr>
              <th style={thR}>시작 일시</th><th style={thR}>보드</th><th style={thR}>모델</th>
              <th style={{ ...thR, textAlign: 'right' }}>사용 시간</th><th style={{ ...thR, textAlign: 'right' }}>평균 FPS</th><th style={thR}>종료 사유</th>
            </tr></thead>
            <tbody>
              {sessions.map((x) => {
                const [rl, rc] = reasonL(x.endReason)
                return (
                  <tr key={x.id} className="bs-hov" onClick={() => setSdId(x.id)} style={css(`cursor:pointer;background:${sdId === x.id ? 'var(--hover)' : 'transparent'}`)}>
                    <td style={{ ...tdR, ...css('font-variant-numeric:tabular-nums;white-space:nowrap') }}>{fmtDateTime(x.startedAt)}</td>
                    <td style={{ ...tdR, ...css('font-weight:600;color:var(--accent)') }}>{x.boardName}</td>
                    <td style={{ ...tdR, ...css('font-size:13px;color:var(--muted)') }}>{x.modelLabel}</td>
                    <td style={{ ...tdR, ...css('text-align:right;font-variant-numeric:tabular-nums') }}>{dur(x.durationSec)}</td>
                    <td style={{ ...tdR, ...css('text-align:right;font-variant-numeric:tabular-nums') }}>{x.avgFps == null ? '–' : fpsL(x.avgFps)}</td>
                    <td style={{ ...tdR, ...css(`color:${rc};font-weight:600;font-size:13px`) }}>{rl}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {sessions.length === 0 && <div style={css('padding:32px;text-align:center;color:var(--muted)')}>세션 기록이 없습니다.</div>}
        </div>

        <div style={{ ...S.card, overflowX: 'auto' }}>
          <div style={css('padding:16px 20px;font-weight:var(--h-fw);font-size:16px')}>내 업로드 모델</div>
          <table style={css('width:100%;border-collapse:collapse;min-width:720px')}>
            <thead><tr>
              <th style={thR}>GitHub 링크</th><th style={thR}>형식</th><th style={thR}>대상 보드</th><th style={{ ...thR, width: 220 }}>크기 / 보드 한도</th><th style={thR}>업로드 일시</th>
            </tr></thead>
            <tbody>
              {uploads.map((u) => {
                const w = u.uploadLimitMb ? Math.min(100, (u.sizeMb / u.uploadLimitMb) * 100).toFixed(1) : 0
                return (
                  <tr key={u.id}>
                    <td style={{ ...tdR, ...css("font-family:'JetBrains Mono',monospace;font-size:12px") }}>{u.githubUrl.replace('https://', '')}</td>
                    <td style={{ ...tdR, fontSize: 13 }}>{u.modelFormat}</td>
                    <td style={{ ...tdR, fontSize: 13 }}>{u.boardName}</td>
                    <td style={tdR}><div style={css('display:flex;flex-direction:column;gap:4px')}><span style={css('font-size:12px;font-variant-numeric:tabular-nums')}>{u.sizeMb} / {u.uploadLimitMb} MB</span><div style={css('height:6px;border-radius:3px;background:var(--track)')}><div style={css(`height:100%;width:${w}%;background:var(--c3);border-radius:3px`)} /></div></div></td>
                    <td style={{ ...tdR, ...css('font-variant-numeric:tabular-nums;font-size:13px;color:var(--muted)') }}>{fmtDateTime(u.createdAt)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
          {uploads.length === 0 && <div style={css('padding:32px;text-align:center;color:var(--muted)')}>업로드한 모델이 없습니다.</div>}
        </div>
      </div>

      {sx && <SessionDetail sx={sx} close={() => setSdId(null)} />}
    </>
  )
}

function SessionDetail({ sx, close }) {
  const [data, setData] = useState(null)
  const [type, setType] = useState(null)
  useEffect(() => {
    setData(null)
    api.get(`/api/cloud/sessions/${sx.id}/metrics`).then(setData).catch(() => {})
    // 보드 종류(측정 항목 판단)는 목록에 없어서 보드 상세에서 가져온다. 삭제된 보드면 측정값 유무로만 판단.
    api.get(`/api/cloud/boards/${sx.boardId}`).then((b) => setType(b.boardType)).catch(() => setType(null))
  }, [sx.id, sx.boardId])
  const [rl, rc] = reasonL(sx.endReason)
  const charts = METRIC_DEFS.map(([k, label, unit, c, lo, hi]) => {
    const st = data?.summary?.[k]
    const vals = (data?.buckets || []).map((b) => b[k])
    const measured = type ? hasMetric(k, type) : true
    if (!measured || !st || st.avg == null) return { k, label, has: false, stats: '측정 안 됨', c }
    const f = (v) => Number(v).toFixed(1)
    return { k, label, has: true, stats: `최소 ${f(st.min)} · 평균 ${f(st.avg)} · 최대 ${f(st.max)} ${unit}`, c, ...pathOf(vals, lo, hi == null ? Math.max(1, st.max * 1.2) : hi) }
  })
  return (
    <div style={{ ...S.drawer, width: 'min(520px,100%)', display: 'block' }}>
      <div style={css('padding:20px 24px;border-bottom:1px solid var(--divider);display:flex;gap:12px;align-items:flex-start')}>
        <div style={{ flex: 1 }}>
          <div style={css('font-size:12px;color:var(--muted)')}>세션 #{sx.id}</div>
          <div style={css('font-size:18px;font-weight:var(--h-fw)')}>{sx.boardName}</div>
          <div style={css('font-size:13px;color:var(--muted)')}>{sx.modelLabel} · {fmtDateTime(sx.startedAt)} · {dur(sx.durationSec)}</div>
        </div>
        <button className="bs-hov" onClick={close} style={S.close}>×</button>
      </div>
      <div style={css('padding:20px 24px;display:flex;flex-direction:column;gap:18px')}>
        <div style={css('font-size:12px;color:var(--muted)')}>측정 샘플 {data ? data.sampleCount.toLocaleString() : '…'}개 · 종료 사유 <span style={css(`color:${rc};font-weight:600`)}>{rl}</span></div>
        {charts.map((c) => (
          <div key={c.k} style={css('display:flex;flex-direction:column;gap:6px;padding-bottom:16px;border-bottom:1px solid var(--divider)')}>
            <div style={css('display:flex;align-items:baseline;gap:10px')}><span style={css('font-weight:600;flex:1')}>{c.label}</span><span style={css('font-size:12px;color:var(--muted);font-variant-numeric:tabular-nums')}>{c.stats}</span></div>
            {c.has && (
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" style={css('width:100%;height:64px;display:block')}>
                <path d={c.a} style={{ fill: c.c, opacity: 0.12 }} />
                <path d={c.d} style={{ fill: 'none', stroke: c.c, strokeWidth: 1.6 }} vectorEffect="non-scaling-stroke" />
              </svg>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
