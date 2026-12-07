// 디자인에 없는 화면. 클라우딩 보드 등록에 릴레이 Pi가 필요해서 같은 스타일로 추가했다.
import { useCallback, useState } from 'react'
import { api, errMsg } from '../shared/api.js'
import { fmtDateTime } from '../shared/format.js'
import { Drawer, Empty, Field, PageHead, S, Table, usePoll, useUi } from './ui.jsx'

const HEAD = ['이름', '시리얼', '연결', '마지막 사용', ''].map((label) => ({ label }))
HEAD[4].style = { padding: 0 }

export default function Pis() {
  const ui = useUi()
  const [pis, setPis] = useState(null)
  const [adding, setAdding] = useState(false)
  const [token, setToken] = useState(null) // HostPiTokenResponse

  const load = useCallback(() => {
    api.get('/api/admin/pis').then(setPis).catch((e) => ui.toast(errMsg(e), 'err'))
  }, [ui])
  usePoll(load, 5000)

  const reissue = async (p) => {
    const ok = await ui.confirm({ title: '토큰 재발급', body: `${p.name}의 토큰을 새로 발급합니다. 기존 토큰은 더 이상 쓸 수 없으니 L2 설정을 새 토큰으로 바꿔야 합니다.`, ok: '재발급' })
    if (!ok) return
    try {
      setToken(await api.post(`/api/admin/pis/${p.id}/token`))
    } catch (e) { ui.toast(errMsg(e), 'err') }
    load()
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <PageHead title="릴레이 Pi" desc="L2 릴레이 라즈베리파이 등록과 접속 토큰 발급. 토큰 원문은 발급 직후에만 볼 수 있습니다."
        action={<button onClick={() => setAdding(true)} style={S.btnPrimary}>Pi 등록</button>} />
      <Table minWidth={760} head={HEAD}>
        {(pis || []).map((p) => (
          <tr key={p.id}>
            <td style={{ ...S.td, fontWeight: 600 }}><span style={S.mono}>{p.name}</span></td>
            <td style={{ ...S.td, fontSize: 13 }}><span style={S.mono}>{p.serialCode}</span></td>
            <td style={{ ...S.td, fontSize: 13, fontWeight: 600, color: p.connected ? 'var(--ok)' : 'var(--neutral)' }}>{p.connected ? '연결됨' : '끊김'}</td>
            <td style={{ ...S.td, fontSize: 13, color: 'var(--muted)', fontVariantNumeric: 'tabular-nums' }}>{p.lastUsedAt ? fmtDateTime(p.lastUsedAt) : '—'}</td>
            <td style={{ ...S.td, textAlign: 'right', whiteSpace: 'nowrap' }}>
              <button className="ba-hov" onClick={() => reissue(p)} style={S.btnLink}>토큰 재발급</button>
            </td>
          </tr>
        ))}
        {pis && pis.length === 0 && <tr><td colSpan={5}><Empty>등록된 릴레이 Pi가 없습니다.</Empty></td></tr>}
      </Table>
      {adding && <PiDrawer onClose={() => setAdding(false)} onSaved={(t) => { setAdding(false); setToken(t); load() }} />}
      {token && <TokenModal t={token} onClose={() => setToken(null)} />}
    </div>
  )
}

function PiDrawer({ onClose, onSaved }) {
  const ui = useUi()
  const [f, setF] = useState({ name: '', serialCode: '' })
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }))
  const submit = async () => {
    setBusy(true)
    try {
      onSaved(await api.post('/api/admin/pis', { name: f.name.trim(), serialCode: f.serialCode.trim() }))
    } catch (e) { ui.toast(errMsg(e), 'err') } finally { setBusy(false) }
  }
  return (
    <Drawer title="릴레이 Pi 등록" submit="등록" onSubmit={submit} onClose={onClose} busy={busy}>
      <Field label="이름"><input value={f.name} onChange={set('name')} placeholder="relay-pi-03" style={{ ...S.input, ...S.mono, fontSize: 13 }} /></Field>
      <Field label="시리얼 번호"><input value={f.serialCode} onChange={set('serialCode')} placeholder="10000000a1b2c3d4" style={{ ...S.input, ...S.mono, fontSize: 13 }} /></Field>
      <span style={{ fontSize: 13, color: 'var(--muted)' }}>L2가 hello에 보내는 파이 시리얼과 같아야 합니다. 등록하면 접속 토큰이 한 번만 표시됩니다.</span>
    </Drawer>
  )
}

function TokenModal({ t, onClose }) {
  const ui = useUi()
  const copy = async () => {
    try { await navigator.clipboard.writeText(t.token); ui.toast('토큰을 복사했습니다.') } catch { ui.toast('복사하지 못했습니다. 직접 선택해 복사하세요.', 'warn') }
  }
  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.4)', display: 'grid', placeItems: 'center', zIndex: 40, padding: 24 }}>
      <div style={{ width: '100%', maxWidth: 520, background: 'var(--panel)', borderRadius: 'var(--radius)', boxShadow: '0 12px 40px rgba(0,0,0,.25)', padding: 24, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ fontSize: 18, fontWeight: 'var(--h-fw)' }}>{t.name} 접속 토큰</div>
        <div style={{ color: 'var(--warn)', fontSize: 13, textWrap: 'pretty' }}>이 창을 닫으면 다시 볼 수 없습니다. L2 설정에 바로 넣으세요.</div>
        <div style={{ ...S.mono, fontSize: 13, padding: '10px 12px', borderRadius: 'var(--ctl-r)', background: 'var(--bg)', border: '1px solid var(--divider)', wordBreak: 'break-all', userSelect: 'all' }}>{t.token}</div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button onClick={copy} style={S.btnSecondary}>복사</button>
          <button onClick={onClose} style={S.btnPrimary}>닫기</button>
        </div>
      </div>
    </div>
  )
}
