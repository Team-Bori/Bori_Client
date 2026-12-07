import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, errMsg } from '../shared/api.js'
import { fpsL } from '../shared/format.js'
import { typeL } from './labels.js'
import { useStudent } from './StudentContext.js'
import { S, css } from './ui.jsx'

const STEPS = ['fetch', 'transfer', 'install', 'run']
const stepStateL = { WAITING: '대기', STARTED: '진행 중', DONE: '완료', FAILED: '실패' }

export default function DeployPage() {
  const { boardId } = useParams()
  const id = Number(boardId)
  const { me, setMe, ended, toast } = useStudent()
  const nav = useNavigate()
  const [board, setBoard] = useState(null)
  const [loadErr, setLoadErr] = useState('')
  const [tab, setTab] = useState('repo')
  const [modelSel, setModelSel] = useState(null)
  const [gh, setGh] = useState('')
  const [fmt, setFmt] = useState('ONNX')
  const [size, setSize] = useState('')
  const [startedId, setStartedId] = useState(null) // 이 화면에서 시작한 세션
  const [submitting, setSubmitting] = useState(false)
  const [fail, setFail] = useState('')
  const [lastSteps, setLastSteps] = useState(null)

  useEffect(() => {
    api.get(`/api/cloud/boards/${id}`).then((b) => {
      setBoard(b)
      setModelSel((cur) => cur ?? b.models[0]?.id ?? null)
      setFmt(b.boardType === 'MCU' ? 'TFLite Micro' : 'ONNX')
    }).catch((e) => setLoadErr(errMsg(e)))
  }, [id])

  // 내 세션이 이 보드에서 진행 중이면 그 진행 상태를 보여준다. RUNNING이 되면 세션 화면으로.
  const sess = me.session && me.session.boardId === id ? me.session : null
  useEffect(() => { if (sess) setLastSteps(sess.steps) }, [sess])
  useEffect(() => {
    if (sess?.phase === 'RUNNING') nav('/session', { replace: true })
  }, [sess?.phase, nav])
  useEffect(() => {
    if (ended && startedId && ended.sessionId === startedId && ended.reason === 'FAILED') {
      setFail(ended.message || '배포에 실패했습니다.')
      setStartedId(null)
    }
  }, [ended, startedId])

  if (loadErr) return <div style={css('padding:48px;text-align:center;color:var(--muted)')}>{loadErr}</div>
  if (!board) return null

  const running = !!sess || submitting
  const ghValid = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+/.test(gh.trim())
  const sz = Number(size), limit = board.uploadLimitMb, sizeOk = size !== '' && sz > 0 && sz <= limit
  const busyOther = ['BUSY', 'RESERVED'].includes(board.availability) && !sess
  const blocked = ['OFFLINE', 'MAINTENANCE', 'BROKEN', 'NOT_EXECUTABLE'].includes(board.availability)
  const warn = me.session && !sess ? '이미 실행 중인 세션이 있어 배포할 수 없습니다.'
    : busyOther ? '다른 사용자가 사용 중인 보드입니다.'
    : blocked && !sess ? '지금은 접속할 수 없는 보드입니다(오프라인·점검중·고장).' : ''
  const ready = tab === 'repo' ? !!modelSel : ghValid && sizeOk
  const disabled = !ready || !!warn || running
  const pi = board.piName || 'relay-pi'

  let hint = '저장소 링크 또는 폴더 링크(…/tree/main/폴더)를 입력하세요. 그 위치에 bori.yaml이 있어야 합니다.', hintC = 'var(--muted)'
  if (gh && !ghValid) { hint = 'https://github.com/사용자/저장소 형식으로 입력하세요.'; hintC = 'var(--err)' }
  else if (size !== '' && sz > limit) { hint = `업로드 한도 ${limit} MB를 넘습니다.`; hintC = 'var(--err)' }

  const labels = {
    fetch: tab === 'repo' ? '검증 모델 저장소(GitHub)에서 가져오기' : 'GitHub에서 모델 가져오기 (검수 생략)',
    transfer: `AWS 서버 → ${pi} 전송`,
    install: `${board.host} (${board.usbSlot || '-'})에 설치`,
    run: '모델 실행',
  }
  const stepOf = (k) => (sess?.steps || (fail ? lastSteps : null))?.find((s) => s.step === k)
  const models = board.models
  const selModel = models.find((m) => m.id === modelSel)

  const deploy = async () => {
    if (disabled) return
    setSubmitting(true); setFail(''); setLastSteps(null)
    try {
      const body = tab === 'repo' ? { aiModelId: modelSel } : { githubUrl: gh.trim(), modelFormat: fmt, sizeMb: sz }
      const s = await api.post(`/api/cloud/boards/${id}/sessions`, body)
      setStartedId(s.id)
      setMe((m) => ({ ...m, session: s, queue: m.queue?.boardId === id ? null : m.queue }))
      toast(`${board.name}에 배포를 시작했습니다.`, 'info', 4)
    } catch (e) {
      setFail(errMsg(e))
    } finally {
      setSubmitting(false)
    }
  }

  const tabSt = (a) => css(`height:44px;padding:0 12px;border:0;border-bottom:3px solid ${a ? 'var(--accent)' : 'transparent'};background:transparent;color:${a ? 'var(--accent)' : 'var(--muted)'};font-weight:600;cursor:pointer`)

  return (
    <div style={css('display:flex;flex-direction:column;gap:20px')}>
      <div style={css('display:flex;gap:6px;font-size:13px;color:var(--muted)')}><a href="#" onClick={(e) => { e.preventDefault(); nav('/boards') }}>클라우딩 보드</a><span>/</span><span>{board.name}</span><span>/</span><span>모델 배포</span></div>
      <div>
        <h1 style={S.h1}>모델 선택 및 실행</h1>
        <p style={css('margin:4px 0 0;color:var(--muted)')}>{board.name} · {typeL(board.boardType)} · {board.spec}</p>
      </div>
      {warn && <div style={css('padding:12px 16px;border-radius:var(--ctl-r);border:1px solid var(--warn);background:color-mix(in srgb, var(--warn) 10%, transparent)')}>{warn}</div>}
      {fail && <div style={css('padding:12px 16px;border-radius:var(--ctl-r);border:1px solid var(--err);background:color-mix(in srgb, var(--err) 8%, transparent)')}>{fail}</div>}
      <div style={css('display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:20px;align-items:start')}>
        <div style={{ ...S.card, overflow: 'hidden' }}>
          <div style={css('display:flex;gap:4px;padding:0 16px;border-bottom:1px solid var(--divider)')}>
            {[['repo', '검증 모델'], ['custom', '자체 학습 모델']].map(([t, label]) => (
              <button key={t} onClick={() => !running && setTab(t)} style={tabSt(tab === t)}>{label}</button>
            ))}
          </div>
          {tab === 'repo' && (
            <div style={css('padding:16px;display:flex;flex-direction:column;gap:10px')}>
              <div style={css('font-size:13px;color:var(--muted);text-wrap:pretty')}>개발팀이 오픈소스를 검토·가공해 GitHub 저장소에 올린 검증 모델 중 이 보드에서 실행할 수 있는 모델입니다.</div>
              {models.length === 0 && <div style={css('font-size:13px;color:var(--muted)')}>이 보드에 등록된 검증 모델이 없습니다.</div>}
              {models.map((m) => {
                const a = modelSel === m.id
                return (
                  <button key={m.id} onClick={() => !running && setModelSel(m.id)} style={css(`display:grid;grid-template-columns:20px minmax(0,1fr) auto;gap:12px;align-items:start;text-align:left;padding:14px;border-radius:var(--ctl-r);border:${a ? '2px' : '1px'} solid ${a ? 'var(--accent)' : 'var(--border)'};background:${a ? 'color-mix(in srgb, var(--accent) 6%, transparent)' : 'transparent'};cursor:pointer`)}>
                    <span style={css(`width:16px;height:16px;margin-top:2px;border-radius:50%;border:2px solid ${a ? 'var(--accent)' : 'var(--border)'};display:grid;place-items:center`)}><span style={css(`width:8px;height:8px;border-radius:50%;background:${a ? 'var(--accent)' : 'transparent'}`)} /></span>
                    <span style={css('display:flex;flex-direction:column;gap:2px;min-width:0')}>
                      <span style={{ fontWeight: 600 }}>{m.name} <span style={css('font-weight:400;color:var(--muted)')}>· {m.format}</span></span>
                      <span style={css('font-size:13px;color:var(--muted);text-wrap:pretty')}>{m.description}</span>
                    </span>
                    <span style={css('text-align:right;font-size:13px;font-variant-numeric:tabular-nums')}><span style={css('display:block;font-weight:600')}>{m.runCount ? fpsL(m.avgFps) : '–'}</span><span style={{ color: 'var(--muted)' }}>{m.runCount ? `정확도 ${m.avgAccuracy.toFixed(1)}%` : '실행 기록 없음'}</span></span>
                  </button>
                )
              })}
            </div>
          )}
          {tab === 'custom' && (
            <div style={css('padding:16px;display:flex;flex-direction:column;gap:14px')}>
              <label style={css('display:flex;flex-direction:column;gap:6px')}>
                <span style={{ fontWeight: 600 }}>GitHub 링크</span>
                <input value={gh} disabled={running} onChange={(e) => setGh(e.target.value)} placeholder="https://github.com/사용자/저장소" style={css(`height:36px;padding:0 10px;border:1px solid ${gh && !ghValid ? 'var(--err)' : 'var(--input-bd)'};border-radius:var(--ctl-r);background:var(--input-bg);font-family:'JetBrains Mono',monospace;font-size:13px`)} />
              </label>
              <div style={css('display:grid;grid-template-columns:1fr 1fr;gap:12px')}>
                <label style={css('display:flex;flex-direction:column;gap:6px')}>
                  <span style={{ fontWeight: 600 }}>모델 형식</span>
                  <select value={fmt} disabled={running} onChange={(e) => setFmt(e.target.value)} style={css('height:36px;padding:0 8px;border:1px solid var(--input-bd);border-radius:var(--ctl-r);background:var(--input-bg)')}>
                    {(board.boardType === 'MCU' ? ['TFLite Micro', 'TFLite'] : ['ONNX', 'TensorRT', 'TFLite', 'PyTorch']).map((f) => <option key={f} value={f}>{f}</option>)}
                  </select>
                </label>
                <label style={css('display:flex;flex-direction:column;gap:6px')}>
                  <span style={{ fontWeight: 600 }}>크기 (MB)</span>
                  <input type="number" min="0" value={size} disabled={running} onChange={(e) => setSize(e.target.value)} style={css(`height:36px;padding:0 10px;border:1px solid ${size !== '' && !sizeOk ? 'var(--err)' : 'var(--input-bd)'};border-radius:var(--ctl-r);background:var(--input-bg);font-variant-numeric:tabular-nums`)} />
                </label>
              </div>
              <div style={css(`font-size:12px;color:${hintC}`)}>{hint}</div>
              <div style={css('display:grid;grid-template-columns:1fr 1fr;gap:12px;padding:12px;border-radius:var(--ctl-r);background:var(--hover)')}>
                <div><div style={css('font-size:12px;color:var(--muted)')}>이 보드 업로드 한도</div><div style={{ fontWeight: 600 }}>{limit} MB</div></div>
                <div><div style={css('font-size:12px;color:var(--muted)')}>검수</div><div style={{ fontWeight: 600 }}>생략 · 즉시 배포</div></div>
              </div>
            </div>
          )}
        </div>

        <div style={{ ...S.card, ...css('padding:20px;display:flex;flex-direction:column;gap:16px') }}>
          <div style={css('font-weight:var(--h-fw);font-size:16px')}>배포 요약</div>
          <div style={css('display:grid;grid-template-columns:72px 1fr;gap:8px;font-size:13px')}>
            <span style={{ color: 'var(--muted)' }}>보드</span><span style={{ fontWeight: 600 }}>{board.name}</span>
            <span style={{ color: 'var(--muted)' }}>모델</span><span style={css('font-weight:600;word-break:break-all')}>{sess ? sess.modelLabel : tab === 'repo' ? (selModel ? `${selModel.name} (검증 모델)` : '선택 안 됨') : ghValid ? `${gh.trim().replace('https://', '')} · ${fmt}${sizeOk ? ` · ${sz} MB` : ''}` : '링크 입력 필요'}</span>
            <span style={{ color: 'var(--muted)' }}>경유</span><span style={css("font-family:'JetBrains Mono',monospace;font-size:12px")}>AWS → {pi} → {board.usbSlot || '-'}</span>
          </div>
          <div style={css('display:flex;flex-direction:column')}>
            {STEPS.map((k) => {
              const st = stepOf(k)?.state || 'WAITING'
              const done = st === 'DONE', cur = st === 'STARTED', failed = st === 'FAILED'
              const c = done ? 'var(--ok)' : cur ? 'var(--accent)' : failed ? 'var(--err)' : 'var(--muted)'
              return (
                <div key={k} style={css('display:grid;grid-template-columns:20px 1fr auto;gap:10px;align-items:center;padding:9px 0;border-top:1px solid var(--divider)')}>
                  <span style={css(`width:12px;height:12px;border-radius:50%;background:${done ? 'var(--ok)' : failed ? 'var(--err)' : 'transparent'};border:2px solid ${done ? 'var(--ok)' : cur ? 'var(--accent)' : failed ? 'var(--err)' : 'var(--border)'}`)} />
                  <span style={{ fontSize: 13 }}>{labels[k]}{stepOf(k)?.message ? <span style={css('display:block;font-size:12px;color:var(--muted)')}>{stepOf(k).message}</span> : null}</span>
                  <span style={css(`font-size:12px;color:${c};font-weight:600`)}>{stepStateL[st]}</span>
                </div>
              )
            })}
          </div>
          <button onClick={deploy} disabled={disabled} style={css(`height:38px;border:0;border-radius:var(--btn-r);background:${disabled ? 'var(--track)' : 'var(--accent)'};color:${disabled ? 'var(--muted)' : 'var(--on-accent)'};font-weight:var(--btn-fw);cursor:pointer`)}>{running ? '배포 중…' : '배포 및 실행'}</button>
        </div>
      </div>
    </div>
  )
}
