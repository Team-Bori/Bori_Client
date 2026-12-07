import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api, errMsg } from '../shared/api.js'
import { hms, mmss } from '../shared/format.js'
import { METRIC_DEFS, RANGES, hasMetric, rangeL, rangeShort } from './labels.js'
import { useStudent } from './StudentContext.js'
import { ldt, useNow } from './time.js'
import { S, css, pathOf } from './ui.jsx'

export default function SessionPage() {
  const { me, toast, latest, serial } = useStudent()
  const nav = useNavigate()
  const s = me.session

  if (!s) {
    return (
      <div style={css('padding:64px 24px;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center')}>
        <div style={css('font-size:18px;font-weight:var(--h-fw)')}>실행 중인 세션이 없습니다</div>
        <div style={{ color: 'var(--muted)' }}>클라우딩 보드를 선택해 모델을 실행하세요. 지난 세션 기록은 내 사용량에서 볼 수 있습니다.</div>
        <div style={css('display:flex;gap:8px')}>
          <button onClick={() => nav('/boards')} style={S.btnPrimary}>보드 목록</button>
          <button onClick={() => nav('/usage')} style={S.btnNormal}>내 사용량</button>
        </div>
      </div>
    )
  }
  if (s.phase !== 'RUNNING') {
    return (
      <div style={css('padding:64px 24px;text-align:center;display:flex;flex-direction:column;gap:12px;align-items:center')}>
        <div style={css('font-size:18px;font-weight:var(--h-fw)')}>모델을 배포하는 중입니다</div>
        <div style={{ color: 'var(--muted)' }}>{s.boardName} · {s.modelLabel}</div>
        <button onClick={() => nav(`/boards/${s.boardId}/deploy`)} style={S.btnPrimary}>배포 진행 보기</button>
      </div>
    )
  }
  return <LiveSession s={s} toast={toast} latest={latest} serial={serial} />
}

function LiveSession({ s, toast, latest, serial }) {
  const now = useNow()
  const [range, setRange] = useState(300)
  const [ddOpen, setDdOpen] = useState(false)
  const [paused, setPaused] = useState(false)
  const [bigK, setBigK] = useState('fps')
  const [data, setData] = useState(null)
  const [ending, setEnding] = useState(false)
  const serialRef = useRef(null)
  const mcu = s.boardType === 'MCU'

  useEffect(() => {
    if (paused) return
    let alive = true
    const load = () => api.get(`/api/cloud/sessions/${s.id}/metrics?range=${range}`).then((d) => alive && setData(d)).catch(() => {})
    load()
    const t = setInterval(load, range <= 900 ? 2000 : 10000)
    return () => { alive = false; clearInterval(t) }
  }, [s.id, range, paused])
  useEffect(() => { if (serialRef.current) serialRef.current.scrollTop = serialRef.current.scrollHeight }, [serial])

  const elapsed = (now - ldt(s.startedAt)) / 1000
  const idle = Math.max(0, (ldt(s.lastActiveAt) - now) / 1000 + s.idleTimeoutSec)
  const idleC = idle < 60 ? 'var(--err)' : idle < 300 ? 'var(--warn)' : 'var(--text)'
  const rl = rangeL(range)

  const end = async () => {
    if (ending) return
    setEnding(true)
    try { await api.post(`/api/cloud/sessions/${s.id}/end`) } catch (e) { toast(errMsg(e), 'warn'); setEnding(false) }
  }

  const buckets = data?.buckets || []
  const tiles = METRIC_DEFS.map(([k, label, unit, c, lo, hi]) => {
    if (!hasMetric(k, s.boardType)) return { k, label, value: '—', unit: '', sub: k === 'powerW' ? '이 보드는 전력 측정을 지원하지 않습니다' : 'MCU 보드는 측정하지 않습니다', c: 'var(--muted)', d: '', a: '', op: 0.55, has: false }
    const v = buckets.map((b) => b[k])
    const st = data?.summary?.[k] || {}
    const mx = st.max ?? 0, mn = st.min ?? 0, av = st.avg ?? 0
    const top = hi == null ? Math.max(1, mx * 1.25) : hi
    const cur = (!paused && latest ? latest[k] : null) ?? data?.latest?.[k] ?? null
    const f = (x) => (x == null ? '—' : Number(x).toFixed(k === 'memPct' || k === 'cpuPct' ? 0 : 1))
    return { k, label, unit, c, ...pathOf(v, lo, top), op: 1, has: true, lo, top, value: f(cur), sub: st.avg == null ? `${rl} 측정값 없음` : `${rl} 평균 ${f(av)} · 최대 ${f(mx)}`, stats: st.avg == null ? `${rl} · 측정값 없음` : `${rl} · 최소 ${f(mn)} · 평균 ${f(av)} · 최대 ${f(mx)} ${unit}` }
  })
  const bk = tiles.find((x) => x.k === bigK && x.has) ? bigK : 'fps'
  const big = tiles.find((x) => x.k === bk)
  const yf = (x) => (x >= 10 ? Math.round(x) : x.toFixed(1))
  const from = data ? ldt(data.from).getTime() : now - range * 1000
  const to = data ? ldt(data.to).getTime() : now
  const span = to - from || 1
  const z = (n) => String(n).padStart(2, '0')
  const fmtT = (t) => { const d = new Date(t); return range <= 900 ? `${z(d.getHours())}:${z(d.getMinutes())}:${z(d.getSeconds())}` : `${z(d.getHours())}:${z(d.getMinutes())}` }
  const startT = ldt(s.startedAt).getTime()
  const preW = startT > from ? Math.min(100, ((startT - from) / span) * 100) : 0

  return (
    <div style={css('display:flex;flex-direction:column;gap:20px')}>
      <div style={css('display:flex;gap:16px;align-items:flex-end;flex-wrap:wrap')}>
        <div style={css('flex:1;min-width:260px')}>
          <div style={css('display:flex;gap:8px;align-items:center')}><span style={css('width:8px;height:8px;border-radius:50%;background:var(--ok)')} /><span style={css('font-size:13px;color:var(--ok);font-weight:600')}>실행 중</span><span style={css('font-size:13px;color:var(--muted)')}>· {hms(elapsed)}</span></div>
          <h1 style={css('margin:4px 0 0;font-size:24px;font-weight:var(--h-fw)')}>{s.boardName}</h1>
          <div style={css('color:var(--muted);font-size:13px')}>{s.modelLabel} · <span style={{ fontFamily: "'JetBrains Mono',monospace" }}>{s.host}</span></div>
        </div>
        <div style={css('display:flex;flex-direction:column;align-items:flex-end;gap:2px')}>
          <div style={css('font-size:12px;color:var(--muted)')}>유휴 자동 종료까지</div>
          <div style={css(`font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;color:${idleC}`)}>{mmss(idle)}</div>
        </div>
        <button onClick={end} disabled={ending} style={S.btnNormal}>{ending ? '종료 중…' : '세션 종료 · 반납'}</button>
      </div>

      {mcu && <div style={css('padding:12px 16px;border-radius:var(--ctl-r);border:1px solid var(--info);background:color-mix(in srgb, var(--info) 8%, transparent);font-size:13px;text-wrap:pretty')}>MCU 보드는 추론 속도·메모리 사용률·정확도만 측정합니다. 정확도는 실행 직후 한 번 재며, 재는 동안(최대 약 30초) 다른 지표가 잠시 멈춥니다.</div>}

      <div style={css('display:flex;gap:12px;align-items:center;flex-wrap:wrap')}>
        <div style={css(`font-size:12px;color:${paused ? 'var(--warn)' : 'var(--ok)'}`)}>{paused ? `일시정지 · ${fmtT(to)} 기준` : '실시간 · 1초 간격 수집'}</div>
        <div style={{ flex: 1 }} />
        <div style={css('display:flex;gap:6px;align-items:center')}>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setDdOpen(!ddOpen)} style={css(`display:flex;align-items:center;gap:8px;height:32px;padding:0 10px 0 4px;border:1px solid ${ddOpen ? 'var(--accent)' : 'var(--input-bd)'};border-radius:var(--ctl-r);background:var(--input-bg);min-width:200px;cursor:pointer;text-align:left`)}>
              <span style={css('height:24px;min-width:38px;padding:0 8px;border-radius:4px;background:var(--track);display:grid;place-items:center;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums')}>{rangeShort(range)}</span>
              <span style={css('flex:1;font-size:13px')}>최근 {rl}</span>
              <span style={css('font-size:10px;color:var(--muted)')}>{ddOpen ? '▲' : '▼'}</span>
            </button>
            {ddOpen && (
              <>
                <div onClick={() => setDdOpen(false)} style={css('position:fixed;inset:0;z-index:20')} />
                <div style={css('position:absolute;right:0;top:38px;z-index:21;width:240px;background:var(--panel);border:1px solid var(--border);border-radius:var(--ctl-r);box-shadow:0 12px 32px rgba(0,0,0,.2);padding:6px;display:flex;flex-direction:column;gap:2px')}>
                  <div style={css('font-size:11px;color:var(--muted);font-weight:600;padding:6px 10px 4px')}>조회 범위</div>
                  {RANGES.map((r) => {
                    const a = range === r
                    return (
                      <button key={r} className="bs-hov" onClick={() => { setRange(r); setDdOpen(false) }} style={css(`display:flex;align-items:center;gap:10px;height:34px;padding:0 10px;border:0;border-radius:calc(var(--ctl-r) - 2px);background:${a ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent'};color:${a ? 'var(--accent)' : 'var(--text)'};cursor:pointer;text-align:left`)}>
                        <span style={css(`min-width:38px;height:22px;padding:0 6px;border-radius:4px;background:${a ? 'var(--accent)' : 'var(--track)'};color:${a ? 'var(--on-accent)' : 'var(--text)'};display:grid;place-items:center;font-size:12px;font-weight:600;font-variant-numeric:tabular-nums`)}>{rangeShort(r)}</span>
                        <span style={css(`flex:1;font-size:13px;font-weight:${a ? '600' : '400'}`)}>최근 {rangeL(r)}</span>
                        <span style={css('font-size:12px;color:var(--accent)')}>{a ? '✓' : ''}</span>
                      </button>
                    )
                  })}
                  <div style={css('border-top:1px solid var(--divider);margin:4px 0 0;padding:8px 10px 4px;font-size:11px;color:var(--muted);text-wrap:pretty')}>세션 시작 전 구간은 빗금으로 표시됩니다.</div>
                </div>
              </>
            )}
          </div>
          <button onClick={() => setPaused(!paused)} title={paused ? '실시간 갱신 재개' : '그래프 갱신 멈춤'} style={css(`height:32px;min-width:52px;padding:0 10px;border-radius:var(--ctl-r);border:1px solid var(--input-bd);background:${paused ? 'var(--accent)' : 'transparent'};color:${paused ? 'var(--on-accent)' : 'var(--text)'};font-size:12px;font-weight:600;cursor:pointer`)}>{paused ? '재개' : '일시정지'}</button>
        </div>
      </div>

      <div style={css('display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:16px')}>
        {tiles.map((k) => (
          <div key={k.k} style={{ ...S.card, ...css(`padding:16px;display:flex;flex-direction:column;gap:6px;opacity:${k.op}`) }}>
            <div style={css('font-size:13px;color:var(--muted)')}>{k.label}</div>
            <div style={css('display:flex;align-items:baseline;gap:4px')}><span style={css('font-size:26px;font-weight:700;font-variant-numeric:tabular-nums')}>{k.value}</span><span style={{ color: 'var(--muted)' }}>{k.unit}</span></div>
            <svg viewBox="0 0 100 32" preserveAspectRatio="none" style={css('width:100%;height:40px;display:block')}>
              <path d={k.a} style={{ fill: k.c, opacity: 0.12 }} />
              <path d={k.d} style={{ fill: 'none', stroke: k.c, strokeWidth: 1.6 }} vectorEffect="non-scaling-stroke" />
            </svg>
            <div style={css('font-size:12px;color:var(--muted)')}>{k.sub}</div>
          </div>
        ))}
      </div>

      <div style={css('display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px')}>
        <div style={{ ...S.card, ...css('padding:20px;display:flex;flex-direction:column;gap:12px;grid-column:1/-1;min-width:0') }}>
          <div style={css('display:flex;align-items:center;gap:12px;flex-wrap:wrap')}>
            <div style={css('font-weight:var(--h-fw);font-size:16px')}>{big.label}</div>
            <div style={css('font-size:13px;color:var(--muted);font-variant-numeric:tabular-nums')}>{big.stats}</div>
            <div style={{ flex: 1 }} />
            <div style={css('display:flex;gap:6px;flex-wrap:wrap')}>
              {tiles.filter((x) => x.has).map((x) => {
                const a = x.k === bk
                return <button key={x.k} onClick={() => setBigK(x.k)} style={css(`height:26px;padding:0 10px;border-radius:999px;border:1px solid ${a ? x.c : 'var(--border)'};background:transparent;color:${a ? x.c : 'var(--muted)'};font-size:12px;font-weight:600;cursor:pointer`)}>{x.label}</button>
              })}
            </div>
          </div>
          <div style={css('display:grid;grid-template-columns:40px 1fr;gap:6px 8px')}>
            <div style={css('display:flex;flex-direction:column;justify-content:space-between;font-size:11px;color:var(--muted);text-align:right;font-variant-numeric:tabular-nums')}><span>{yf(big.top)}</span><span>{yf((big.top + big.lo) / 2)}</span><span>{big.lo}</span></div>
            <div style={css('position:relative;height:220px;border-left:1px solid var(--divider);border-bottom:1px solid var(--divider);overflow:hidden')}>
              <div style={css('position:absolute;left:0;right:0;top:0;border-top:1px dashed var(--divider)')} />
              <div style={css('position:absolute;left:0;right:0;top:50%;border-top:1px dashed var(--divider)')} />
              {preW > 0 && (
                <>
                  <div style={css(`position:absolute;left:0;top:0;bottom:0;width:${preW.toFixed(2)}%;background:repeating-linear-gradient(135deg,var(--track) 0 6px,transparent 6px 12px)`)} />
                  <div style={css(`position:absolute;left:${preW.toFixed(2)}%;top:0;bottom:0;border-left:1px dashed var(--muted)`)} />
                  <span style={css(`position:absolute;left:calc(${preW.toFixed(2)}% + 6px);top:4px;font-size:11px;color:var(--muted);white-space:nowrap`)}>세션 시작</span>
                </>
              )}
              <svg viewBox="0 0 100 32" preserveAspectRatio="none" style={css('position:absolute;inset:0;width:100%;height:100%')}>
                <path d={big.a} style={{ fill: big.c, opacity: 0.14 }} />
                <path d={big.d} style={{ fill: 'none', stroke: big.c, strokeWidth: 2 }} vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div />
            <div style={css('display:flex;justify-content:space-between;font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums')}>
              {[0, 1, 2, 3, 4].map((i) => <span key={i}>{fmtT(from + (span * i) / 4)}</span>)}
            </div>
          </div>
        </div>
        {mcu && (
          <div ref={serialRef} style={css("background:#0b0f14;border-radius:var(--radius);padding:16px;display:flex;flex-direction:column;gap:8px;color:#c9d1d9;font-family:'JetBrains Mono',monospace;font-size:12px;min-height:200px;max-height:360px;overflow-y:auto;grid-column:1/-1")}>
            <div style={{ color: '#7d8590' }}>시리얼 출력 · 115200 baud · 읽기 전용</div>
            {serial.length === 0 && <div style={{ color: '#7d8590' }}>출력 대기 중…</div>}
            {serial.map((l, i) => <div key={i} style={{ whiteSpace: 'pre-wrap' }}>{l}</div>)}
          </div>
        )}
      </div>
    </div>
  )
}
