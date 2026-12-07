import { useCallback, useEffect, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { hms, parseLdt } from '../shared/format.js'
import { Drawer, Empty, Field, HEALTH_L, PageHead, S, Table, TYPE_L, usePoll, useUi, who } from './ui.jsx'

const HEAD = ['보드', '릴레이 Pi · 슬롯', '연결', '상태', '현재 사용', '업로드 한도', ''].map((label) => ({ label }))
HEAD[6].style = { padding: 0 }

export default function CloudBoards() {
  const ui = useUi()
  const [boards, setBoards] = useState(null)
  const [limitDraft, setLimitDraft] = useState({})
  const [drawer, setDrawer] = useState(null) // {id|null}
  const [now, setNow] = useState(Date.now())

  const load = useCallback(() => {
    api.get('/api/admin/cloud-boards').then(setBoards).catch((e) => ui.toast(errMsg(e), 'err'))
  }, [ui])
  // 연결·사용 상태는 서버 push가 없어 5초마다 다시 받는다.
  usePoll(load, 5000)
  useEffect(() => { const iv = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(iv) }, [])

  const list = boards || []
  const cnt = { free: 0, busy: 0, MAINTENANCE: 0, BROKEN: 0, offline: 0 }
  list.forEach((b) => {
    if (!b.online) cnt.offline++
    else if (b.status !== 'NORMAL') cnt[b.status]++
    else if (b.currentSession) cnt.busy++
    else cnt.free++
  })
  const summary = [['사용가능', cnt.free, 'var(--ok)'], ['사용중', cnt.busy, 'var(--info)'], ['점검중', cnt.MAINTENANCE, 'var(--warn)'], ['고장', cnt.BROKEN, 'var(--err)'], ['오프라인', cnt.offline, 'var(--neutral)']]

  const changeStatus = async (b, v) => {
    try {
      await api.patch(`/api/admin/cloud-boards/${b.id}/status`, { status: v })
      ui.toast(`${b.name} 상태를 ${HEALTH_L[v]}(으)로 바꿨습니다.`)
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }
  const commitLimit = async (b) => {
    const v = limitDraft[b.id]
    if (v == null) return
    const nv = Math.max(0, Number(v) || 0)
    setLimitDraft(({ [b.id]: _, ...rest }) => rest)
    if (nv === b.uploadLimitMb) return
    try {
      await api.patch(`/api/admin/cloud-boards/${b.id}/upload-limit`, { uploadLimitMb: nv })
      ui.toast(`${b.name} 업로드 한도를 ${nv} MB로 바꿨습니다.`)
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }
  const forceEnd = async (b) => {
    const c = b.currentSession, u = who(c.userName, c.studentNo)
    const ok = await ui.confirm({ title: '세션 강제 종료', body: `${u}의 ${b.name} 세션을 종료합니다. 학생 화면에는 강제 종료로 기록됩니다.`, ok: '강제 종료' })
    if (!ok) return
    try {
      await api.post(`/api/admin/cloud-boards/${b.id}/force-end`)
      ui.toast(`${u} 세션을 강제 종료했습니다.`, 'warn')
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }
  const del = async (b) => {
    const ok = await ui.confirm({
      title: '보드 삭제',
      body: b.currentSession ? `${b.name}은(는) 현재 사용 중입니다. 삭제하면 진행 중인 세션도 끊깁니다.` : `${b.name}을(를) 삭제합니다. 지난 이력은 남습니다.`,
      ok: '삭제',
    })
    if (!ok) return
    try {
      await api.del(`/api/admin/cloud-boards/${b.id}`)
      ui.toast(`${b.name}을(를) 삭제했습니다.`, 'warn')
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHead title="클라우딩 보드" desc="보드 등록·수정·삭제, 상태와 업로드 한도 설정, 사용 중 세션 강제 종료"
        action={<button onClick={() => setDrawer({ id: null })} style={S.btnPrimary}>보드 등록</button>} />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {summary.map(([label, n, c]) => (
          <div key={label} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: '6px 12px', borderRadius: 999, border: '1px solid var(--border)', fontSize: 13 }}>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: c }} />{label} <strong>{n}</strong>
          </div>
        ))}
      </div>
      <Table minWidth={1080} head={HEAD}>
        {list.map((b) => {
          const cur = b.currentSession
          const statusC = { NORMAL: 'var(--ok)', MAINTENANCE: 'var(--warn)', BROKEN: 'var(--err)' }[b.status]
          const elapsed = cur ? hms((now - parseLdt(cur.startedAt).getTime()) / 1000) : ''
          return (
            <tr key={b.id}>
              <td style={S.td}><div style={{ fontWeight: 600 }}>{b.name}</div><div style={{ fontSize: 12, color: 'var(--muted)' }}>{TYPE_L[b.boardType]} · <span style={S.mono}>{b.host}</span></div></td>
              <td style={{ ...S.td, fontSize: 13 }}><span style={S.mono}>{b.piName}</span><div style={{ color: 'var(--muted)', fontSize: 12 }}>{b.usbSlot}</div></td>
              <td style={{ ...S.td, fontSize: 13, fontWeight: 600, color: b.online ? (b.executeAble ? 'var(--ok)' : 'var(--warn)') : 'var(--neutral)' }}>
                {b.online ? (b.executeAble ? '온라인' : '온라인 · 실행 불가') : '오프라인'}
              </td>
              <td style={S.td}>
                <select value={b.status} onChange={(e) => changeStatus(b, e.target.value)} style={{ height: 32, padding: '0 8px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', color: statusC, fontWeight: 600 }}>
                  <option value="NORMAL">{cur ? '정상 (사용중)' : '정상 (사용가능)'}</option><option value="MAINTENANCE">점검중</option><option value="BROKEN">고장</option>
                </select>
              </td>
              <td style={{ ...S.td, fontSize: 13 }}>
                {cur ? (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                    <div><div style={{ fontWeight: 600 }}>{who(cur.userName, cur.studentNo)}</div><div style={{ color: 'var(--muted)', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{cur.modelLabel} · {elapsed}</div></div>
                    <button onClick={() => forceEnd(b)} style={{ height: 28, padding: '0 10px', borderRadius: 'var(--btn-r)', border: '1px solid var(--err)', background: 'transparent', color: 'var(--err)', fontSize: 12, fontWeight: 600, cursor: 'pointer', whiteSpace: 'nowrap' }}>강제 종료</button>
                  </div>
                ) : <span style={{ color: 'var(--muted)' }}>—</span>}
              </td>
              <td style={S.td}>
                <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                  <input type="number" min="0" value={limitDraft[b.id] ?? b.uploadLimitMb}
                    onChange={(e) => setLimitDraft((d) => ({ ...d, [b.id]: e.target.value }))}
                    onBlur={() => commitLimit(b)} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                    style={{ height: 32, width: 84, padding: '0 8px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', fontVariantNumeric: 'tabular-nums' }} />
                  <span style={{ color: 'var(--muted)', fontSize: 13 }}>MB</span>
                </div>
              </td>
              <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>
                <button className="ba-hov" onClick={() => setDrawer({ id: b.id })} style={S.btnLink}>수정</button>
                <button className="ba-hov" onClick={() => del(b)} style={{ ...S.btnLink, color: 'var(--err)' }}>삭제</button>
              </td>
            </tr>
          )
        })}
        {boards && list.length === 0 && <tr><td colSpan={7}><Empty>등록된 클라우딩 보드가 없습니다.</Empty></td></tr>}
      </Table>
      {drawer && <CloudDrawer board={list.find((b) => b.id === drawer.id)} onClose={() => setDrawer(null)} onSaved={() => { setDrawer(null); load() }} />}
    </div>
  )
}

function CloudDrawer({ board, onClose, onSaved }) {
  const ui = useUi()
  const [pis, setPis] = useState([])
  const [models, setModels] = useState([])
  const [busy, setBusy] = useState(false)
  const [f, setF] = useState(() => board
    ? { name: board.name, spec: board.spec || '', boardType: board.boardType, host: board.host, piId: String(board.piId), usbSlot: board.usbSlot, serialCode: board.serialCode, uploadLimitMb: board.uploadLimitMb, executeAble: board.executeAble, modelIds: board.modelIds.slice() }
    : { name: '', spec: '', boardType: 'JETSON', host: '', piId: '', usbSlot: '', serialCode: '', uploadLimitMb: 100, executeAble: true, modelIds: [] })

  useEffect(() => {
    api.get('/api/admin/pis').then((l) => {
      setPis(l)
      setF((x) => (x.piId || !l.length ? x : { ...x, piId: String(l[0].id) }))
    }).catch(() => {})
    api.get('/api/admin/models').then(setModels).catch(() => {})
  }, [])

  const set = (k) => (e) => { const v = k === 'executeAble' ? e.target.checked : e.target.value; setF((x) => ({ ...x, [k]: v })) }
  const toggleModel = (id) => setF((x) => ({ ...x, modelIds: x.modelIds.includes(id) ? x.modelIds.filter((m) => m !== id) : x.modelIds.concat(id) }))

  const submit = async () => {
    if (!f.name.trim()) { ui.toast('보드명을 입력하세요.', 'warn'); return }
    if (!f.piId) { ui.toast('릴레이 Pi를 먼저 등록하세요.', 'warn'); return }
    setBusy(true)
    const body = { ...f, name: f.name.trim(), piId: Number(f.piId), uploadLimitMb: Number(f.uploadLimitMb) || 0 }
    try {
      if (board) {
        await api.put(`/api/admin/cloud-boards/${board.id}`, body)
        ui.toast('보드 정보를 수정했습니다.')
      } else {
        await api.post('/api/admin/cloud-boards', body)
        ui.toast('클라우딩 보드를 등록했습니다. 릴레이 Pi에 연결되면 온라인으로 바뀝니다.')
      }
      onSaved()
    } catch (e) {
      ui.toast(errMsg(e), 'err')
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer title={`클라우딩 보드 ${board ? '수정' : '등록'}`} submit={board ? '저장' : '등록'} onSubmit={submit} onClose={onClose} busy={busy}>
      <Field label="보드명"><input value={f.name} onChange={set('name')} placeholder="예: Jetson Orin NX 16GB" style={S.input} /></Field>
      <Field label="사양"><textarea value={f.spec} onChange={set('spec')} rows={2} placeholder="CPU · RAM · 스토리지 · 가속기" style={{ padding: '8px 10px', border: '1px solid var(--input-bd)', borderRadius: 'var(--ctl-r)', background: 'var(--input-bg)', resize: 'vertical' }} /></Field>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
        <Field label="보드 종류">
          <select value={f.boardType} onChange={set('boardType')} style={S.select}><option value="JETSON">Jetson</option><option value="SBC">SBC</option><option value="MCU">MCU</option></select>
        </Field>
        <Field label="접속 호스트"><input value={f.host} onChange={set('host')} placeholder="orin-02" style={{ ...S.input, ...S.mono, fontSize: 13 }} /></Field>
        <Field label="릴레이 Pi">
          <select value={f.piId} onChange={set('piId')} style={S.select}>
            {pis.length === 0 && <option value="">등록된 Pi 없음</option>}
            {pis.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="USB 슬롯"><input value={f.usbSlot} onChange={set('usbSlot')} placeholder="USB-1" style={S.input} /></Field>
        <Field label="시리얼 코드"><input value={f.serialCode} onChange={set('serialCode')} placeholder="1421020123456" style={{ ...S.input, ...S.mono, fontSize: 13 }} /></Field>
        <Field label="업로드 한도 (MB)"><input type="number" min="0" value={f.uploadLimitMb} onChange={set('uploadLimitMb')} style={S.input} /></Field>
      </div>
      <label style={{ display: 'flex', gap: 10, alignItems: 'center', cursor: 'pointer' }}>
        <input type="checkbox" checked={f.executeAble} onChange={set('executeAble')} />
        <span>모델 실행 가능 <span style={{ color: 'var(--muted)', fontSize: 13 }}>(해제하면 학생이 접속할 수 없습니다)</span></span>
      </label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontWeight: 600 }}>지원 모델</span>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {models.length === 0 && <span style={{ color: 'var(--muted)', fontSize: 13 }}>등록된 검증 모델이 없습니다.</span>}
          {models.map((m) => {
            const a = f.modelIds.includes(m.id)
            return (
              <button type="button" key={m.id} onClick={() => toggleModel(m.id)} style={{ height: 30, padding: '0 12px', borderRadius: 999, border: `1px solid ${a ? 'var(--accent)' : 'var(--border)'}`, background: a ? 'color-mix(in srgb, var(--accent) 10%, transparent)' : 'transparent', color: a ? 'var(--accent)' : 'var(--text)', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                {m.name} <span style={{ fontWeight: 400, opacity: 0.75 }}>{m.format}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Drawer>
  )
}
